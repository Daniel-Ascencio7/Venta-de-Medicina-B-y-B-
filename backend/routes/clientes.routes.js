const express = require('express');
const router = express.Router();
const { Cliente } = require('../models');
const { requireAuth } = require('../middleware/auth.middleware');

// GET /api/clientes
router.get('/', requireAuth, async (req, res) => {
  try {
    const clientes = await Cliente.findAll({
      where: { activo: true },
      order: [['nombre', 'ASC']],
    });
    return res.json({ success: true, data: clientes });
  } catch (error) {
    console.error('Error al obtener clientes:', error);
    return res.status(500).json({ success: false, error: 'Error al obtener clientes' });
  }
});

// POST /api/clientes
router.post('/', requireAuth, async (req, res) => {
  try {
    const nombre = (req.body?.nombre || '').trim();
    const documento = (req.body?.documento || '').trim() || null;
    const telefono = (req.body?.telefono || '').trim() || null;
    const email = (req.body?.email || '').trim() || null;
    const direccion = (req.body?.direccion || '').trim() || null;

    if (!nombre) {
      return res.status(400).json({ success: false, error: 'El nombre del cliente es obligatorio' });
    }

    const cliente = await Cliente.create({
      nombre,
      documento,
      telefono,
      email,
      direccion,
      activo: true,
    });

    return res.status(201).json({ success: true, data: cliente });
  } catch (error) {
    console.error('Error al crear cliente:', error);
    return res.status(500).json({ success: false, error: 'Error al registrar cliente' });
  }
});

module.exports = router;