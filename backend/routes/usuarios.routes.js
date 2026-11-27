const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { Usuario } = require('../models');
const { requireAdmin } = require('../middleware/auth.middleware');
const { logAudit } = require('../middleware/audit.middleware');

router.get('/', requireAdmin, async (req, res) => {
  try {
    const usuarios = await Usuario.findAll({
      attributes: { exclude: ['password'] },
      order: [['nombre','ASC']],
    });
    return res.json({ success: true, data: usuarios });
  } catch (e) { return res.status(500).json({ success: false, error: e.message }); }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const { nombre, apellido, username, password, rol } = req.body;
    if (!password) return res.status(400).json({ success: false, error: 'La contraseña es requerida' });
    const hashed = await bcrypt.hash(password, 12); // SHA-256 bcrypt — RNF-S01
    const usuario = await Usuario.create({ nombre, apellido, username, password: hashed, rol });
    await logAudit(req, 'Usuario creado', `Nuevo usuario: ${username} (${rol})`);
    return res.status(201).json({ success: true, data: { id: usuario.id, nombre, apellido, username, rol } });
  } catch (e) { return res.status(400).json({ success: false, error: e.message }); }
});

router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario) return res.status(404).json({ success: false, error: 'Usuario no encontrado' });
    const updates = { ...req.body };
    if (updates.password) { updates.password = await bcrypt.hash(updates.password, 12); }
    else { delete updates.password; }
    await usuario.update(updates);
    await logAudit(req, 'Usuario editado', `Actualizado: ${usuario.username} → rol:${usuario.rol}`);
    return res.json({ success: true });
  } catch (e) { return res.status(400).json({ success: false, error: e.message }); }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario) return res.status(404).json({ success: false, error: 'No encontrado' });
    if (usuario.username === 'admin') return res.status(403).json({ success: false, error: 'No se puede eliminar el admin principal' });
    await usuario.update({ activo: false });
    await logAudit(req, 'Usuario eliminado', `Dado de baja: ${usuario.username}`);
    return res.json({ success: true });
  } catch (e) { return res.status(500).json({ success: false, error: e.message }); }
});

module.exports = router;
