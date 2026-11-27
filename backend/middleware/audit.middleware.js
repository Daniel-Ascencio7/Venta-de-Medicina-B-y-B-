const { Auditoria } = require('../models');

/**
 * Registra operaciones críticas en la tabla de auditoría
 * RNF-S02: log de eliminaciones, modificaciones de precio, cierres de caja
 */
const logAudit = async (req, accion, detalle) => {
  try {
    await Auditoria.create({
      usuario_id: req.session?.usuario?.id || null,
      username:   req.session?.usuario?.username || 'sistema',
      accion,
      detalle,
      fecha_hora: new Date(),
      ip: req.ip || req.headers['x-forwarded-for'] || 'desconocida',
    });
  } catch (err) {
    console.error('Error al registrar auditoría:', err.message);
  }
};

module.exports = { logAudit };
