import { useState, useEffect, useMemo, useCallback, useRef, useContext } from 'react';
import { FaEye, FaBan, FaPlusCircle } from 'react-icons/fa';
import api from '@services/api';
import { ventasService, productosService } from '@services/index';
import { AuthContext } from '@contexts/AuthContext';
import Modal from '@components/Modal';
import '@styles/Pages.css';
import Loading from '@components/Loading';

const ESTILO_LABEL = {
  display: 'block',
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: '#475569',
  marginBottom: '0.32rem',
};

const ESTILO_INPUT = {
  width: '100%',
  padding: '0.52rem 0.7rem',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  backgroundColor: '#ffffff',
  color: '#0f172a',
  fontSize: '0.9rem',
  boxSizing: 'border-box',
};

function usePuntoVentaPage() {
  const { user, hasPermiso } = useContext(AuthContext) || { user: null, hasPermiso: () => false };

  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [search, setSearch] = useState('');
  const [searchVentas, setSearchVentas] = useState('');
  const [carrito, setCarrito] = useState([]);
  const [metodo, setMetodo] = useState('efectivo');
  const [clienteSeleccionado, setClienteSeleccionado] = useState('');

  const [loading, setLoading] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const scannerInputRef = useRef(null);

  // Detalle y anulación de venta/factura
  const [ventaDetalle, setVentaDetalle] = useState(null);
  const [ventaAnular, setVentaAnular] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [anulando, setAnulando] = useState(false);

  // Modal nuevo cliente
  const [modalNuevoCliente, setModalNuevoCliente] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoDocumento, setNuevoDocumento] = useState('');
  const [guardandoCliente, setGuardandoCliente] = useState(false);

  const cargarDatos = useCallback(async () => {
    try {
      setLoading(true);
      const [resProds, resVentas, resClientes] = await Promise.all([
        productosService.getAll(),
        api.get('/ventas').catch(() => ({ data: { data: [] } })),
        api.get('/clientes').catch(() => ({ data: { data: [] } })),
      ]);
      setProductos(resProds);
      setVentas(resVentas.data?.data || []);
      setClientes(resClientes.data?.data || []);
      setTimeout(() => {
        setLoading(false);
      }, 800);
    } catch (err) {
      setLoading(false);
      console.error(err);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const puedeAnular = Boolean(user?.rol === 'administrador' || hasPermiso?.('ventas.anular'));

  const prodsFiltrados = useMemo(() => {
    const t = search.toLowerCase();
    return productos.filter(
      p => p.stock_actual > 0 && (p.nombre_comercial?.toLowerCase().includes(t) || p.codigo_barras?.includes(t))
    );
  }, [productos, search]);

  const ventasFiltradas = useMemo(() => {
    const t = searchVentas.trim().toLowerCase();
    if (!t) return ventas;
    return ventas.filter(v => {
      const idMatch = String(v.id || '').includes(t);
      const estadoMatch = (v.estado || '').toLowerCase().includes(t);
      const userMatch = (v.usuario?.username || '').toLowerCase().includes(t);
      const clienteMatch = (v.cliente?.nombre || '').toLowerCase().includes(t);
      return idMatch || estadoMatch || userMatch || clienteMatch;
    });
  }, [ventas, searchVentas]);

  const agregar = useCallback((prod) => {
    setCarrito(c => {
      const ex = c.find(x => x.producto_id === prod.id);
      if (ex) {
        if (ex.cantidad >= prod.stock_actual) return c;
        return c.map(x => x.producto_id === prod.id ? { ...x, cantidad: x.cantidad + 1 } : x);
      }
      return [...c, { producto_id: prod.id, nombre: prod.nombre_comercial, cantidad: 1, precio: parseFloat(prod.precio_venta) }];
    });
  }, []);

  const handleScannerKeyDown = useCallback((e) => {
    if (e.key !== 'Enter') return;
    const codigo = search.trim().toLowerCase();
    if (!codigo) return;

    const matchExacto = productos.find(
      p => p.stock_actual > 0 && String(p.codigo_barras || '').trim().toLowerCase() === codigo
    );

    if (matchExacto) {
      e.preventDefault();
      agregar(matchExacto);
      setSearch('');
      scannerInputRef.current?.focus();
    }
  }, [search, productos, agregar]);

  const actualizar = useCallback((idx, delta) => {
    setCarrito(c => {
      const nuevo = [...c];
      nuevo[idx] = { ...nuevo[idx], cantidad: nuevo[idx].cantidad + delta };
      if (nuevo[idx].cantidad <= 0) nuevo.splice(idx, 1);
      return nuevo;
    });
  }, []);

  const quitar = useCallback((idx) => setCarrito(c => c.filter((_, i) => i !== idx)), []);

  const total = useMemo(() => carrito.reduce((s, i) => s + i.precio * i.cantidad, 0), [carrito]);

  const completar = useCallback(async () => {
    if (!carrito.length) { alert('El carrito está vacío'); return; }
    try {
      const r = await ventasService.create({
        items: carrito,
        metodo_pago: metodo,
        cliente_id: clienteSeleccionado || null,
      });
      setMensaje(`Venta #${r.id} registrada — $${parseFloat(r.total).toFixed(2)}`);
      setCarrito([]);
      setClienteSeleccionado('');
      await cargarDatos();
      setTimeout(() => setMensaje(''), 4000);
    } catch (e) { alert(e.message); }
  }, [carrito, metodo, clienteSeleccionado, cargarDatos]);

  const abrirAnularVenta = useCallback((venta) => {
    setVentaAnular(venta);
    setMotivoAnulacion('');
  }, []);

  const confirmarAnularVenta = useCallback(async (e) => {
    e.preventDefault();
    if (!ventaAnular) return;
    if (!motivoAnulacion.trim()) {
      alert('Debe indicar el motivo de anulación');
      return;
    }

    const ok = window.confirm(
      `¿Deseas anular la venta/factura #${ventaAnular.id}? El registro quedará como ANULADA y el stock regresará al inventario.`
    );
    if (!ok) return;

    setAnulando(true);
    try {
      await api.put(`/ventas/${ventaAnular.id}/anular`, { motivo: motivoAnulacion.trim() });
      setMensaje(`Venta/factura #${ventaAnular.id} anulada sin borrar el registro y stock reintegrado.`);
      setVentaAnular(null);
      setMotivoAnulacion('');
      await cargarDatos();
      setTimeout(() => setMensaje(''), 5000);
    } catch (err) {
      alert(err.response?.data?.error || 'No se pudo anular la venta');
    } finally {
      setAnulando(false);
    }
  }, [ventaAnular, motivoAnulacion, cargarDatos]);

  const guardarNuevoCliente = useCallback(async (e) => {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    setGuardandoCliente(true);
    try {
      const res = await api.post('/clientes', {
        nombre: nuevoNombre.trim(),
        documento: nuevoDocumento.trim() || null,
      });
      const nuevoCli = res.data?.data;
      if (nuevoCli) {
        setClientes(prev => [...prev, nuevoCli]);
        setClienteSeleccionado(nuevoCli.id);
      }
      setModalNuevoCliente(false);
      setNuevoNombre('');
      setNuevoDocumento('');
      setMensaje('Cliente registrado y seleccionado.');
      setTimeout(() => setMensaje(''), 4000);
    } catch (err) {
      alert(err.response?.data?.error || 'No se pudo registrar el cliente');
    } finally {
      setGuardandoCliente(false);
    }
  }, [nuevoNombre, nuevoDocumento]);

  return {
    prodsFiltrados,
    ventasFiltradas,
    clientes,
    search,
    setSearch,
    searchVentas,
    setSearchVentas,
    carrito,
    metodo,
    setMetodo,
    total,
    loading,
    mensaje,
    puedeAnular,
    clienteSeleccionado,
    setClienteSeleccionado,
    agregar,
    actualizar,
    quitar,
    completar,
    handleScannerKeyDown,
    scannerInputRef,
    ventaDetalle,
    setVentaDetalle,
    ventaAnular,
    setVentaAnular,
    motivoAnulacion,
    setMotivoAnulacion,
    anulando,
    abrirAnularVenta,
    confirmarAnularVenta,
    modalNuevoCliente,
    setModalNuevoCliente,
    nuevoNombre,
    setNuevoNombre,
    nuevoDocumento,
    setNuevoDocumento,
    guardandoCliente,
    guardarNuevoCliente,
  };
}

export function PuntoVenta() {
  const h = usePuntoVentaPage();
  return (
    <div className="page-container" style={{ position: 'relative', minHeight: '80vh' }}>
      {h.loading && <Loading message="Cargando catálogo de venta..." />}

      <div className={`page-content-wrapper ${h.loading ? 'opacity-30 pointer-events-none' : ''}`} style={{ transition: 'opacity 0.3s ease' }}>
        <div className="page-header"><div><h1>Punto de Venta</h1></div></div>
        {h.mensaje && <div className="alert alert-success">{h.mensaje}</div>}
        <div className="grid2" style={{ alignItems: 'start' }}>
          {/* Buscar producto */}
          <div className="card">
            <div style={{ padding:'14px 18px', background:'linear-gradient(135deg,var(--primary),var(--primary-light))', color:'#fff', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <strong>Buscar producto</strong>
              <div style={{ display:'flex', alignItems:'center', gap:8, background:'rgba(255,255,255,.15)', border:'1px solid rgba(255,255,255,.3)', borderRadius:7, padding:'0 10px', height:34 }}>
                <input ref={h.scannerInputRef} value={h.search} onChange={e => h.setSearch(e.target.value)} onKeyDown={h.handleScannerKeyDown} placeholder="Nombre o código..." style={{ border:'none', background:'transparent', color:'#fff', width:160, fontFamily:'inherit', fontSize:13 }}/>
              </div>
            </div>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead><tr style={{ background:'#f7faf8' }}><th style={{ padding:'9px 14px', fontSize:11, fontWeight:700, color:'var(--text-secondary)', textTransform:'uppercase', textAlign:'left' }}>Producto</th><th>Stock</th><th>Precio</th><th></th></tr></thead>
                <tbody>
                  {h.prodsFiltrados.map(p => (
                    <tr key={p.id} style={{ borderBottom:'1px solid #eef3f0' }}>
                      <td style={{ padding:'10px 14px' }}><strong>{p.nombre_comercial}</strong><br/><small style={{ color:'var(--text-muted)' }}>{p.presentacion}</small></td>
                      <td style={{ padding:'10px 14px' }}><span className={`badge ${p.stock_actual <= p.stock_minimo ? 'badge-amber' : 'badge-green'}`}>{p.stock_actual}</span></td>
                      <td style={{ padding:'10px 14px', fontFamily:'monospace', fontWeight:700 }}>${parseFloat(p.precio_venta).toFixed(2)}</td>
                      <td style={{ padding:'10px 14px' }}><button className="btn btn-primary btn-sm" onClick={() => h.agregar(p)}>+ Agregar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Carrito */}
          <div>
            <div className="card" style={{ marginBottom:14 }}>
              <div style={{ padding:'14px 18px', background:'linear-gradient(135deg,#1a3a2a,#0f6b4f)', color:'#fff' }}><strong>🛒 Carrito</strong></div>
              {h.carrito.length === 0 ? <div style={{ textAlign:'center', padding:24, color:'var(--text-muted)' }}>Carrito vacío</div> : (
                <>
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr style={{ background:'#f7faf8' }}><th style={{ padding:'9px 14px', fontSize:11, fontWeight:700, textAlign:'left' }}>Producto</th><th>Cant.</th><th>Subtotal</th><th></th></tr></thead>
                    <tbody>
                      {h.carrito.map((item, i) => (
                        <tr key={i} style={{ borderBottom:'1px solid #eef3f0' }}>
                          <td style={{ padding:'9px 14px', fontSize:13 }}>{item.nombre}</td>
                          <td style={{ textAlign:'center' }}>
                            <div style={{ display:'flex', alignItems:'center', gap:6, justifyContent:'center' }}>
                              <button onClick={() => h.actualizar(i,-1)} style={{ width:22, height:22, border:'1px solid var(--border)', borderRadius:4, cursor:'pointer', background:'#eee' }}>−</button>
                              <span style={{ fontFamily:'monospace', fontWeight:700 }}>{item.cantidad}</span>
                              <button onClick={() => h.actualizar(i,1)}  style={{ width:22, height:22, border:'1px solid var(--border)', borderRadius:4, cursor:'pointer', background:'#eee' }}>+</button>
                            </div>
                          </td>
                          <td style={{ textAlign:'right', fontFamily:'monospace', fontWeight:700, padding:'9px 14px' }}>${(item.precio*item.cantidad).toFixed(2)}</td>
                          <td><button className="btn btn-delete btn-sm" onClick={() => h.quitar(i)}>✕</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ padding:'14px 18px', borderTop:'2px solid var(--primary)', display:'flex', justifyContent:'space-between', alignItems:'center', background:'#f7faf8' }}>
                    <span style={{ fontWeight:700, color:'var(--text-secondary)' }}>TOTAL</span>
                    <span style={{ fontSize:24, fontWeight:700, fontFamily:'monospace', color:'var(--primary)' }}>${h.total.toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>

            {/* Cliente y pago */}
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div className="form-group">
                <label style={ESTILO_LABEL}>Nombre del cliente</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <select
                    className="form-input"
                    value={h.clienteSeleccionado}
                    onChange={e => h.setClienteSeleccionado(e.target.value)}
                    style={ESTILO_INPUT}
                  >
                    <option value="">Seleccionar cliente...</option>
                    {h.clientes.map(c => (
                      <option key={c.id} value={c.id}>{c.nombre} {c.documento ? `(${c.documento})` : ''}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => h.setModalNuevoCliente(true)}
                    title="Registrar nuevo cliente"
                    style={{ padding: '0.52rem 0.7rem' }}
                  >
                    <FaPlusCircle />
                  </button>
                </div>
              </div>
              <div className="form-group">
                <label style={ESTILO_LABEL}>Método de pago</label>
                <select className="form-input" value={h.metodo} onChange={e => h.setMetodo(e.target.value)} style={ESTILO_INPUT}>
                  <option value="efectivo">Efectivo</option>
                </select>
              </div>
              <button className="btn btn-primary" style={{ width:'100%', justifyContent:'center', padding:12 }} onClick={h.completar}>Confirmar venta</button>
            </div>
          </div>
        </div>

        {/* Ventas / Facturas registradas debajo del Punto de Venta */}
        <div className="card" style={{ marginTop: 22 }}>
          <div
            style={{
              padding: '14px 18px',
              background: 'linear-gradient(135deg,var(--primary),var(--primary-light))',
              color: '#fff',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong>Ventas / Facturas Registradas</strong>
              <div style={{ fontSize: 12, opacity: 0.9 }}>
                Consulta el comprobante y anula ventas sin borrar el historial (reintegra stock y registra en Kardex)
              </div>
            </div>
            <input
              value={h.searchVentas}
              onChange={e => h.setSearchVentas(e.target.value)}
              placeholder="Buscar venta #, usuario, cliente o estado..."
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: 7,
                border: '1px solid rgba(255,255,255,.35)',
                background: 'rgba(255,255,255,.16)',
                color: '#fff',
                fontSize: 13,
                minWidth: 250,
              }}
            />
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f7faf8' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left' }}>Venta / Factura</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left' }}>Fecha / Hora</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left' }}>Cajero / Usuario</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left' }}>Cliente</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left' }}>Total</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left' }}>Estado</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {h.ventasFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>
                      No hay ventas registradas
                    </td>
                  </tr>
                ) : (
                  h.ventasFiltradas.map(v => (
                    <tr key={v.id} style={{ borderBottom: '1px solid #eef3f0' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 700 }}>#{v.id}</td>
                      <td style={{ padding: '10px 14px' }}>{v.fecha_hora ? new Date(v.fecha_hora).toLocaleString() : '—'}</td>
                      <td style={{ padding: '10px 14px' }}>{v.usuario?.username || '—'}</td>
                      <td style={{ padding: '10px 14px' }}>{v.cliente?.nombre || '—'}</td>
                      <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontWeight: 700 }}>${Number(v.total || 0).toFixed(2)}</td>
                      <td style={{ padding: '10px 14px' }}>
                        <span className={`badge ${v.estado === 'anulada' ? 'badge-danger' : 'badge-green'}`}>
                          {v.estado}
                        </span>
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => h.setVentaDetalle(v)}
                            title="Ver detalle de factura"
                          >
                            <FaEye />
                          </button>
                          {h.puedeAnular && v.estado !== 'anulada' && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => h.abrirAnularVenta(v)}
                              title="Anular venta/factura"
                            >
                              <FaBan />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Detalle Venta / Factura */}
      <Modal
        isOpen={Boolean(h.ventaDetalle)}
        onClose={() => h.setVentaDetalle(null)}
        title={`Detalle de Venta / Factura #${h.ventaDetalle?.id || ''}`}
      >
        {h.ventaDetalle && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
              <div>
                <span style={ESTILO_LABEL}>Estado</span>
                <div>{h.ventaDetalle.estado}</div>
              </div>
              <div>
                <span style={ESTILO_LABEL}>Método de pago</span>
                <div>{h.ventaDetalle.metodo_pago || 'efectivo'}</div>
              </div>
              <div>
                <span style={ESTILO_LABEL}>Total</span>
                <strong>${Number(h.ventaDetalle.total || 0).toFixed(2)}</strong>
              </div>
              <div>
                <span style={ESTILO_LABEL}>Cliente</span>
                <div>{h.ventaDetalle.cliente?.nombre || '—'}</div>
                {h.ventaDetalle.cliente?.documento && <small>{h.ventaDetalle.cliente.documento}</small>}
              </div>
            </div>

            {h.ventaDetalle.motivo_anulacion && (
              <div className="alert alert-danger">
                <strong>Motivo de anulación:</strong> {h.ventaDetalle.motivo_anulacion}
                <br/>
                <small>Por: {h.ventaDetalle.usuarioAnulador?.username || '—'} el {h.ventaDetalle.fecha_anulacion ? new Date(h.ventaDetalle.fecha_anulacion).toLocaleString() : '—'}</small>
              </div>
            )}

            <table className="dt-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cant.</th>
                  <th>Precio unit.</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {(h.ventaDetalle.detalles || []).map(d => (
                  <tr key={d.id}>
                    <td>{d.producto?.nombre_comercial || `Prod #${d.producto_id}`}</td>
                    <td>{d.cantidad}</td>
                    <td>${Number(d.precio_unitario || 0).toFixed(2)}</td>
                    <td>${Number(d.subtotal || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Modal Anular Venta / Factura */}
      <Modal
        isOpen={Boolean(h.ventaAnular)}
        onClose={() => h.setVentaAnular(null)}
        title={`Anular Venta / Factura #${h.ventaAnular?.id || ''}`}
      >
        <form onSubmit={h.confirmarAnularVenta} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, color: '#475569' }}>
            Esta acción marcará la venta/factura como <strong>anulada</strong> sin borrar el registro, devolverá las unidades al stock y registrará el movimiento en <strong>Kardex</strong>.
          </p>
          <div>
            <label style={ESTILO_LABEL}>Motivo de anulación *</label>
            <textarea
              style={ESTILO_INPUT}
              rows="3"
              value={h.motivoAnulacion}
              onChange={e => h.setMotivoAnulacion(e.target.value)}
              placeholder="Ej. Error al cobrar, devolución del cliente..."
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => h.setVentaAnular(null)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-danger" disabled={h.anulando}>
              {h.anulando ? 'Anulando...' : 'Confirmar Anulación'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal rápido para nuevo cliente */}
      <Modal
        isOpen={h.modalNuevoCliente}
        onClose={() => {
          if (!h.guardandoCliente) {
            h.setModalNuevoCliente(false);
            h.setNuevoNombre('');
            h.setNuevoDocumento('');
          }
        }}
        title="Registrar Nuevo Cliente"
      >
        <form onSubmit={h.guardarNuevoCliente} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={ESTILO_LABEL}>Nombre del cliente *</label>
            <input
              style={ESTILO_INPUT}
              value={h.nuevoNombre}
              onChange={e => h.setNuevoNombre(e.target.value)}
              placeholder="Ej. Juan Pérez"
              required
              disabled={h.guardandoCliente}
            />
          </div>
          <div>
            <label style={ESTILO_LABEL}>NIT / DUI / Documento</label>
            <input
              style={ESTILO_INPUT}
              value={h.nuevoDocumento}
              onChange={e => h.setNuevoDocumento(e.target.value)}
              placeholder="Opcional"
              disabled={h.guardandoCliente}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.85rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => h.setModalNuevoCliente(false)} disabled={h.guardandoCliente}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={h.guardandoCliente}>
              {h.guardandoCliente ? 'Guardando...' : 'Guardar Cliente'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default PuntoVenta;