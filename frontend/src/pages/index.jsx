import { useState, useEffect, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { productosService, proveedoresService, reportesService, usuariosService, auditoriaService } from '@services/index';
import { useAuth } from '@hooks/index';
import DataTable from '@components/DataTable';
import Modal from '@components/Modal';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import '@styles/Pages.css';

// ── VENCIMIENTOS ─────────────────────────────────────────────
export function Vencimientos() {
  const [productos, setProductos]       = useState([]);
  const [search, setSearch]             = useState('');
  const [loading, setLoading]           = useState(true);
  const [retirandoKey, setRetirandoKey] = useState(null);

  useEffect(() => {
    productosService.getAll()
      .then(d => { setProductos(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const diasParaVencer = (f) => Math.ceil((new Date(`${String(f).slice(0, 10)}T00:00:00`) - new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00`)) / (1000 * 60 * 60 * 24));

  const retirarLoteVencido = async (item) => {
    const key = `${item.producto_id}-${item.lote_id}`;
    if (!window.confirm(`¿Retirar el lote "${item.codigo_lote}" de "${item.nombre_comercial}" (vencido el ${item.fecha_vencimiento}, ${item.cantidad_actual} uds)? Los demás lotes no se tocarán.`)) return;
    setRetirandoKey(key);
    try {
      const actualizado = await productosService.retirarLote(item.producto_id, item.lote_id);
      setProductos(prev => prev.map(p => p.id === actualizado.id ? actualizado : p));
    } catch (e) {
      alert(e.message || 'No se pudo retirar el lote vencido');
    } finally {
      setRetirandoKey(null);
    }
  };

  const datos = useMemo(() => {
    const filas = [];
    productos.forEach(p => {
      const lotesConStock = (p.lotes || []).filter(l => l.fecha_vencimiento && Number(l.cantidad_actual) > 0 && l.estado !== 'vencido');
      lotesConStock.forEach(l => {
        filas.push({
          rowKey: `${p.id}-${l.id}`,
          producto_id: p.id,
          lote_id: l.id,
          codigo_lote: l.codigo_lote,
          nombre_comercial: p.nombre_comercial,
          presentacion: p.presentacion,
          fecha_vencimiento: l.fecha_vencimiento,
          cantidad_actual: Number(l.cantidad_actual),
          dias: diasParaVencer(l.fecha_vencimiento),
        });
      });
    });

    return filas
      .sort((a, b) => a.dias - b.dias)
      .filter(item => {
        const t = search.toLowerCase();
        return !t
          || item.nombre_comercial?.toLowerCase().includes(t)
          || item.codigo_lote?.toLowerCase().includes(t);
      });
  }, [productos, search]);

  const criticos = datos.filter(p => p.dias >= 0 && p.dias <= 30).length;
  const atencion = datos.filter(p => p.dias > 30 && p.dias <= 60).length;
  const vencidos = datos.filter(p => p.dias < 0).length;

  const columns = [
    {
      key: 'nombre_comercial',
      label: 'Producto / Lote',
      render: r => (
        <>
          <strong>{r.nombre_comercial}</strong>
          <br />
          <small style={{ color: 'var(--text-muted)' }}>
            Lote: <strong>{r.codigo_lote}</strong>{r.presentacion ? ` · ${r.presentacion}` : ''}
          </small>
        </>
      ),
    },
    { key: 'fecha_vencimiento', label: 'Vence' },
    {
      key: 'dias',
      label: 'Días restantes',
      align: 'center',
      render: r => {
        const cls = r.dias < 0 ? 'badge-gray' : r.dias <= 30 ? 'badge-red' : r.dias <= 60 ? 'badge-amber' : 'badge-green';
        const label = r.dias < 0 ? 'Vencido' : r.dias === 0 ? 'Hoy' : `${r.dias} días`;
        return <span className={`badge ${cls}`}>{label}</span>;
      },
    },
    { key: 'cantidad_actual', label: 'Stock lote', align: 'center' },
    {
      key: 'accion',
      label: 'Acción',
      render: r => {
        if (r.dias < 0) {
          const ocupada = retirandoKey === r.rowKey;
          return (
            <button
              type="button"
              className="badge badge-red"
              style={{ border: 'none', cursor: ocupada ? 'not-allowed' : 'pointer' }}
              disabled={ocupada}
              onClick={() => retirarLoteVencido(r)}
            >
              {ocupada ? 'Retirando...' : 'Retirar'}
            </button>
          );
        }
        return (
          <span className={`badge ${r.dias <= 60 ? 'badge-amber' : 'badge-green'}`}>
            {r.dias <= 60 ? ' Atención' : ' OK'}
          </span>
        );
      },
    },
  ];

  return (
    <div className="page-container">
      <div className="page-header"><div><h1>Alertas de Vencimiento</h1></div></div>
      {vencidos > 0 && <div className="alert alert-error"> {vencidos} lote(s) VENCIDO(S) — retirar inmediatamente.</div>}
      {criticos > 0 && <div className="alert alert-warning"> {criticos} lote(s) vencen en menos de 30 días.</div>}
      <div className="stats-row">
        <div className="stat-chip"><strong style={{ color: 'var(--red)' }}>{vencidos}</strong><span>vencidos</span></div>
        <div className="stat-chip"><strong style={{ color: 'var(--red)' }}>{criticos}</strong><span>críticos (&lt;30d)</span></div>
        <div className="stat-chip"><strong style={{ color: 'var(--amber)' }}>{atencion}</strong><span>atención (&lt;60d)</span></div>
      </div>
      <DataTable
        title=" Control de vencimientos"
        columns={columns}
        data={datos}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        emptyMessage="Sin lotes con fecha de vencimiento"
      />
    </div>
  );
}

// ── PROVEEDORES ───────────────────────────────────────────────
export function Proveedores() {
  const [proveedores, setProveedores] = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [modal,       setModal]       = useState({ open:false, modo:'nuevo', item:null });
  const [form,        setForm]        = useState({});
  const [saving,      setSaving]      = useState(false);

  useEffect(() => {
    proveedoresService.getAll().then(d => { setProveedores(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const filtrados = useMemo(() => {
    const t = search.toLowerCase();
    return !t ? proveedores : proveedores.filter(p => p.nombre?.toLowerCase().includes(t) || p.contacto?.toLowerCase().includes(t));
  }, [proveedores, search]);

  const abrirNuevo  = () => { setForm({ nombre:'', contacto:'', telefono:'', email:'', direccion:'', activo:true }); setModal({ open:true, modo:'nuevo', item:null }); };
  const abrirEditar = (p) => { setForm({...p}); setModal({ open:true, modo:'editar', item:p }); };
  const cerrar      = () => setModal(m => ({ ...m, open:false }));

  const guardar = async () => {
    if (!form.nombre) { alert('El nombre es requerido'); return; }
    setSaving(true);
    try {
      if (modal.modo === 'nuevo') {
        const n = await proveedoresService.create(form);
        setProveedores(p => [...p, n]);
      } else {
        const u = await proveedoresService.update(modal.item.id, form);
        setProveedores(p => p.map(x => x.id === u.id ? u : x));
      }
      cerrar();
    } catch (e) { alert(e.message); }
    finally { setSaving(false); }
  };

  const eliminar = async (p) => {
    if (!window.confirm(`¿Eliminar "${p.nombre}"?`)) return;
    try { await proveedoresService.remove(p.id); setProveedores(ps => ps.filter(x => x.id !== p.id)); }
    catch (e) { alert(e.message); }
  };

  const columns = [
    { key:'nombre',    label:'Nombre',    render: r => <strong>{r.nombre}</strong> },
    { key:'contacto',  label:'Contacto' },
    { key:'telefono',  label:'Teléfono' },
    { key:'email',     label:'Email' },
    { key:'activo',    label:'Estado', render: r => <span className={`badge ${r.activo?'badge-green':'badge-gray'}`}>{r.activo?'Activo':'Inactivo'}</span> },
  ];

  return (
    <div className="page-container">
      <div className="page-header"><div><h1>Proveedores</h1></div><button className="btn btn-primary" onClick={abrirNuevo}> Nuevo proveedor</button></div>
      <DataTable title=" Proveedores" columns={columns} data={filtrados} loading={loading} searchValue={search} onSearchChange={setSearch}
        actionsRenderer={row => (<><button className="btn btn-edit btn-sm" onClick={() => abrirEditar(row)}> Editar</button><button className="btn btn-delete btn-sm" onClick={() => eliminar(row)}>Eliminar</button></>)}/>
      <Modal isOpen={modal.open} onClose={cerrar} title={modal.modo==='nuevo'?' Nuevo Proveedor':` ${modal.item?.nombre}`}
        footer={<><button className="btn" onClick={cerrar}>Cancelar</button><button className="btn btn-primary" onClick={guardar} disabled={saving}>{saving?'Guardando...':'Guardar'}</button></>}>
        <div className="form-group"><label>Nombre *</label><input className="form-input" value={form.nombre||''} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))}/></div>
        <div className="form-group"><label>Contacto</label><input className="form-input" value={form.contacto||''} onChange={e=>setForm(f=>({...f,contacto:e.target.value}))}/></div>
        <div className="form-row">
          <div className="form-group"><label>Teléfono</label><input className="form-input" value={form.telefono||''} onChange={e=>setForm(f=>({...f,telefono:e.target.value}))}/></div>
          <div className="form-group"><label>Email</label><input className="form-input" value={form.email||''} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/></div>
        </div>
        <div className="form-group"><label>Dirección</label><input className="form-input" value={form.direccion||''} onChange={e=>setForm(f=>({...f,direccion:e.target.value}))}/></div>
      </Modal>
    </div>
  );
}

// ── REPORTES ──────────────────────────────────────────────────
export function Reportes() {
  const [data,    setData]    = useState(null);
  const [topProds,setTopProds]= useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [r, t] = await Promise.allSettled([reportesService.getVentas(), reportesService.getProductosMasVendidos()]);
      if (r.status==='fulfilled') setData(r.value);
      if (t.status==='fulfilled') setTopProds(t.value);
      setLoading(false);
    })();
  }, []);

  const ventasPorDia = useMemo(() => {
    if (!data?.data) return [];
    const acc = {};
    data.data.forEach(v => {
      const d = v.fecha_hora?.slice(0,10) || '?';
      acc[d] = (acc[d] || 0) + parseFloat(v.total);
    });
    return Object.entries(acc).sort().map(([d, t]) => ({ dia: d.slice(5), total: parseFloat(t.toFixed(2)) }));
  }, [data]);

  const exportarPdfDia = () => {
    const hoyLocal = new Date().toLocaleDateString('sv-SE');
    const ventasHoy = (data?.data || []).filter(v => {
      if (!v.fecha_hora) return false;
      return new Date(v.fecha_hora).toLocaleDateString('sv-SE') === hoyLocal;
    });

    const doc = new jsPDF();
    const totalHoy = ventasHoy.reduce((sum, v) => sum + parseFloat(v.total || 0), 0);

    doc.setFontSize(16);
    doc.text('Reporte de Ventas del Día', 14, 20);

    doc.setFontSize(11);
    doc.text(`Fecha: ${hoyLocal}   |   Total del día: $${totalHoy.toFixed(2)}   |   Ventas: ${ventasHoy.length}`, 14, 28);

    let y = 40;
    doc.setFontSize(9.5);
    doc.setFont(undefined, 'bold');
    doc.text('Fecha', 14, y);
    doc.text('Cajero', 56, y);
    doc.text('Cliente', 92, y);
    doc.text('Método', 132, y);
    doc.text('Total', 158, y);
    doc.text('Estado', 180, y);

    doc.setFont(undefined, 'normal');
    y += 8;

    if (!ventasHoy.length) {
      doc.text(`No hay ventas registradas en la fecha ${hoyLocal}.`, 14, y);
    } else {
      ventasHoy.forEach(v => {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        const fechaTexto = v.fecha_hora
          ? new Date(v.fecha_hora).toLocaleString('es-SV', { dateStyle: 'short', timeStyle: 'short' })
          : '—';
        const cajeroTexto = String(v.usuario?.nombre || v.usuario?.username || '—');
        const clienteTexto = String(v.cliente?.nombre || '—');
        const metodoTexto = String(v.metodo_pago || 'efectivo');
        const totalTexto = `$${parseFloat(v.total || 0).toFixed(2)}`;
        const estadoTexto = String(v.estado || 'completada');

        doc.text(fechaTexto, 14, y);
        doc.text(cajeroTexto.slice(0, 16), 56, y);
        doc.text(clienteTexto.slice(0, 18), 92, y);
        doc.text(metodoTexto, 132, y);
        doc.text(totalTexto, 158, y);
        doc.text(estadoTexto, 180, y);
        y += 7;
      });
    }

    doc.save(`reporte-ventas-${hoyLocal}.pdf`);
  };

  const columns = [
    { key:'fecha_hora', label:'Fecha',   render: r => r.fecha_hora ? new Date(r.fecha_hora).toLocaleString('es-SV', { dateStyle: 'short', timeStyle: 'short' }) : '—' },
    { key:'usuario',    label:'Cajero',  render: r => r.usuario?.nombre || r.usuario?.username || '—' },
    { key:'cliente',    label:'Cliente', render: r => r.cliente?.nombre || '—' },
    { key:'metodo_pago',label:'Método',  render: r => <span className={`badge ${r.metodo_pago==='tarjeta'?'badge-blue':'badge-green'}`}>{r.metodo_pago}</span> },
    { key:'total',      label:'Total',   render: r => <strong>${parseFloat(r.total).toFixed(2)}</strong> },
    { key:'estado',     label:'Estado',  render: r => <span className={`badge ${r.estado==='completada'?'badge-green':'badge-red'}`}>{r.estado}</span> },
  ];

  return (
    <div className="page-container">
      <div className="page-header"><div><h1>Reportes</h1></div><button type="button" className="btn btn-primary" onClick={exportarPdfDia}>Exportar PDF del día</button></div>
      {data?.resumen && (
        <div className="metric-grid">
          <div className="metric-card"><div><div className="metric-value">${data.resumen.totalGeneral?.toFixed(2)}</div><div className="metric-label">Total ventas</div></div></div>
          <div className="metric-card"><div><div className="metric-value">${data.resumen.efectivo?.toFixed(2)}</div><div className="metric-label">En efectivo</div></div></div>
        </div>
      )}
      <div className="grid2" style={{ marginBottom:16 }}>
        <div className="card" style={{ padding:20 }}>
          <strong style={{ fontSize:13, color:'var(--text-secondary)' }}> VENTAS POR DÍA ($)</strong>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={ventasPorDia} margin={{ top:10, right:10, bottom:0, left:0 }}>
              <XAxis dataKey="dia" tick={{ fontSize:11 }}/>
              <YAxis tick={{ fontSize:11 }}/>
              <Tooltip formatter={v => `$${v}`}/>
              <Bar dataKey="total" fill="var(--primary-light)" radius={[4,4,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card" style={{ padding:20 }}>
          <strong style={{ fontSize:13, color:'var(--text-secondary)', display:'block', marginBottom:12 }}> MÁS VENDIDOS</strong>
          {topProds.slice(0,5).map((p, i) => (
            <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 0', borderBottom:'1px solid var(--border)' }}>
              <span style={{ width:24, height:24, background:'var(--primary)', color:'#fff', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, flexShrink:0 }}>{i+1}</span>
              <span style={{ flex:1, fontSize:13 }}>{p.producto?.nombre_comercial || '—'}</span>
              <span style={{ fontFamily:'monospace', fontWeight:700, color:'var(--primary)' }}>{p.total_vendido} uds</span>
            </div>
          ))}
        </div>
      </div>
      <DataTable title=" Historial de ventas" columns={columns} data={data?.data || []} loading={loading}/>
    </div>
  );
}

// ── USUARIOS ──────────────────────────────────────────────────
export function Usuarios() {
  const { getPermisosUsuario, setPermisosUsuario, resetPermisosUsuario, catalogoPermisos } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [modal,    setModal]    = useState({ open:false, modo:'nuevo', item:null });
  const [form,     setForm]     = useState({});
  const [saving,   setSaving]   = useState(false);
  const [permModal, setPermModal] = useState({ open:false, usuario:null, seleccionados:[] });

  useEffect(() => {
    usuariosService.getAll().then(d => { setUsuarios(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const abrirNuevo  = () => { setForm({ nombre:'', apellido:'', username:'', password:'', rol:'cajero', activo:true }); setModal({ open:true, modo:'nuevo', item:null }); };
  const abrirEditar = (u) => { setForm({ ...u, password:'' }); setModal({ open:true, modo:'editar', item:u }); };
  const cerrar      = () => setModal(m => ({ ...m, open:false }));

  const abrirPermisos = (u) => {
    const actuales = getPermisosUsuario(u);
    setPermModal({ open:true, usuario:u, seleccionados:[...actuales] });
  };
  const cerrarPermisos = () => setPermModal({ open:false, usuario:null, seleccionados:[] });

  const togglePermiso = (clavePermiso) => {
    setPermModal(prev => {
      const existe = prev.seleccionados.includes(clavePermiso);
      return {
        ...prev,
        seleccionados: existe
          ? prev.seleccionados.filter(x => x !== clavePermiso)
          : [...prev.seleccionados, clavePermiso],
      };
    });
  };

  const guardarPermisos = () => {
    if (!permModal.usuario) return;
    setPermisosUsuario(permModal.usuario, permModal.seleccionados);
    cerrarPermisos();
  };

  const restaurarPermisos = () => {
    if (!permModal.usuario) return;
    resetPermisosUsuario(permModal.usuario);
    cerrarPermisos();
  };

  const guardar = async () => {
    if (!form.nombre || !form.username) { alert('Nombre y usuario son requeridos'); return; }
    if (modal.modo === 'nuevo' && !form.password) { alert('La contraseña es requerida'); return; }
    setSaving(true);
    try {
      if (modal.modo === 'nuevo') {
        const n = await usuariosService.create(form);
        setUsuarios(u => [...u, n]);
      } else {
        await usuariosService.update(modal.item.id, form);
        setUsuarios(u => u.map(x => x.id === modal.item.id ? { ...x, ...form, password: undefined } : x));
      }
      cerrar();
    } catch (e) { alert(e.message); }
    finally { setSaving(false); }
  };

  const eliminar = async (u) => {
    if (!window.confirm(`¿Dar de baja a "${u.username}"?`)) return;
    try { await usuariosService.remove(u.id); setUsuarios(us => us.filter(x => x.id !== u.id)); }
    catch (e) { alert(e.message); }
  };

  const columns = [
    { key:'nombre',   label:'Usuario', render: r => (
      <div style={{ display:'flex', alignItems:'center', gap:10 }}>
        <div style={{ width:32, height:32, background:'var(--primary)', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontWeight:700 }}>{r.nombre?.[0]}</div>
        <div><strong>{r.nombre} {r.apellido}</strong><br/><small style={{ color:'var(--text-muted)' }}>{r.username}</small></div>
      </div>
    )},
    { key:'rol',    label:'Rol',    render: r => <span className={`badge ${r.rol==='administrador'?'badge-blue':'badge-green'}`}>{r.rol}</span> },
    { key:'activo', label:'Estado', render: r => <span className={`badge ${r.activo?'badge-green':'badge-gray'}`}>{r.activo?'Activo':'Inactivo'}</span> },
  ];

  return (
    <div className="page-container">
      <div className="page-header"><div><h1>Usuarios</h1></div><button className="btn btn-primary" onClick={abrirNuevo}> Nuevo usuario</button></div>
      <DataTable title=" Usuarios del sistema"  columns={columns} data={usuarios} loading={loading}
        actionsRenderer={row => (
          <div
            style={{
              display: 'inline-grid',
              gridTemplateColumns: '76px 68px 76px',
              gap: 6,
              alignItems: 'center',
              justifyContent: 'end',
            }}
          >
            <button
              type="button"
              className="btn btn-sm"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => abrirPermisos(row)}
            >
              Permisos
            </button>
            <button
              type="button"
              className="btn btn-edit btn-sm"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => abrirEditar(row)}
            >
              Editar
            </button>
            {row.username !== 'admin' ? (
              <button
                type="button"
                className="btn btn-delete btn-sm"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => eliminar(row)}
              >
                Eliminar
              </button>
            ) : (
              <span aria-hidden="true" />
            )}
          </div>
        )}
      />
      <Modal isOpen={modal.open} onClose={cerrar} title={modal.modo==='nuevo'?' Nuevo Usuario':` ${modal.item?.username}`}
        footer={<><button className="btn" onClick={cerrar}>Cancelar</button><button className="btn btn-primary" onClick={guardar} disabled={saving}>{saving?'Guardando...':'Crear usuario'}</button></>}>
        <div className="form-row">
          <div className="form-group"><label>Nombre</label><input className="form-input" value={form.nombre||''} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))}/></div>
          <div className="form-group"><label>Apellido</label><input className="form-input" value={form.apellido||''} onChange={e=>setForm(f=>({...f,apellido:e.target.value}))}/></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label>Username</label><input className="form-input" value={form.username||''} onChange={e=>setForm(f=>({...f,username:e.target.value}))}/></div>
          <div className="form-group"><label>Contraseña {modal.modo==='editar'&&'(vacío = no cambiar)'}</label><input className="form-input" type="password" value={form.password||''} onChange={e=>setForm(f=>({...f,password:e.target.value}))}/></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label>Rol</label><select className="form-input" value={form.rol||'cajero'} onChange={e=>setForm(f=>({...f,rol:e.target.value}))}><option value="cajero">Cajero</option><option value="administrador">Administrador</option></select></div>
          <div className="form-group"><label>Estado</label><select className="form-input" value={form.activo?'1':'0'} onChange={e=>setForm(f=>({...f,activo:e.target.value==='1'}))}><option value="1">Activo</option><option value="0">Inactivo</option></select></div>
        </div>
      </Modal>

      <Modal
        isOpen={permModal.open}
        onClose={cerrarPermisos}
        title={`Permisos — ${permModal.usuario?.nombre || ''} (${permModal.usuario?.rol || ''})`}
        footer={
          <>
            <button type="button" className="btn" onClick={restaurarPermisos}>Restaurar rol</button>
            <button type="button" className="btn" onClick={cerrarPermisos}>Cancelar</button>
            <button type="button" className="btn btn-primary" onClick={guardarPermisos}>Guardar permisos</button>
          </>
        }
      >
        <p style={{ marginTop:0, marginBottom:12, fontSize:13, color:'var(--text-secondary)' }}>
          Marca o desmarca los permisos disponibles para este usuario. El rol administrador conserva acceso total.
        </p>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(220px, 1fr))', gap:10 }}>
          {(catalogoPermisos || []).map(perm => {
            const esAdmin = permModal.usuario?.rol === 'administrador';
            const checked = esAdmin ? true : permModal.seleccionados.includes(perm.key);
            return (
              <label
                key={perm.key}
                style={{
                  display:'flex',
                  alignItems:'center',
                  gap:8,
                  padding:'8px 10px',
                  border:'1px solid var(--border)',
                  borderRadius:6,
                  fontSize:13,
                  cursor: esAdmin ? 'default' : 'pointer',
                  background: checked ? '#f0fdf4' : '#fff',
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={esAdmin}
                  onChange={() => togglePermiso(perm.key)}
                />
                <span>{perm.label}</span>
              </label>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}

// ── AUDITORÍA ─────────────────────────────────────────────────
export function Auditoria() {
  const [logs,    setLogs]    = useState([]);
  const [search,  setSearch]  = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    auditoriaService.getAll().then(d => { setLogs(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const filtrados = useMemo(() => {
    const t = search.toLowerCase();
    return !t ? logs : logs.filter(l => l.accion?.toLowerCase().includes(t) || l.detalle?.toLowerCase().includes(t) || l.username?.toLowerCase().includes(t));
  }, [logs, search]);

  const columns = [
    { key:'fecha_hora', label:'Fecha y hora', render: r => <span style={{ fontFamily:'monospace', fontSize:12 }}>{r.fecha_hora?.slice(0,19).replace('T',' ')}</span> },
    { key:'username',   label:'Usuario',  render: r => <span className="badge badge-blue">{r.username}</span> },
    { key:'accion',     label:'Acción',   render: r => <strong>{r.accion}</strong> },
    { key:'detalle',    label:'Detalle',  render: r => <span style={{ color:'var(--text-secondary)', fontSize:12 }}>{r.detalle}</span> },
  ];

  return (
    <div className="page-container">
      <div className="page-header"><div><h1>Auditoría</h1></div></div>
      <DataTable title=" Registro de auditoría" description="Eliminaciones, precios, ventas, login/logout" columns={columns} data={filtrados} loading={loading} searchValue={search} onSearchChange={setSearch} emptyMessage="Sin registros de auditoría"/>
    </div>
  );
}