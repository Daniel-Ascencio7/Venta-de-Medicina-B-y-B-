import { Link, useLocation } from 'react-router-dom';
import {
  FaHome, FaShoppingCart, FaBoxes, FaCalendarTimes,
  FaTruck, FaChartBar, FaUsers, FaClipboardList, FaPills,
  FaReceipt, FaExchangeAlt,
} from 'react-icons/fa';
import { useAuth } from '@hooks/index';
import '../styles/Sidebar.css';

const NAV_ITEMS = [
  { icon: FaHome,          label: 'Dashboard',      href: '/dashboard',    permisos: ['dashboard.ver'] },
  { icon: FaShoppingCart,  label: 'Punto de Venta', href: '/ventas',       permisos: ['ventas.registrar'] },
  { icon: FaBoxes,         label: 'Inventario',     href: '/inventario',   permisos: ['inventario.ver'] },
  { icon: FaExchangeAlt,   label: 'Kardex',         href: '/kardex',       permisos: ['kardex.ver'] },
  { icon: FaCalendarTimes, label: 'Vencimientos',   href: '/vencimientos', permisos: ['vencimientos.ver'] },
  { icon: FaReceipt,       label: 'Compras',        href: '/compras',      permisos: ['compras.ver'] },
  { icon: FaTruck,         label: 'Proveedores',    href: '/proveedores',  permisos: ['proveedores.ver'] },
  { icon: FaChartBar,      label: 'Reportes',       href: '/reportes',     permisos: ['reportes.ver'] },
  { icon: FaUsers,         label: 'Usuarios',       href: '/usuarios',     permisos: ['usuarios.ver'] },
  { icon: FaClipboardList, label: 'Auditoría',      href: '/auditoria',    permisos: ['auditoria.ver'] },
];

export default function Sidebar() {
  const { pathname } = useLocation();
  const { hasAnyPermiso } = useAuth();

  const items = NAV_ITEMS.filter(item => hasAnyPermiso(...item.permisos));

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon"><FaPills /></div>
        <div className="logo-text">
          <h2>Venta de Medicina</h2>
              <h2>B y B</h2>
          <p>Sistema Farmacéutico</p>
        </div>
      </div>
      <nav className="sidebar-nav">
        {items.map(item => (
          <Link
            key={item.href}
            to={item.href}
            className={`nav-item ${pathname === item.href ? 'active' : ''}`}
          >
            <item.icon className="nav-icon" />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
      <div className="sidebar-footer">
        <span>Venta de Medicina B y B ,</span>
        <span>   Izalco, El Salvador</span>
      </div>
    </aside>
  );
}
