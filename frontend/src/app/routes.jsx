import { Navigate } from 'react-router-dom';
import Layout from '@components/Layout';
import ProtectedRoute from '@components/ProtectedRoute';

import Login          from '@pages/Login';
import Dashboard      from '@pages/Dashboard';
import PuntoVenta     from '@pages/PuntoVenta';
import Inventario     from '@pages/Inventario';
import Kardex         from '@pages/Kardex';
import Vencimientos   from '@pages/Vencimientos';
import Compras        from '@pages/Compras';
import Proveedores    from '@pages/Proveedores';
import Reportes       from '@pages/Reportes';
import Usuarios       from '@pages/Usuarios';
import Auditoria      from '@pages/Auditoria';

const protectedElement = (Page, permisos = []) => (
  <ProtectedRoute permisos={permisos}>
    <Layout>
      <Page />
    </Layout>
  </ProtectedRoute>
);

export const appRoutes = [
  { path: '/',              element: <Login /> },
  { path: '/dashboard',     element: protectedElement(Dashboard,    ['dashboard.ver']) },
  { path: '/ventas',        element: protectedElement(PuntoVenta,   ['ventas.registrar']) },
  { path: '/inventario',    element: protectedElement(Inventario,   ['inventario.ver']) },
  { path: '/kardex',        element: protectedElement(Kardex,       ['kardex.ver']) },
  { path: '/vencimientos',  element: protectedElement(Vencimientos, ['vencimientos.ver']) },
  { path: '/compras',       element: protectedElement(Compras,      ['compras.ver']) },
  { path: '/proveedores',   element: protectedElement(Proveedores,  ['proveedores.ver']) },
  { path: '/reportes',      element: protectedElement(Reportes,     ['reportes.ver']) },
  { path: '/usuarios',      element: protectedElement(Usuarios,     ['usuarios.ver']) },
  { path: '/auditoria',     element: protectedElement(Auditoria,    ['auditoria.ver']) },
  { path: '*',              element: <Navigate to="/dashboard" replace /> },
];