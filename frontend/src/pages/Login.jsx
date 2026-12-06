import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaPills,
  FaEye,
  FaEyeSlash,
  FaUser,
  FaLock,
  FaShoppingCart,
  FaBoxes,
  FaCalendarAlt,
  FaChartBar,
  FaShieldAlt,
  FaSignInAlt,
} from 'react-icons/fa';
import { useAuth } from '@hooks/index';
import './Login.css';

const RECORDAR_USUARIO_KEY = 'farmacia_byb_recordar_usuario';
const USUARIO_GUARDADO_KEY = 'farmacia_byb_usuario_guardado';

export default function Login() {
  const [recordarUsuario, setRecordarUsuario] = useState(() => {
    try {
      return localStorage.getItem(RECORDAR_USUARIO_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [form, setForm] = useState(() => {
    try {
      const recordar = localStorage.getItem(RECORDAR_USUARIO_KEY) === 'true';
      const guardado = recordar ? localStorage.getItem(USUARIO_GUARDADO_KEY) || '' : '';
      return { username: guardado, password: '' };
    } catch {
      return { username: '', password: '' };
    }
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    try {
      localStorage.setItem(RECORDAR_USUARIO_KEY, String(recordarUsuario));
      if (recordarUsuario && form.username.trim()) {
        localStorage.setItem(USUARIO_GUARDADO_KEY, form.username.trim());
      } else if (!recordarUsuario) {
        localStorage.removeItem(USUARIO_GUARDADO_KEY);
      }
    } catch {
      // Ignorar errores de almacenamiento local
    }
  }, [recordarUsuario, form.username]);

  const handlePasswordKeyEvent = (e) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form);
      if (recordarUsuario && form.username.trim()) {
        localStorage.setItem(USUARIO_GUARDADO_KEY, form.username.trim());
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Credenciales incorrectas');
    } finally {
      setLoading(false);
    }
  };

  const modulos = [
    { icon: <FaShoppingCart />, label: 'Ventas y facturación' },
    { icon: <FaBoxes />, label: 'Control de inventario' },
    { icon: <FaCalendarAlt />, label: 'Alertas de vencimiento' },
    { icon: <FaChartBar />, label: 'Reportes y estadísticas' },
  ];

  return (
    <div className="byb-login-page">
      {/* Panel izquierdo: identidad visual y módulos */}
      <aside className="byb-left-panel" aria-label="Información del sistema">
        <div className="byb-left-overlay" />
        <div className="byb-left-content">
          <div className="byb-brand-pill">
            <span className="byb-brand-dot" />
            <span>Operación en punto de venta</span>
          </div>

          <h2 className="byb-left-title">Gestión farmacéutica clara y confiable</h2>
          <p className="byb-left-subtitle">
            Administra el mostrador, el stock y la caducidad de tus lotes desde un solo lugar.
          </p>

          <ul className="byb-feature-list">
            {modulos.map((item) => (
              <li key={item.label} className="byb-feature-item">
                <span className="byb-feature-icon">{item.icon}</span>
                <span className="byb-feature-text">{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Panel derecho: formulario de acceso */}
      <main className="byb-right-panel">
        <div className="byb-login-card">
          {loading && (
            <div className="byb-loading-overlay" role="status" aria-live="polite">
              <div className="byb-spinner" />
              <span>Verificando credenciales...</span>
            </div>
          )}

          <header className="byb-card-header">
            <div className="byb-logo-box">
              <FaPills />
            </div>
            <h1 className="byb-title">Venta de Medicina B y B</h1>
            <p className="byb-subtitle">Sistema de Gestión Integral</p>
          </header>

          {error && (
            <div className="byb-alert-error" role="alert">
              {error}
            </div>
          )}

          <form className="byb-form" onSubmit={handleSubmit}>
            <div className="byb-field">
              <label htmlFor="username" className="byb-label">
                USUARIO
              </label>
              <div className="byb-input-wrapper">
                <FaUser className="byb-input-icon" aria-hidden="true" />
                <input
                  id="username"
                  type="text"
                  className="byb-input"
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  placeholder="Ingresa tu usuario"
                  autoComplete="username"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div className="byb-field">
              <div className="byb-label-row">
                <label htmlFor="password" className="byb-label">
                  CONTRASEÑA
                </label>
                {capsLockOn && (
                  <span className="byb-caps-badge" role="status">
                    Bloq Mayús activo
                  </span>
                )}
              </div>

              <div className="byb-input-wrapper">
                <FaLock className="byb-input-icon" aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="byb-input byb-input-password"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  onKeyDown={handlePasswordKeyEvent}
                  onKeyUp={handlePasswordKeyEvent}
                  placeholder="Ingresa tu contraseña"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="byb-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            <div className="byb-options-row">
              <label className="byb-checkbox-label">
                <input
                  type="checkbox"
                  checked={recordarUsuario}
                  onChange={(e) => setRecordarUsuario(e.target.checked)}
                />
                <span>Recordar usuario</span>
              </label>
            </div>

            <button type="submit" className="byb-submit-btn" disabled={loading}>
              <FaSignInAlt className="byb-btn-icon" aria-hidden="true" />
              <span>{loading ? 'Ingresando...' : 'Iniciar sesión'}</span>
            </button>
          </form>

          <div className="byb-security-badge">
            <FaShieldAlt aria-hidden="true" />
            <span>Acceso seguro y confidencial</span>
          </div>
        </div>
      </main>
    </div>
  );
}