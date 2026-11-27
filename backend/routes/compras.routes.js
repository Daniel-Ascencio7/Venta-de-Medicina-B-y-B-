const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const {
  sequelize,
  OrdenCompra,
  DetalleCompra,
  Proveedor,
  Producto,
  Lote,
  Usuario,
  Kardex,
} = require('../models');
const { requireAuth, requireAdmin, requirePermiso } = require('../middleware/auth.middleware');
const { logAudit } = require('../middleware/audit.middleware');

// GET /api/compras — Listar órdenes de compra con proveedor y detalles
router.get('/', requirePermiso('compras.ver', 'compras.gestionar'), async (req, res) => {
  try {
    const { estado = '', desde = '', hasta = '' } = req.query;
    const where = {};

    if (estado) {
      where.estado = estado;
    }
    if (desde && hasta) {
      where.fecha_orden = { [Op.between]: [desde, hasta] };
    }

    const compras = await OrdenCompra.findAll({
      where,
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre', 'telefono'] },
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre', 'apellido', 'username'] },
        { model: Usuario, as: 'usuarioAnulador', attributes: ['id', 'nombre', 'apellido', 'username'] },
        {
          model: DetalleCompra,
          as: 'detalles',
          include: [
            { model: Producto, as: 'producto', attributes: ['id', 'nombre_comercial', 'codigo_barras', 'presentacion'] },
            { model: Lote, as: 'lote', attributes: ['id', 'codigo_lote', 'fecha_vencimiento', 'cantidad_actual', 'estado'] },
          ],
        },
      ],
      order: [['id', 'DESC']],
    });

    return res.json({ success: true, data: compras });
  } catch (error) {
    console.error('Error al obtener compras:', error);
    return res.status(500).json({ success: false, error: 'Error al obtener las compras' });
  }
});

// POST /api/compras — Registrar compra, lote, stock, Kardex y auditoría
router.post('/', requirePermiso('compras.gestionar'), async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { proveedor_id, fecha_orden, fecha_entrega, items } = req.body;

    if (!proveedor_id) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Debe seleccionar un proveedor' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Debe agregar al menos un producto a la compra' });
    }

    const proveedor = await Proveedor.findByPk(proveedor_id, { transaction: t });
    if (!proveedor || proveedor.activo === false) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Proveedor no válido o inactivo' });
    }

    let totalCompra = 0;
    const detallesPreparados = [];

    for (const item of items) {
      const cantidad = Number(item.cantidad);
      const precioUnitario = Number(item.precio_unitario);
      const codigoLote = (item.codigo_lote || '').trim();
      const fechaVencimiento = item.fecha_vencimiento;

      if (!item.producto_id || !Number.isInteger(cantidad) || cantidad <= 0) {
        await t.rollback();
        return res.status(400).json({ success: false, error: 'Cantidad inválida en uno de los productos' });
      }
      if (Number.isNaN(precioUnitario) || precioUnitario < 0) {
        await t.rollback();
        return res.status(400).json({ success: false, error: 'Precio unitario inválido en uno de los productos' });
      }
      if (!codigoLote || !fechaVencimiento) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          error: 'Cada producto de la compra requiere código de lote y fecha de vencimiento',
        });
      }

      const producto = await Producto.findByPk(item.producto_id, { transaction: t, lock: true });
      if (!producto || producto.activo === false) {
        await t.rollback();
        return res.status(400).json({ success: false, error: `Producto ${item.producto_id} no disponible` });
      }

      // Buscar si ya existe el mismo lote para el producto y vencimiento
      let lote = await Lote.findOne({
        where: {
          producto_id: producto.id,
          codigo_lote: codigoLote,
          fecha_vencimiento: fechaVencimiento,
        },
        transaction: t,
        lock: true,
      });

      if (lote) {
        const nuevaCantLote = Number(lote.cantidad_actual) + cantidad;
        await lote.update({
          cantidad_inicial: Number(lote.cantidad_inicial) + cantidad,
          cantidad_actual: nuevaCantLote,
          precio_compra: precioUnitario,
          estado: nuevaCantLote > 0 ? 'activo' : lote.estado,
        }, { transaction: t });
      } else {
        lote = await Lote.create({
          producto_id: producto.id,
          codigo_lote: codigoLote,
          fecha_vencimiento: fechaVencimiento,
          cantidad_inicial: cantidad,
          cantidad_actual: cantidad,
          precio_compra: precioUnitario,
          estado: 'activo',
        }, { transaction: t });
      }

      const stockAnterior = Number(producto.stock_actual || 0);
      const stockNuevo = stockAnterior + cantidad;
      const subtotal = Number((cantidad * precioUnitario).toFixed(2));
      totalCompra = Number((totalCompra + subtotal).toFixed(2));

      // Actualizar stock y precio de compra / vencimiento de referencia del producto
      const updatesProducto = {
        stock_actual: stockNuevo,
        precio_compra: precioUnitario,
      };
      if (!producto.fecha_vencimiento || fechaVencimiento < producto.fecha_vencimiento) {
        updatesProducto.fecha_vencimiento = fechaVencimiento;
      }
      await producto.update(updatesProducto, { transaction: t });

      detallesPreparados.push({
        producto_id: producto.id,
        lote_id: lote.id,
        codigo_lote: codigoLote,
        fecha_vencimiento: fechaVencimiento,
        cantidad,
        precio_unitario: precioUnitario,
        subtotal,
        stock_anterior: stockAnterior,
        stock_nuevo: stockNuevo,
        nombre_comercial: producto.nombre_comercial,
      });
    }

    const orden = await OrdenCompra.create({
      proveedor_id: proveedor.id,
      usuario_id: req.usuario.id,
      fecha_orden: fecha_orden || new Date().toISOString().slice(0, 10),
      fecha_entrega: fecha_entrega || new Date().toISOString().slice(0, 10),
      total: totalCompra,
      estado: 'recibida',
    }, { transaction: t });

    for (const det of detallesPreparados) {
      await DetalleCompra.create({
        orden_compra_id: orden.id,
        producto_id: det.producto_id,
        lote_id: det.lote_id,
        codigo_lote: det.codigo_lote,
        fecha_vencimiento: det.fecha_vencimiento,
        cantidad: det.cantidad,
        precio_unitario: det.precio_unitario,
        subtotal: det.subtotal,
      }, { transaction: t });

      await Kardex.create({
        producto_id: det.producto_id,
        lote_id: det.lote_id,
        usuario_id: req.usuario.id,
        tipo_movimiento: 'entrada_compra',
        cantidad: det.cantidad,
        stock_anterior: det.stock_anterior,
        stock_nuevo: det.stock_nuevo,
        referencia: `COMPRA #${orden.id} | Lote ${det.codigo_lote}`,
        observacion: `Compra a ${proveedor.nombre} (${det.nombre_comercial})`,
        fecha_hora: new Date(),
      }, { transaction: t });
    }

    await t.commit();
    await logAudit(
      req,
      'Compra registrada',
      `Compra #${orden.id} a ${proveedor.nombre} por $${totalCompra.toFixed(2)} (${detallesPreparados.length} ítems)`
    );

    return res.status(201).json({
      success: true,
      data: { id: orden.id, total: totalCompra, estado: orden.estado },
    });
  } catch (error) {
    await t.rollback();
    console.error('Error al registrar compra:', error);
    return res.status(500).json({ success: false, error: 'Error al registrar la compra' });
  }
});

