import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaUser, FaChevronDown, FaSignOutAlt } from 'react-icons/fa';
import { useAuth } from '@hooks/index';
import '../styles/Navbar.css';

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const displayName = [user?.nombre, user?.apellido].filter(Boolean).join(' ') || user?.username || 'Usuario';
  const rolLabel    = user?.rol === 'administrador' ? 'Administrador' : 'Cajero';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (!user) return null;

  return (
    <header className="navbar">
      <div className="navbar-wrapper">
        <div className="navbar-left">
          <h1 className="navbar-title">Venta de Medicina B y B — Panel</h1>
        </div>
        <div className="navbar-right">
          <div className="greeting">
            <p className="greeting-text">Bienvenido,</p>
            <p className="greeting-role">{rolLabel}</p>
          </div>
          <div className="user-profile">
            <div className="user-dropdown-wrapper">
              <button className="user-dropdown-trigger" onClick={() => setOpen(o => !o)}>
                <div className="user-avatar"><FaUser /></div>
                <span className="user-name">{displayName}</span>
                <FaChevronDown className={`chevron ${open ? 'open' : ''}`} />
              </button>
              {open && (
                <div className="user-dropdown-menu">
                  <div className="dropdown-header">
                    <strong>{displayName}</strong>
                    <span>{user.username}</span>
                  </div>
                  <button className="dropdown-item danger" onClick={handleLogout}>
                    <FaSignOutAlt /> Cerrar sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
