import api from './api';

const authService = {
  async login(credentials) {
    try {
      const res = await api.post('/auth/login', {
        username: credentials.username?.trim(),
        password: credentials.password,
      });
      if (res.data.success && res.data.usuario) return res.data;
      throw new Error('Respuesta inválida del servidor');
    } catch (error) {
      throw this.handleError(error);
    }
  },

  async logout() {
    try { await api.post('/auth/logout'); }
    catch (e) { console.error('Error al cerrar sesión:', e); }
  },

  async getProfile() {
    try {
      const res = await api.get('/auth/me');
      if (!res.data.success || !res.data.usuario) throw new Error('Sesión inválida');
      return res.data.usuario;
    } catch (error) {
      throw this.handleError(error);
    }
  },

  handleError(error) {
    if (error.response) {
      const d = error.response.data || {};
      return new Error(d.details || d.mensaje || d.message || d.error || 'Error en el servidor');
    }
    if (error.request) return new Error('No se pudo conectar con el servidor.');
    return new Error(error.message || 'Error desconocido');
  },
};

export default authService;