// PUT /api/compras/:id/anular — Anular sin borrar, revertir lote/stock y registrar en Kardex
router.put('/:id/anular', requireAdmin, async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const motivo = (req.body?.motivo || '').trim();
    if (!motivo) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Debe indicar el motivo de anulación' });
    }

    const orden = await OrdenCompra.findByPk(req.params.id, {
      include: [{ model: DetalleCompra, as: 'detalles' }],
      transaction: t,
      lock: true,
    });

    if (!orden) {
      await t.rollback();
      return res.status(404).json({ success: false, error: 'Orden de compra no encontrada' });
    }
    if (orden.estado === 'anulada') {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Esta compra ya se encuentra anulada' });
    }

    // Si la compra ya había ingresado stock, revertirlo de forma segura
    if (orden.estado === 'recibida') {
      for (const det of orden.detalles || []) {
        const producto = await Producto.findByPk(det.producto_id, { transaction: t, lock: true });
        if (!producto) continue;

        const stockAnterior = Number(producto.stock_actual || 0);
        if (stockAnterior < det.cantidad) {
          await t.rollback();
          return res.status(400).json({
            success: false,
            error: `No se puede anular: el stock actual de "${producto.nombre_comercial}" (${stockAnterior}) es menor a lo comprado (${det.cantidad})`,
          });
        }

        let loteIdAsociado = det.lote_id;
        if (det.lote_id) {
          const lote = await Lote.findByPk(det.lote_id, { transaction: t, lock: true });
          if (lote) {
            const nuevaCantLote = Math.max(0, Number(lote.cantidad_actual) - Number(det.cantidad));
            await lote.update({
              cantidad_actual: nuevaCantLote,
              cantidad_inicial: Math.max(nuevaCantLote, Number(lote.cantidad_inicial) - Number(det.cantidad)),
              estado: nuevaCantLote === 0 ? 'agotado' : lote.estado,
            }, { transaction: t });
            loteIdAsociado = lote.id;
          }
        }

        const stockNuevo = stockAnterior - Number(det.cantidad);
        await producto.update({ stock_actual: stockNuevo }, { transaction: t });

        await Kardex.create({
          producto_id: producto.id,
          lote_id: loteIdAsociado || null,
          usuario_id: req.usuario.id,
          tipo_movimiento: 'anulacion_compra',
          cantidad: det.cantidad,
          stock_anterior: stockAnterior,
          stock_nuevo: stockNuevo,
          referencia: `ANUL-COMPRA #${orden.id}`,
          observacion: `Anulación compra #${orden.id}: ${motivo}`,
          fecha_hora: new Date(),
        }, { transaction: t });
      }
    }

    await orden.update({
      estado: 'anulada',
      motivo_anulacion: motivo,
      anulada_por: req.usuario.id,
      fecha_anulacion: new Date(),
    }, { transaction: t });

    await t.commit();
    await logAudit(
      req,
      'Compra anulada',
      `Compra #${orden.id} anulada por ${req.usuario.username}. Motivo: ${motivo}`
    );

    return res.json({ success: true, data: { id: orden.id, estado: 'anulada' } });
  } catch (error) {
    await t.rollback();
    console.error('Error al anular compra:', error);
    return res.status(500).json({ success: false, error: 'Error al anular la compra' });
  }
});

module.exports = router;