const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { sequelize, Producto, Proveedor, Lote, Kardex } = require('../models');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');
const { logAudit } = require('../middleware/audit.middleware');

async function sincronizarProductoDesdeLotes(productoId, transaction) {
  const lotesActivos = await Lote.findAll({
    where: { producto_id: productoId, cantidad_actual: { [Op.gt]: 0 } },
    order: [['fecha_vencimiento', 'ASC']],
    transaction,
  });

  const stockTotal = lotesActivos.reduce((sum, l) => sum + Number(l.cantidad_actual || 0), 0);
  const proximoVencimiento = lotesActivos.length > 0 ? lotesActivos[0].fecha_vencimiento : null;

  await Producto.update(
    {
      stock_actual: stockTotal,
      ...(proximoVencimiento ? { fecha_vencimiento: proximoVencimiento } : {}),
    },
    { where: { id: productoId }, transaction }
  );
}

// GET /api/productos — RF-02: inventario en tiempo real con lotes
router.get('/', requireAuth, async (req, res) => {
  try {
    const { search = '', categoria, stock_bajo } = req.query;
    const where = { activo: true };
    if (search) {
      where[Op.or] = [
        { nombre_comercial: { [Op.like]: `%${search}%` } },
        { nombre_generico:  { [Op.like]: `%${search}%` } },
        { codigo_barras:    { [Op.like]: `%${search}%` } },
      ];
    }
    if (categoria) where.categoria = categoria;
    if (stock_bajo === '1') where.stock_actual = { [Op.lte]: sequelize.col('stock_minimo') };

    const productos = await Producto.findAll({
      where,
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] },
        {
          model: Lote,
          as: 'lotes',
          attributes: ['id', 'codigo_lote', 'fecha_vencimiento', 'cantidad_inicial', 'cantidad_actual', 'precio_compra', 'estado'],
          separate: true,
          order: [['fecha_vencimiento', 'ASC']],
        },
      ],
      order: [['nombre_comercial', 'ASC']],
    });
    return res.json({ success: true, data: productos });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, error: 'Error al obtener productos' });
  }
});

// GET /api/productos/alertas — RF-03: lotes y productos próximos a vencer (<60 días)
router.get('/alertas', requireAuth, async (req, res) => {
  try {
    const hoy = new Date().toISOString().slice(0, 10);
    const fechaLimite = new Date();
    fechaLimite.setDate(fechaLimite.getDate() + 60);
    const en60Dias = fechaLimite.toISOString().slice(0, 10);

    const lotesPorVencer = await Lote.findAll({
      where: {
        cantidad_actual: { [Op.gt]: 0 },
        fecha_vencimiento: { [Op.lte]: en60Dias },
      },
      include: [{ model: Producto, as: 'producto', where: { activo: true }, attributes: ['id', 'nombre_comercial', 'presentacion', 'codigo_barras'] }],
      order: [['fecha_vencimiento', 'ASC']],
    });

    const porVencer = await Producto.findAll({
      where: { activo: true, fecha_vencimiento: { [Op.between]: [hoy, en60Dias] } },
      order: [['fecha_vencimiento', 'ASC']],
    });

    const stockBajo = await Producto.findAll({
      where: { activo: true, stock_actual: { [Op.lte]: sequelize.col('stock_minimo') } },
    });

    return res.json({ success: true, porVencer, lotesPorVencer, stockBajo });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, error: 'Error al obtener alertas' });
  }
});

// POST /api/productos — RF-01 (crea producto y, si aplica, su lote inicial)
router.post('/', requireAdmin, async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const {
      codigo_lote,
      fecha_vencimiento,
      stock_actual = 0,
      precio_compra = 0,
      ...restoProducto
    } = req.body;

    const cantidadInicial = Math.max(0, parseInt(stock_actual, 10) || 0);

    const producto = await Producto.create(
      {
        ...restoProducto,
        precio_compra,
        stock_actual: cantidadInicial,
        fecha_vencimiento: fecha_vencimiento || null,
      },
      { transaction: t }
    );

    if (cantidadInicial > 0 || codigo_lote || fecha_vencimiento) {
      await Lote.create(
        {
          producto_id: producto.id,
          codigo_lote: (codigo_lote || `LOTE-INICIAL-${producto.id}`).trim(),
          fecha_vencimiento: fecha_vencimiento || new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
          cantidad_inicial: cantidadInicial,
          cantidad_actual: cantidadInicial,
          precio_compra,
          estado: cantidadInicial > 0 ? 'activo' : 'agotado',
        },
        { transaction: t }
      );
      await sincronizarProductoDesdeLotes(producto.id, t);
    }

    await t.commit();
    await logAudit(req, 'Producto creado', `Se registró: ${producto.nombre_comercial} (${producto.codigo_barras || 'sin código'})`);

    const completo = await Producto.findByPk(producto.id, {
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] },
        { model: Lote, as: 'lotes' },
      ],
    });
    return res.status(201).json({ success: true, data: completo });
  } catch (error) {
    await t.rollback();
    return res.status(400).json({ success: false, error: error.message });
  }
});

