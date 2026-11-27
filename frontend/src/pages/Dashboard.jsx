import { useState, useEffect } from 'react';
import { dashboardService, productosService } from '@services/index';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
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
      if (a.status === 'fulfilled') setAlertas(a.value);
      
      // Retraso de prueba para lucir el efecto borroso en la presentación
      setTimeout(() => {
        setLoading(false);
      }, 2000);
    };
    cargar();
  }, []);

  const COLORS = ['#0f6b4f', '#e67e22', '#c0392b', '#2980b9'];

  const pieData = [
    { name: 'Stock OK',    value: (stats?.totalProductos || 0) - (stats?.stockBajo || 0) },
    { name: 'Stock bajo',  value: stats?.stockBajo  || 0 },
    { name: 'Por vencer',  value: stats?.porVencer  || 0 },
  ];

  return (
    <div className="page-container" style={{ position: 'relative', minHeight: '80vh' }}>
      {/*  Capa de difuminación Glassmorphism que flota mientras carga el dashboard */}
      {loading && <Loading message="Cargando panel ejecutivo..." />}

      <div className={`page-content-wrapper ${loading ? 'opacity-30 pointer-events-none' : ''}`} style={{ transition: 'opacity 0.3s ease' }}>
        <div className="page-header">
          <div>
            <h1>Dashboard</h1>
            <p>Vista ejecutiva — Farmacia La Salud, Sonsonate</p>
          </div>
        </div>

        {/* Métricas */}
        <div className="metric-grid">
          <div className="metric-card">
            <div className="metric-icon green">💊</div>
            <div><div className="metric-value">{stats?.totalProductos ?? '—'}</div><div className="metric-label">Productos registrados</div></div>
          </div>
          <div className="metric-card">
            <div className="metric-icon amber">⚠️</div>
            <div><div className="metric-value">{stats?.stockBajo ?? '—'}</div><div className="metric-label">Con stock bajo</div></div>
          </div>
          <div className="metric-card">
            <div className="metric-icon red">📅</div>
            <div><div className="metric-value">{stats?.porVencer ?? '—'}</div><div className="metric-label">Por vencer (60 días)</div></div>
          </div>
          <div className="metric-card">
            <div className="metric-icon blue">🧾</div>
            <div><div className="metric-value">{stats?.ventasHoy ?? '—'}</div><div className="metric-label">Ventas hoy</div></div>
          </div>
        </div>

        <div className="grid2">
          {/* Gráfico Recharts — productos por estado */}
          <div className="card" style={{ padding: '20px' }}>
            <strong style={{ fontSize: 13, color: 'var(--text-secondary)' }}>📊 ESTADO DEL INVENTARIO</strong>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Alertas activas */}
          <div className="card" style={{ padding: '20px' }}>
            <strong style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 12 }}>🔔 ALERTAS DE INVENTARIO</strong>
            {alertas.stockBajo.length === 0 && alertas.porVencer.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>✅ Sin alertas activas</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {alertas.stockBajo.slice(0, 3).map(p => (
                  <div key={p.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', background:'#fff', borderRadius:8, border:'1px solid var(--border)', borderLeft:'4px solid var(--amber)' }}>
                    <span>⚠️</span>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:600, fontSize:13 }}>{p.nombre_comercial}</div>
                      <div style={{ fontSize:12, color:'var(--text-secondary)' }}>Stock: {p.stock_actual} · Mínimo: {p.stock_minimo}</div>
                    </div>
                    <span className={`badge ${p.stock_actual === 0 ? 'badge-red' : 'badge-amber'}`}>{p.stock_actual === 0 ? 'Agotado' : 'Stock bajo'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}