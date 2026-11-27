const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { Auditoria } = require('../models');
const { requireAdmin } = require('../middleware/auth.middleware');

// GET /api/auditoria
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { search = '', desde, hasta } = req.query;
    const where = {};
    if (search) {
      where[Op.or] = [
        { accion:   { [Op.like]: `%${search}%` } },
        { detalle:  { [Op.like]: `%${search}%` } },
        { username: { [Op.like]: `%${search}%` } },
      ];
    }
    if (desde && hasta) {
      where.fecha_hora = { [Op.between]: [new Date(desde), new Date(hasta + 'T23:59:59')] };
    }
    const logs = await Auditoria.findAll({ where, order: [['fecha_hora','DESC']], limit: 500 });
    return res.json({ success: true, data: logs });
  } catch (e) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

module.exports = router;
