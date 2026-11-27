const express = require('express');
const router = express.Router();
const { Op, fn, col, literal } = require('sequelize');
const { Venta, DetalleVenta, Producto, Proveedor } = require('../models');
const { requireAuth } = require('../middleware/auth.middleware');

// GET /api/dashboard
router.get('/', requireAuth, async (req, res) => {
  try {
    const hoy = new Date().toISOString().slice(0, 10);
    const en60 = new Date(); en60.setDate(en60.getDate() + 60);

    const [totalProductos, stockBajo, porVencer, ventasHoy] = await Promise.allSettled([
      Producto.count({ where: { activo: true } }),
      Producto.count({ where: { activo: true, stock_actual: { [Op.lte]: col('stock_minimo') } } }),
      Producto.count({ where: { activo: true, fecha_vencimiento: { [Op.between]: [new Date(), en60] } } }),
      Venta.findAll({
        where: { estado: 'completada', fecha_hora: { [Op.gte]: new Date(hoy + 'T00:00:00') } },
      }),
    ]);

    const ventasArr  = ventasHoy.status === 'fulfilled' ? ventasHoy.value : [];
    const totalHoy   = ventasArr.reduce((s, v) => s + parseFloat(v.total), 0);

    return res.json({
      success: true,
      data: {
        totalProductos:  totalProductos.status === 'fulfilled' ? totalProductos.value : 0,
        stockBajo:       stockBajo.status === 'fulfilled'      ? stockBajo.value      : 0,
        porVencer:       porVencer.status === 'fulfilled'      ? porVencer.value      : 0,
        ventasHoy:       ventasArr.length,
        totalHoy,
      },
    });
  } catch (e) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

module.exports = router;
