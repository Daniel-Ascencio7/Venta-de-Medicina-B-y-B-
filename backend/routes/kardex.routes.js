const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { sequelize, Kardex, Producto, Lote, Usuario } = require('../models');
const { requireAdmin, requirePermiso } = require('../middleware/auth.middleware');
const { logAudit } = require('../middleware/audit.middleware');

// GET /api/kardex — Consultar historial de movimientos
router.get('/', requirePermiso('kardex.ver'), async (req, res) => {
  try {
    const { producto_id = '', tipo_movimiento = '', desde = '', hasta = '', search = '' } = req.query;
    const where = {};

    if (producto_id) {
      where.producto_id = Number(producto_id);
    }
    if (tipo_movimiento) {
      where.tipo_movimiento = tipo_movimiento;
    }
    if (desde && hasta) {
      where.fecha_hora = {
        [Op.between]: [new Date(`${desde}T00:00:00`), new Date(`${hasta}T23:59:59`)],
      };
    }
    if (search) {
      where[Op.or] = [
        { referencia: { [Op.like]: `%${search}%` } },
        { observacion: { [Op.like]: `%${search}%` } },
      ];
    }

    const movimientos = await Kardex.findAll({
      where,
      include: [
        {
          model: Producto,
          as: 'producto',
          attributes: ['id', 'codigo_barras', 'nombre_comercial', 'presentacion'],
        },
        {
          model: Lote,
          as: 'lote',
          attributes: ['id', 'codigo_lote', 'fecha_vencimiento'],
        },
        {
          model: Usuario,
          as: 'usuario',
          attributes: ['id', 'nombre', 'apellido', 'username'],
        },
      ],
      order: [['fecha_hora', 'DESC'], ['id', 'DESC']],
      limit: 500,
    });

    return res.json({ success: true, data: movimientos });
  } catch (error) {
    console.error('Error al obtener kardex:', error);
    return res.status(500).json({ success: false, error: 'Error al consultar el Kardex' });
  }
});

// POST /api/kardex/ajuste — Ajuste manual de inventario (solo administrador)
router.post('/ajuste', requireAdmin, async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { producto_id, lote_id, nuevo_stock, observacion } = req.body;
    const stockDeseado = Number(nuevo_stock);

    if (!producto_id || Number.isNaN(stockDeseado) || stockDeseado < 0 || !Number.isInteger(stockDeseado)) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Indique un producto y un stock válido (>= 0)' });
    }
    if (!(observacion || '').trim()) {
      await t.rollback();
      return res.status(400).json({ success: false, error: 'Debe indicar el motivo u observación del ajuste' });
    }

    const producto = await Producto.findByPk(producto_id, { transaction: t, lock: true });
    if (!producto) {
      await t.rollback();
      return res.status(404).json({ success: false, error: 'Producto no encontrado' });
    }

    const stockAnterior = Number(producto.stock_actual || 0);
    const diferencia = stockDeseado - stockAnterior;

    if (lote_id) {
      const lote = await Lote.findByPk(lote_id, { transaction: t, lock: true });
      if (!lote) {
        await t.rollback();
        return res.status(404).json({ success: false, error: 'Lote no encontrado' });
      }
      const nuevaCantLote = Math.max(0, Number(lote.cantidad_actual) + diferencia);
      await lote.update({
        cantidad_actual: nuevaCantLote,
        estado: nuevaCantLote === 0 ? 'agotado' : 'activo',
      }, { transaction: t });
    }

    await producto.update({ stock_actual: stockDeseado }, { transaction: t });

    const movimiento = await Kardex.create({
      producto_id: producto.id,
      lote_id: lote_id ? Number(lote_id) : null,
      usuario_id: req.usuario.id,
      tipo_movimiento: 'ajuste',
      cantidad: Math.abs(diferencia),
      stock_anterior: stockAnterior,
      stock_nuevo: stockDeseado,
      referencia: `AJUSTE-PROD #${producto.id}`,
      observacion: observacion.trim(),
      fecha_hora: new Date(),
    }, { transaction: t });

    await t.commit();
    await logAudit(
      req,
      'Ajuste de Kardex',
      `${producto.nombre_comercial}: stock ${stockAnterior} -> ${stockDeseado} (${observacion.trim()})`
    );

    return res.status(201).json({ success: true, data: movimiento });
  } catch (error) {
    await t.rollback();
    console.error('Error en ajuste de kardex:', error);
    return res.status(500).json({ success: false, error: 'Error al registrar el ajuste en Kardex' });
  }
});

module.exports = router;