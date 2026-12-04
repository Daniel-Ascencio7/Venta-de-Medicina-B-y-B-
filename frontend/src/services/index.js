import api from './api';

// ── Helper genérico de error ──────────────────────────────
const handleError = (error) => {
  if (error.response) {
    const d = error.response.data || {};
    return new Error(d.details || d.mensaje || d.message || d.error || 'Error en el servidor');
  }
  if (error.request) return new Error('No se pudo conectar con el servidor.');
  return new Error(error.message || 'Error desconocido');
};

// ── PRODUCTOS ─────────────────────────────────────────────
export const productosService = {
  async getAll(params = {}) {
    try { const r = await api.get('/productos', { params }); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async getAlertas() {
    try { const r = await api.get('/productos/alertas'); return r.data; }
    catch (e) { throw handleError(e); }
  },
  async create(data) {
    try { const r = await api.post('/productos', data); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async update(id, data) {
    try { const r = await api.put(`/productos/${id}`, data); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async remove(id) {
    try { await api.delete(`/productos/${id}`); }
    catch (e) { throw handleError(e); }
  },
  async addLote(productoId, data) {
    try { const r = await api.post(`/productos/${productoId}/lotes`, data); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async retirarLote(productoId, loteId) {
    try { const r = await api.post(`/productos/${productoId}/lotes/${loteId}/retirar`); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
};

// ── VENTAS ────────────────────────────────────────────────
export const ventasService = {
  async getAll(params = {}) {
    try { const r = await api.get('/ventas', { params }); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async create(data) {
    try { const r = await api.post('/ventas', data); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async anular(id) {
    try { await api.put(`/ventas/${id}/anular`); }
    catch (e) { throw handleError(e); }
  },
};

// ── PROVEEDORES ───────────────────────────────────────────
export const proveedoresService = {
  async getAll(params = {}) {
    try { const r = await api.get('/proveedores', { params }); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async create(data) {
    try { const r = await api.post('/proveedores', data); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async update(id, data) {
    try { const r = await api.put(`/proveedores/${id}`, data); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async remove(id) {
    try { await api.delete(`/proveedores/${id}`); }
    catch (e) { throw handleError(e); }
  },
};

// ── USUARIOS ──────────────────────────────────────────────
export const usuariosService = {
  async getAll() {
    try { const r = await api.get('/usuarios'); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async create(data) {
    try { const r = await api.post('/usuarios', data); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async update(id, data) {
    try { await api.put(`/usuarios/${id}`, data); }
    catch (e) { throw handleError(e); }
  },
  async remove(id) {
    try { await api.delete(`/usuarios/${id}`); }
    catch (e) { throw handleError(e); }
  },
};

// ── REPORTES ──────────────────────────────────────────────
export const reportesService = {
  async getVentas(params = {}) {
    try { const r = await api.get('/reportes/ventas', { params }); return r.data; }
    catch (e) { throw handleError(e); }
  },
  async getProductosMasVendidos() {
    try { const r = await api.get('/reportes/productos-mas-vendidos'); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
  async getCierreCaja(fecha) {
    try { const r = await api.get('/reportes/cierre-caja', { params: { fecha } }); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
};

// ── DASHBOARD ─────────────────────────────────────────────
export const dashboardService = {
  async get() {
    try { const r = await api.get('/dashboard'); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
};

// ── AUDITORIA ─────────────────────────────────────────────
export const auditoriaService = {
  async getAll(params = {}) {
    try { const r = await api.get('/auditoria', { params }); return r.data.data; }
    catch (e) { throw handleError(e); }
  },
};