// POST /api/productos/:id/lotes — agregar lote a producto existente
router.post('/:id/lotes', requireAdmin, async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const producto = await Producto.findByPk(req.params.id, { transaction: t });
    if (!producto) {
      await t.rollback();
      return res.status(404).json({ success: false, error: 'Producto no encontrado' });
    }

    const { codigo_lote, fecha_vencimiento, cantidad, precio_compra } = req.body;
    const cant = parseInt(cantidad, 10) || 0;
    if (!codigo_lote || !fecha_vencimiento || cant <= 0) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Código de lote, fecha de vencimiento y cantidad (> 0) son requeridos' });
    }

    const lote = await Lote.create(
      {
        producto_id: producto.id,
        codigo_lote: String(codigo_lote).trim(),
        fecha_vencimiento,
        cantidad_inicial: cant,
        cantidad_actual: cant,
        precio_compra: precio_compra ?? producto.precio_compra ?? 0,
        estado: 'activo',
      },
      { transaction: t }
    );

    await sincronizarProductoDesdeLotes(producto.id, t);
    await t.commit();

    await logAudit(req, 'Lote agregado', `${producto.nombre_comercial} — Lote ${lote.codigo_lote} (+${cant} uds, vence ${fecha_vencimiento})`);

    const actualizado = await Producto.findByPk(producto.id, {
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] },
        { model: Lote, as: 'lotes', separate: true, order: [['fecha_vencimiento', 'ASC']] },
      ],
    });
    return res.status(201).json({ success: true, data: actualizado });
  } catch (error) {
    await t.rollback();
    return res.status(400).json({ success: false, error: error.message });
  }
});

// POST /api/productos/:id/lotes/:loteId/retirar — retirar únicamente un lote vencido
router.post('/:id/lotes/:loteId/retirar', requireAdmin, async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const producto = await Producto.findByPk(req.params.id, { transaction: t });
    if (!producto) {
      await t.rollback();
      return res.status(404).json({ success: false, error: 'Producto no encontrado' });
    }

    const lote = await Lote.findOne({
      where: { id: req.params.loteId, producto_id: producto.id },
      transaction: t,
    });
    if (!lote) {
      await t.rollback();
      return res.status(404).json({ success: false, error: 'Lote no encontrado para este producto' });
    }

    const cantidadRetirada = Math.max(0, Number(lote.cantidad_actual || 0));
    const stockAnterior = Number(producto.stock_actual || 0);

    await lote.update(
      { cantidad_actual: 0, estado: 'vencido' },
      { transaction: t }
    );

    await sincronizarProductoDesdeLotes(producto.id, t);

    const productoRefrescado = await Producto.findByPk(producto.id, { transaction: t });
    const stockNuevo = Number(productoRefrescado.stock_actual || 0);

    await Kardex.create(
      {
        producto_id: producto.id,
        lote_id: lote.id,
        usuario_id: req.session?.userId || req.usuario?.id || null,
        tipo_movimiento: 'ajuste',
        cantidad: cantidadRetirada,
        stock_anterior: stockAnterior,
        stock_nuevo: stockNuevo,
        referencia: `LOTE-${lote.codigo_lote}`,
        observacion: `Retiro de lote vencido ${lote.codigo_lote} (vence ${lote.fecha_vencimiento})`,
      },
      { transaction: t }
    );

    await t.commit();
    await logAudit(
      req,
      'Lote retirado por vencimiento',
      `${producto.nombre_comercial} — Lote ${lote.codigo_lote} (${cantidadRetirada} uds retiradas; stock ${stockAnterior}→${stockNuevo})`
    );

    const completo = await Producto.findByPk(producto.id, {
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] },
        { model: Lote, as: 'lotes', separate: true, order: [['fecha_vencimiento', 'ASC']] },
      ],
    });
    return res.json({ success: true, data: completo });
  } catch (error) {
    await t.rollback();
    return res.status(400).json({ success: false, error: error.message });
  }
});

// PUT /api/productos/:id
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const producto = await Producto.findByPk(req.params.id);
    if (!producto) return res.status(404).json({ success: false, error: 'Producto no encontrado' });
    const old = { stock: producto.stock_actual, precio: producto.precio_venta };
    const payload = { ...req.body };
    if (!payload.fecha_vencimiento) delete payload.fecha_vencimiento;
    await producto.update(payload);
    await logAudit(req, 'Producto editado', `${producto.nombre_comercial}: stock ${old.stock}→${producto.stock_actual}, precio $${old.precio}→$${producto.precio_venta}`);
    const completo = await Producto.findByPk(producto.id, {
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] },
        { model: Lote, as: 'lotes', separate: true, order: [['fecha_vencimiento', 'ASC']] },
      ],
    });
    return res.json({ success: true, data: completo });
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
});

// DELETE /api/productos/:id — baja lógica
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const producto = await Producto.findByPk(req.params.id);
    if (!producto) return res.status(404).json({ success: false, error: 'Producto no encontrado' });
    await producto.update({ activo: false });
    await logAudit(req, 'Producto eliminado', `Se dio de baja: ${producto.nombre_comercial}`);
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;