const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { sequelize, Venta, DetalleVenta, Producto, Lote, Usuario, Kardex, Cliente } = require('../models');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');
const { logAudit } = require('../middleware/audit.middleware');

// GET /api/ventas — RF-05
router.get('/', requireAuth, async (req, res) => {
  try {
    const { desde, hasta } = req.query;
    const where = {};
    if (desde && hasta) {
      where.fecha_hora = { [Op.between]: [new Date(desde), new Date(hasta + 'T23:59:59')] };
    }
    const ventas = await Venta.findAll({
      where,
      include: [
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre', 'apellido', 'username'] },
        { model: Usuario, as: 'usuarioAnulador', attributes: ['id', 'nombre', 'apellido', 'username'] },
        { model: Cliente, as: 'cliente', attributes: ['id', 'nombre', 'documento', 'telefono'] },
        {
          model: DetalleVenta,
          as: 'detalles',
          include: [{ model: Producto, as: 'producto', attributes: ['id', 'nombre_comercial', 'codigo_barras', 'presentacion'] }],
        },
      ],
      order: [['fecha_hora', 'DESC'], ['id', 'DESC']],
    });
    return res.json({ success: true, data: ventas });
  } catch (error) {
    console.error('Error al obtener ventas:', error);
    return res.status(500).json({ success: false, error: 'Error al obtener ventas' });
  }
});

// POST /api/ventas — RF-04: registrar venta + descontar stock RF-02 + registrar en Kardex
router.post('/', requireAuth, async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { items, metodo_pago, cliente_id } = req.body;
    if (!items || items.length === 0) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'El carrito está vacío' });
    }

    let total = 0;
    const detalles = [];
    const movimientosKardex = [];

    for (const item of items) {
      const cantidad = Number(item.cantidad);
      if (!item.producto_id || !Number.isInteger(cantidad) || cantidad <= 0) {
        await t.rollback();
        return res.status(400).json({ success: false, error: 'Cantidad o producto inválido en el carrito' });
      }

      const producto = await Producto.findByPk(item.producto_id, { transaction: t, lock: true });
      if (!producto || !producto.activo) {
        await t.rollback();
        return res.status(400).json({ success: false, error: `Producto ${item.producto_id} no disponible` });
      }
      if (producto.stock_actual < cantidad) {
        await t.rollback();
        return res.status(400).json({ success: false, error: `Stock insuficiente para: ${producto.nombre_comercial}` });
      }

      const stockAnterior = Number(producto.stock_actual);
      const stockNuevo = stockAnterior - cantidad;

      // Descontar de lotes activos más próximos a vencer (FEFO) si existen
      let restantePorDescontar = cantidad;
      let primerLoteId = null;
      const lotesActivos = await Lote.findAll({
        where: {
          producto_id: producto.id,
          cantidad_actual: { [Op.gt]: 0 },
        },
        order: [['fecha_vencimiento', 'ASC'], ['id', 'ASC']],
        transaction: t,
        lock: true,
      });

      for (const lote of lotesActivos) {
        if (restantePorDescontar <= 0) break;
        if (!primerLoteId) primerLoteId = lote.id;
        const descontarLote = Math.min(Number(lote.cantidad_actual), restantePorDescontar);
        const nuevaCantLote = Number(lote.cantidad_actual) - descontarLote;
        await lote.update({
          cantidad_actual: nuevaCantLote,
          estado: nuevaCantLote === 0 ? 'agotado' : lote.estado,
        }, { transaction: t });
        restantePorDescontar -= descontarLote;
      }

      await producto.update({ stock_actual: stockNuevo }, { transaction: t });

      const subtotal = Number((parseFloat(producto.precio_venta) * cantidad).toFixed(2));
      total = Number((total + subtotal).toFixed(2));

      detalles.push({
        producto_id: producto.id,
        cantidad,
        precio_unitario: producto.precio_venta,
        subtotal,
      });

      movimientosKardex.push({
        producto_id: producto.id,
        lote_id: primerLoteId,
        usuario_id: req.usuario.id,
        tipo_movimiento: 'salida_venta',
        cantidad,
        stock_anterior: stockAnterior,
        stock_nuevo: stockNuevo,
        observacion: `Salida por venta (${producto.nombre_comercial})`,
        fecha_hora: new Date(),
      });
    }

    const venta = await Venta.create({
      usuario_id: req.usuario.id,
      cliente_id: cliente_id || null,
      total,
      metodo_pago: metodo_pago || 'efectivo',
      estado: 'completada',
    }, { transaction: t });

    for (const d of detalles) {
      await DetalleVenta.create({ venta_id: venta.id, ...d }, { transaction: t });
    }

    for (const mov of movimientosKardex) {
      await Kardex.create({
        ...mov,
        referencia: `VENTA #${venta.id}`,
      }, { transaction: t });
    }

    await t.commit();
    await logAudit(req, 'Venta registrada', `Venta #${venta.id} por $${total.toFixed(2)} — ${metodo_pago || 'efectivo'}`);
    return res.status(201).json({ success: true, data: { id: venta.id, total, estado: 'completada' } });
  } catch (error) {
    await t.rollback();
    console.error(error);
    return res.status(500).json({ success: false, error: 'Error al registrar la venta' });
  }
});

