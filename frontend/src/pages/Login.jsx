import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaPills, FaEye, FaEyeSlash } from 'react-icons/fa';
import { useAuth } from '@hooks/index';
import './Login.css';

export default function Login() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Credenciales incorrectas');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        {loading && (
          <div className="loading-wrap" role="status" aria-live="polite">
            <div className="loading-spinner" />
            <span className="loading-msg">Verificando credenciales...</span>
          </div>
        )}

        <div className="login-header">
          <div className="login-logo">
            <FaPills />
          </div>
          <span className="login-badge">SISTEMA DE GESTIÓN</span>
          <h1 className="login-title">Venta de Medicina B y B</h1>
        </div>

        {error && (
          <div className="alert alert-error login-alert" role="alert">
            {error}
          </div>
        )}

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-group login-group">
            <label htmlFor="username">USUARIO</label>
            <input
              id="username"
              className="form-input login-input"
              type="text"
              value={form.username}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              placeholder=""
              autoComplete="username"
              autoFocus
              required
            />
          </div>

          <div className="form-group login-group">
            <label htmlFor="password">CONTRASEÑA</label>
            <div className="login-password-wrap">
              <input
                id="password"
                className="form-input login-input login-input-password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="login-eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
          </div>

          <button className="login-btn" type="submit" disabled={loading}>
            {loading ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </form>

        <div className="login-footer">
          <p className="login-hint">admin / admin123 · cajero1 / cajero123</p>
        </div>
      </div>
    </div>
  );
}