const express = require('express');
const router = express.Router();
const { Op, fn, col, literal } = require('sequelize');
const { Venta, DetalleVenta, Producto, Usuario, Cliente } = require('../models');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');

// GET /api/reportes/ventas?desde=&hasta=
router.get('/ventas', requireAdmin, async (req, res) => {
  try {
    const { desde, hasta } = req.query;
    const where = { estado: 'completada' };
    if (desde && hasta) {
      where.fecha_hora = { [Op.between]: [new Date(desde), new Date(hasta + 'T23:59:59')] };
    }
    const ventas = await Venta.findAll({
      where,
      include: [
        { model: Usuario,      as: 'usuario',  attributes: ['nombre','username'] },
        { model: Cliente,      as: 'cliente',  attributes: ['id', 'nombre', 'documento'], required: false },
        { model: DetalleVenta, as: 'detalles',
          include: [{ model: Producto, as: 'producto', attributes: ['nombre_comercial','categoria'] }] },
      ],
      order: [['fecha_hora','DESC']],
    });
    const totalGeneral = ventas.reduce((s, v) => s + parseFloat(v.total), 0);
    const efectivo     = ventas.filter(v => v.metodo_pago === 'efectivo').reduce((s, v) => s + parseFloat(v.total), 0);
    const tarjeta      = ventas.filter(v => v.metodo_pago === 'tarjeta').reduce((s, v) => s + parseFloat(v.total), 0);
    return res.json({ success: true, data: ventas, resumen: { totalGeneral, efectivo, tarjeta, cantidad: ventas.length } });
  } catch (e) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/reportes/productos-mas-vendidos
router.get('/productos-mas-vendidos', requireAdmin, async (req, res) => {
  try {
    const top = await DetalleVenta.findAll({
      attributes: ['producto_id', [fn('SUM', col('cantidad')), 'total_vendido']],
      include: [{ model: Producto, as: 'producto', attributes: ['nombre_comercial','categoria'] }],
      group: ['producto_id', 'producto.id'],
      order: [[literal('total_vendido'), 'DESC']],
      limit: 10,
    });
    return res.json({ success: true, data: top });
  } catch (e) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/reportes/cierre-caja?fecha=
router.get('/cierre-caja', requireAdmin, async (req, res) => {
  try {
    const fecha = req.query.fecha || new Date().toISOString().slice(0, 10);
    const inicio = new Date(fecha + 'T00:00:00');
    const fin    = new Date(fecha + 'T23:59:59');
    const ventas = await Venta.findAll({
      where: { fecha_hora: { [Op.between]: [inicio, fin] }, estado: 'completada' },
      include: [{ model: DetalleVenta, as: 'detalles' }],
    });
    const totalDia  = ventas.reduce((s, v) => s + parseFloat(v.total), 0);
    const efectivo  = ventas.filter(v => v.metodo_pago === 'efectivo').reduce((s, v) => s + parseFloat(v.total), 0);
    const tarjeta   = ventas.filter(v => v.metodo_pago === 'tarjeta').reduce((s, v) => s + parseFloat(v.total), 0);
    const articulos = ventas.reduce((s, v) => s + v.detalles.reduce((ss, d) => ss + d.cantidad, 0), 0);
    return res.json({ success: true, data: { fecha, totalDia, efectivo, tarjeta, transacciones: ventas.length, articulos } });
  } catch (e) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

module.exports = router;