// PUT /api/ventas/:id/anular — Anular venta/factura sin borrar, regresar stock y registrar en Kardex
router.put('/:id/anular', requireAdmin, async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const motivo = (req.body?.motivo || '').trim();
    if (!motivo) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Debe indicar el motivo de anulación' });
    }

    const venta = await Venta.findByPk(req.params.id, {
      include: [{ model: DetalleVenta, as: 'detalles' }],
      transaction: t,
      lock: true,
    });

    if (!venta) {
      await t.rollback();
      return res.status(404).json({ success: false, error: 'Venta/factura no encontrada' });
    }
    if (venta.estado === 'anulada') {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Esta venta/factura ya está anulada' });
    }

    for (const det of venta.detalles || []) {
      const producto = await Producto.findByPk(det.producto_id, { transaction: t, lock: true });
      if (!producto) continue;

      const cantidadDevuelta = Number(det.cantidad || 0);
      const stockAnterior = Number(producto.stock_actual || 0);
      const stockNuevo = stockAnterior + cantidadDevuelta;

      const loteDestino = await Lote.findOne({
        where: { producto_id: producto.id },
        order: [['fecha_vencimiento', 'DESC'], ['id', 'DESC']],
        transaction: t,
        lock: true,
      });

      if (loteDestino) {
        const nuevaCantLote = Number(loteDestino.cantidad_actual || 0) + cantidadDevuelta;
        await loteDestino.update({
          cantidad_actual: nuevaCantLote,
          estado: nuevaCantLote > 0 && loteDestino.estado === 'agotado' ? 'activo' : loteDestino.estado,
        }, { transaction: t });
      }

      await producto.update({ stock_actual: stockNuevo }, { transaction: t });

      await Kardex.create({
        producto_id: producto.id,
        lote_id: loteDestino ? loteDestino.id : null,
        usuario_id: req.usuario.id,
        tipo_movimiento: 'anulacion_venta',
        cantidad: cantidadDevuelta,
        stock_anterior: stockAnterior,
        stock_nuevo: stockNuevo,
        referencia: `ANUL-VENTA #${venta.id}`,
        observacion: `Anulación venta #${venta.id}: ${motivo}`,
        fecha_hora: new Date(),
      }, { transaction: t });
    }

    await venta.update({
      estado: 'anulada',
      motivo_anulacion: motivo,
      anulada_por: req.usuario.id,
      fecha_anulacion: new Date(),
    }, { transaction: t });

    await t.commit();
    await logAudit(
      req,
      'Venta anulada',
      `Venta #${venta.id} anulada por ${req.usuario.username} y stock reintegrado. Motivo: ${motivo}`
    );
    return res.json({ success: true, data: { id: venta.id, estado: 'anulada' } });
  } catch (error) {
    await t.rollback();
    console.error(error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;