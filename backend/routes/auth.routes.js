const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { Usuario } = require('../models');
const { requireAuth } = require('../middleware/auth.middleware');
const { logAudit } = require('../middleware/audit.middleware');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Usuario y contraseña requeridos' });
    }
    const usuario = await Usuario.findOne({ where: { username: username.trim(), activo: true } });
    if (!usuario) {
      return res.status(401).json({ success: false, error: 'Error en login', details: 'Usuario o contraseña incorrectos' });
    }
    const valid = await bcrypt.compare(password, usuario.password);
    if (!valid) {
      return res.status(401).json({ success: false, error: 'Error en login', details: 'Usuario o contraseña incorrectos' });
    }
    const userData = {
      id: usuario.id,
      nombre: usuario.nombre,
      apellido: usuario.apellido,
      username: usuario.username,
      rol: usuario.rol,
    };
    req.session.usuario = userData;
    await logAudit(req, 'Login', `El usuario ${username} inició sesión`);
    return res.json({ success: true, usuario: userData });
  } catch (error) {
    console.error('Error login:', error);
    return res.status(500).json({ success: false, error: 'Error interno del servidor' });
  }
});

// POST /api/auth/logout
router.post('/logout', requireAuth, async (req, res) => {
  try {
    await logAudit(req, 'Logout', `El usuario ${req.usuario.username} cerró sesión`);
    req.session.destroy();
    res.clearCookie('connect.sid');
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Error al cerrar sesión' });
  }
});

// GET /api/auth/me — verifica la cookie de sesión activa
router.get('/me', requireAuth, async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.usuario.id);
    if (!usuario || !usuario.activo) {
      req.session.destroy();
      return res.status(401).json({ success: false, error: 'Sesión inválida' });
    }
    return res.json({
      success: true,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        username: usuario.username,
        rol: usuario.rol,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Error interno' });
  }
});

module.exports = router;
