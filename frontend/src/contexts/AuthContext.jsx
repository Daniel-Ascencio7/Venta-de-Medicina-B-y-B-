import { createContext, useState, useEffect, useCallback } from 'react';
import authService from '@services/auth.service';

export const AuthContext = createContext(null);

const STORAGE_PERMISOS_KEY = 'farmacia_permisos_custom_v1';

// Permisos base por rol — RF-07
export const PERMISOS_ROL = {
  administrador: [
    'dashboard.ver',
    'ventas.registrar',
    'ventas.anular',
    'inventario.ver',
    'inventario.gestionar',
    'vencimientos.ver',
    'proveedores.ver',
    'proveedores.gestionar',
    'compras.ver',
    'compras.gestionar',
    'compras.anular',
    'kardex.ver',
    'reportes.ver',
    'usuarios.ver',
    'usuarios.gestionar',
    'auditoria.ver',
  ],
  cajero: [
    'dashboard.ver',
    'ventas.registrar',
    'inventario.ver',
    'vencimientos.ver',
  ],
};

export const CATALOGO_PERMISOS = [
  { key: 'dashboard.ver',        label: 'Ver Dashboard',              grupo: 'General' },
  { key: 'ventas.registrar',     label: 'Registrar ventas (POS)',     grupo: 'Operación' },
  { key: 'ventas.anular',        label: 'Anular ventas',              grupo: 'Operación' },
  { key: 'inventario.ver',       label: 'Ver inventario',             grupo: 'Inventario' },
  { key: 'inventario.gestionar', label: 'Crear / editar / borrar',    grupo: 'Inventario' },
  { key: 'vencimientos.ver',     label: 'Ver vencimientos',           grupo: 'Inventario' },
  { key: 'kardex.ver',           label: 'Ver Kardex',                 grupo: 'Inventario' },
  { key: 'compras.ver',          label: 'Ver compras',                grupo: 'Compras' },
  { key: 'compras.gestionar',    label: 'Registrar compras',          grupo: 'Compras' },
  { key: 'compras.anular',       label: 'Anular compras',             grupo: 'Compras' },
  { key: 'proveedores.ver',      label: 'Ver proveedores',            grupo: 'Compras' },
  { key: 'proveedores.gestionar',label: 'Gestionar proveedores',     grupo: 'Compras' },
  { key: 'reportes.ver',         label: 'Ver y exportar reportes',    grupo: 'Administración' },
  { key: 'usuarios.ver',         label: 'Ver usuarios',               grupo: 'Administración' },
  { key: 'usuarios.gestionar',   label: 'Gestionar usuarios/permisos',grupo: 'Administración' },
  { key: 'auditoria.ver',        label: 'Ver auditoría',              grupo: 'Administración' },
];

function leerOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_PERMISOS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function AuthProvider({ children }) {
  const [user,            setUser]            = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading,         setLoading]         = useState(true);
  const [customPermisos,  setCustomPermisos]  = useState(leerOverrides);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PERMISOS_KEY, JSON.stringify(customPermisos));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [customPermisos]);

  // Al montar: verificar cookie de sesión activa con /auth/me
  useEffect(() => {
    const verifySession = async () => {
      try {
        const usuario = await authService.getProfile();
        setUser(usuario);
        setIsAuthenticated(true);
      } catch {
        setUser(null);
        setIsAuthenticated(false);
      } finally {
        setLoading(false);
      }
    };
    verifySession();

    const onExpired = () => { setUser(null); setIsAuthenticated(false); };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    setUser(data.usuario);
    setIsAuthenticated(true);
    return data;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const getPermisosUsuario = useCallback((usuarioTarget) => {
    if (!usuarioTarget) return [];
    const base = PERMISOS_ROL[usuarioTarget.rol] || [];
    const clave = usuarioTarget.id ?? usuarioTarget.username;
    if (clave !== undefined && clave !== null && Array.isArray(customPermisos[clave])) {
      return customPermisos[clave];
    }
    if (Array.isArray(usuarioTarget.permisos)) {
      return usuarioTarget.permisos;
    }
    return base;
  }, [customPermisos]);

  const setPermisosUsuario = useCallback((usuarioTarget, listaPermisos) => {
    if (!usuarioTarget) return;
    const clave = usuarioTarget.id ?? usuarioTarget.username;
    if (clave === undefined || clave === null) return;
    setCustomPermisos(prev => ({
      ...prev,
      [clave]: [...new Set(listaPermisos)],
    }));
  }, []);

  const resetPermisosUsuario = useCallback((usuarioTarget) => {
    if (!usuarioTarget) return;
    const clave = usuarioTarget.id ?? usuarioTarget.username;
    if (clave === undefined || clave === null) return;
    setCustomPermisos(prev => {
      const next = { ...prev };
      delete next[clave];
      return next;
    });
  }, []);

  const hasPermiso = useCallback((permiso) => {
    if (!user) return false;
    if (user.rol === 'administrador') return true;
    return getPermisosUsuario(user).includes(permiso);
  }, [user, getPermisosUsuario]);

  const hasAnyPermiso = useCallback((...permisos) => {
    return permisos.some(p => hasPermiso(p));
  }, [hasPermiso]);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      loading,
      login,
      logout,
      hasPermiso,
      hasAnyPermiso,
      getPermisosUsuario,
      setPermisosUsuario,
      resetPermisosUsuario,
      catalogoPermisos: CATALOGO_PERMISOS,
    }}>
      {children}
    </AuthContext.Provider>
  );
}