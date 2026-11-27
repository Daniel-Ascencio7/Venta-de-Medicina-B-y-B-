/**
 * Instancia centralizada de Axios — Farmacia La Salud
 * withCredentials: true → envía la cookie HttpOnly automáticamente
 * Interceptores: 401 (sesión expirada), 403 (sin permisos), 500 (error servidor)
 */
import axios from 'axios';

const api = axios.create({
  baseURL:         import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,   // CRÍTICO: envía la cookie de sesión en cada request
  timeout:         10000,
  headers: { 'Content-Type': 'application/json' },
});

// Response interceptor — manejo global de errores HTTP
api.interceptors.response.use(
  response => response,
  error => {
    const status = error.response?.status;
    if (status === 401) {
      // Sesión expirada — el AuthContext reaccionará limpiando el estado
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    if (status === 403) {
      console.warn('[Farmacia API] Acceso denegado (403):', error.config?.url);
    }
    if (status >= 500) {
      console.error('[Farmacia API] Error de servidor (5xx):', error.config?.url);
    }
    return Promise.reject(error);
  }
);

export default api;
