import { Navigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { useAuth } from '@hooks/index';
import Loading from './Loading';

export default function ProtectedRoute({ children, permisos = [] }) {
  const { isAuthenticated, loading, hasAnyPermiso } = useAuth();

  if (loading) return <Loading fullScreen message="Verificando sesión..." />;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (permisos.length > 0 && !hasAnyPermiso(...permisos)) return <Navigate to="/dashboard" replace />;

  return children;
}

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
  permisos: PropTypes.arrayOf(PropTypes.string),
};
