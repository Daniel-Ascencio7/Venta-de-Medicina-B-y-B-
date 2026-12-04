import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardService, productosService } from '@services/index';
import { Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import '@styles/Pages.css';
import Loading from '@components/Loading';

export default function Dashboard() {
  const [stats,   setStats]   = useState(null);
  const [alertas, setAlertas] = useState({ stockBajo: [], porVencer: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cargar = async () => {
      const [s, a] = await Promise.allSettled([
        dashboardService.get(),
        productosService.getAlertas(),
      ]);
      if (s.status === 'fulfilled') setStats(s.value);
      if (a.status === 'fulfilled') {
        setAlertas({
          stockBajo: a.value?.stockBajo || [],
          porVencer: a.value?.porVencer || [],
        });
      }
      setLoading(false);
    };
    cargar();
  }, []);

  const totalProductos = stats?.totalProductos ?? 0;
  const stockBajoCount = stats?.stockBajo ?? 0;
  const porVencerCount = stats?.porVencer ?? 0;
  const ventasHoyCount = stats?.ventasHoy ?? 0;

  const stockOk = Math.max(0, totalProductos - stockBajoCount);

  const pieData = [
    { name: 'Stock OK',   value: stockOk },
    { name: 'Stock bajo', value: stockBajoCount },
    { name: 'Por vencer', value: porVencerCount },
  ];

  const COLORS = ['#0f6b4f', '#e67e22', '#c0392b'];
  const totalAlertasLista = alertas.stockBajo.length + alertas.porVencer.length;

  return (
    <div className="page-container" style={{ position: 'relative', minHeight: '75vh' }}>
      {loading && <Loading message="Cargando panel ejecutivo..." />}

      <div
        className={`page-content-wrapper ${loading ? 'opacity-30 pointer-events-none' : ''}`}
        style={{ transition: 'opacity 0.2s ease' }}
      >
        {/* Encabezado con accesos rápidos */}
        <div className="page-header">
          <div>
            <h1>Dashboard</h1>
            <p>Vista ejecutiva — Farmacia La Salud, Sonsonate</p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/ventas" className="btn btn-primary btn-sm">
              + Nueva venta
            </Link>
            <Link to="/inventario" className="btn btn-primary btn-sm">
              Inventario
            </Link>
            <Link to="/vencimientos" className="btn btn-primary btn-sm">
              Vencimientos
            </Link>
          </div>
        </div>

        {/* Métricas */}
        <div className="metric-grid">
          <div className="metric-card" style={{ borderTop: '3px solid #0f6b4f' }}>
            <div className="metric-icon green">💊</div>
            <div>
              <div className="metric-value">{stats ? totalProductos : '—'}</div>
              <div className="metric-label">Productos registrados</div>
              <div className="metric-sub">Catálogo activo en sistema</div>
            </div>
          </div>

          <div className="metric-card" style={{ borderTop: '3px solid #e67e22' }}>
            <div className="metric-icon amber">⚠️</div>
            <div>
              <div className="metric-value">{stats ? stockBajoCount : '—'}</div>
              <div className="metric-label">Con stock bajo</div>
              <div className="metric-sub">Requieren reposición</div>
            </div>
          </div>

          <div className="metric-card" style={{ borderTop: '3px solid #c0392b' }}>
            <div className="metric-icon red">📅</div>
            <div>
              <div className="metric-value">{stats ? porVencerCount : '—'}</div>
              <div className="metric-label">Por vencer (60 días)</div>
              <div className="metric-sub">Control de lotes y caducidad</div>
            </div>
          </div>

          <div className="metric-card" style={{ borderTop: '3px solid #2980b9' }}>
            <div className="metric-icon blue">🧾</div>
            <div>
              <div className="metric-value">{stats ? ventasHoyCount : '—'}</div>
              <div className="metric-label">Ventas hoy</div>
              <div className="metric-sub">Operaciones del día</div>
            </div>
          </div>
        </div>

        {/* Gráfica y alertas */}
        <div className="grid2">
          <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13, color: 'var(--text-secondary)' }}>📊 ESTADO DEL INVENTARIO</strong>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                Total: {totalProductos}
              </span>
            </div>

            <ResponsiveContainer width="100%" height={235}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="48%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={34} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <strong style={{ fontSize: 13, color: 'var(--text-secondary)' }}>🔔 ALERTAS DE INVENTARIO</strong>
                <span className="badge badge-gray">
                  {totalAlertasLista} aviso{totalAlertasLista === 1 ? '' : 's'}
                </span>
              </div>

              {totalAlertasLista === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    padding: '38px 16px',
                    background: '#f9fafb',
                    borderRadius: 10,
                    border: '1px dashed var(--border)',
                  }}
                >
                  ✅ Todo en orden — Sin alertas activas
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {alertas.stockBajo.slice(0, 3).map(p => (
                    <div
                      key={`stock-${p.id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 12px',
                        background: '#fffbeb',
                        borderRadius: 10,
                        border: '1px solid #fde68a',
                        borderLeft: '4px solid #e67e22',
                      }}
                    >
                      <span style={{ fontSize: 16 }}>⚠️</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                          {p.nombre_comercial}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          Stock: <strong>{p.stock_actual}</strong> · Mínimo: {p.stock_minimo}
                        </div>
                      </div>
                      <span className={`badge ${p.stock_actual === 0 ? 'badge-red' : 'badge-amber'}`}>
                        {p.stock_actual === 0 ? 'Agotado' : 'Stock bajo'}
                      </span>
                    </div>
                  ))}

                  {alertas.porVencer.slice(0, 2).map(p => (
                    <div
                      key={`venc-${p.id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 12px',
                        background: '#fef2f2',
                        borderRadius: 10,
                        border: '1px solid #fecaca',
                        borderLeft: '4px solid #c0392b',
                      }}
                    >
                      <span style={{ fontSize: 16 }}>📅</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                          {p.nombre_comercial}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          Vence: <strong>{p.fecha_vencimiento || 'Revisar lote'}</strong>
                        </div>
                      </div>
                      <span className="badge badge-red">Por vencer</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 16,
                marginTop: 14,
                paddingTop: 10,
                borderTop: '1px solid var(--border)',
                fontSize: 12,
              }}
            >
              <Link to="/inventario" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>
                Ver inventario →
              </Link>
              <Link to="/vencimientos" style={{ color: 'var(--red)', fontWeight: 600, textDecoration: 'none' }}>
                Ver vencimientos →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}