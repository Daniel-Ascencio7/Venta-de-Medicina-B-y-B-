/**
 * Middleware de autenticación por sesión (cookie HttpOnly)
 */

const PERMISOS_POR_ROL = {
  administrador: ['*'],
  cajero: [
    'dashboard.ver',
    'ventas.registrar',
    'inventario.ver',
    'vencimientos.ver',
  ],
};

const requireAuth = (req, res, next) => {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ success: false, error: 'No autenticado' });
  }
  req.usuario = req.session.usuario;
  next();
};

const requireAdmin = (req, res, next) => {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ success: false, error: 'No autenticado' });
  }
  if (req.session.usuario.rol !== 'administrador') {
    return res.status(403).json({ success: false, error: 'Acceso denegado. Solo administradores.' });
  }
  req.usuario = req.session.usuario;
  next();
};

const requirePermiso = (...permisosRequeridos) => (req, res, next) => {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ success: false, error: 'No autenticado' });
  }
  const usuario = req.session.usuario;
  req.usuario = usuario;

  if (usuario.rol === 'administrador') {
    return next();
  }

  const permisosUsuario = Array.isArray(usuario.permisos)
    ? usuario.permisos
    : (PERMISOS_POR_ROL[usuario.rol] || []);

  const permitido = permisosRequeridos.some(p => permisosUsuario.includes(p));
  if (!permitido) {
    return res.status(403).json({ success: false, error: 'Acceso denegado. Permiso insuficiente.' });
  }

  next();
};

module.exports = { requireAuth, requireAdmin, requirePermiso, PERMISOS_POR_ROL };