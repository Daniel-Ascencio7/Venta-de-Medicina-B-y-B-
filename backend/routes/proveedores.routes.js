const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { Proveedor } = require('../models');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');
const { logAudit } = require('../middleware/audit.middleware');

router.get('/', requireAuth, async (req, res) => {
  try {
    const { search = '' } = req.query;
    const where = {};
    if (search) where[Op.or] = [{ nombre: { [Op.like]: `%${search}%` } }, { contacto: { [Op.like]: `%${search}%` } }];
    const data = await Proveedor.findAll({ where, order: [['nombre','ASC']] });
    return res.json({ success: true, data });
  } catch (e) { return res.status(500).json({ success: false, error: e.message }); }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const proveedor = await Proveedor.create(req.body);
    await logAudit(req, 'Proveedor creado', `Nuevo proveedor: ${proveedor.nombre}`);
    return res.status(201).json({ success: true, data: proveedor });
  } catch (e) { return res.status(400).json({ success: false, error: e.message }); }
});

router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const p = await Proveedor.findByPk(req.params.id);
    if (!p) return res.status(404).json({ success: false, error: 'No encontrado' });
    await p.update(req.body);
    await logAudit(req, 'Proveedor editado', `Actualizado: ${p.nombre}`);
    return res.json({ success: true, data: p });
  } catch (e) { return res.status(400).json({ success: false, error: e.message }); }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const p = await Proveedor.findByPk(req.params.id);
    if (!p) return res.status(404).json({ success: false, error: 'No encontrado' });
    await p.update({ activo: false });
    await logAudit(req, 'Proveedor eliminado', `Eliminado: ${p.nombre}`);
    return res.json({ success: true });
  } catch (e) { return res.status(500).json({ success: false, error: e.message }); }
});

module.exports = router;
