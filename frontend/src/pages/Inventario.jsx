import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { productosService, proveedoresService } from '@services/index';
import { useAuth } from '@hooks/index';
import DataTable from '@components/DataTable';
import Modal from '@components/Modal';
import '@styles/Pages.css';

// ── Custom hook — patrón igual que Consultas Médicas ────────
function useInventarioPage() {
  const [productos,    setProductos]    = useState([]);
  const [proveedores,  setProveedores]  = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState('');
  const [modal,        setModal]        = useState({ open: false, modo: 'nuevo', prod: null });
  const [form,         setForm]         = useState({});
  const [error,        setError]        = useState('');
  const [saving,       setSaving]       = useState(false);

  const [loteModal,    setLoteModal]    = useState({ open: false, prod: null });
  const [loteForm,     setLoteForm]     = useState({ codigo_lote: '', fecha_vencimiento: '', cantidad: 1, precio_compra: 0 });
  const [loteError,    setLoteError]    = useState('');
  const [savingLote,   setSavingLote]   = useState(false);

  const barcodeInputRef = useRef(null);
  const nombreComercialInputRef = useRef(null);

  // Fetch inicial con Promise.allSettled — tolerancia a fallos parciales
  useEffect(() => {
    (async () => {
      const [p, pv] = await Promise.allSettled([
        productosService.getAll(),
        proveedoresService.getAll(),
      ]);
      if (p.status  === 'fulfilled') setProductos(p.value);
      if (pv.status === 'fulfilled') setProveedores(pv.value);
      setTimeout(() => {
        setLoading(false);
      }, 2000);
    })();
  }, []);

  useEffect(() => {
    if (!modal.open) return;
    const timer = setTimeout(() => {
      barcodeInputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [modal.open]);

  // Buscador client-side con useMemo — igual que Consultas Médicas
  const productosFiltrados = useMemo(() => {
    if (!search.trim()) return productos;
    const t = search.toLowerCase();
    return productos.filter(p =>
      p.nombre_comercial?.toLowerCase().includes(t) ||
      p.nombre_generico?.toLowerCase().includes(t)  ||
      p.codigo_barras?.includes(t) ||
      p.lotes?.some(l => l.codigo_lote?.toLowerCase().includes(t))
    );
  }, [productos, search]);

  const abrirNuevo = useCallback(() => {
    setForm({
      codigo_barras: '', nombre_comercial: '', nombre_generico: '', categoria: 'Analgésico',
      presentacion: '', precio_compra: 0, precio_venta: 0, stock_actual: 0, stock_minimo: 10,
      codigo_lote: '', fecha_vencimiento: '', proveedor_id: '',
    });
    setError('');
    setModal({ open: true, modo: 'nuevo', prod: null });
  }, []);

  const abrirEditar = useCallback((prod) => {
    setForm({ ...prod, fecha_vencimiento: prod.fecha_vencimiento?.slice(0, 10) || '' });
    setError('');
    setModal({ open: true, modo: 'editar', prod });
  }, []);

  const cerrar = useCallback(() => setModal(m => ({ ...m, open: false })), []);

  const abrirNuevoLote = useCallback((prod) => {
    setLoteForm({
      codigo_lote: '',
      fecha_vencimiento: '',
      cantidad: 1,
      precio_compra: prod.precio_compra || 0,
    });
    setLoteError('');
    setLoteModal({ open: true, prod });
  }, []);

  const cerrarLote = useCallback(() => setLoteModal({ open: false, prod: null }), []);

  const guardarLote = useCallback(async () => {
    if (!loteForm.codigo_lote.trim() || !loteForm.fecha_vencimiento || Number(loteForm.cantidad) <= 0) {
      setLoteError('Ingresa código de lote, fecha de vencimiento y cantidad mayor a 0');
      return;
    }
    setSavingLote(true);
    setLoteError('');
    try {
      const actualizado = await productosService.addLote(loteModal.prod.id, loteForm);
      setProductos(p => p.map(x => x.id === actualizado.id ? actualizado : x));
      cerrarLote();
    } catch (e) {
      setLoteError(e.message);
    } finally {
      setSavingLote(false);
    }
  }, [loteForm, loteModal.prod, cerrarLote]);

  const handleBarcodeKeyDown = useCallback((e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    setForm(f => ({ ...f, codigo_barras: String(f.codigo_barras || '').trim() }));
    nombreComercialInputRef.current?.focus();
  }, []);

  const guardar = useCallback(async () => {
    if (!form.nombre_comercial) { setError('El nombre comercial es requerido'); return; }
    setSaving(true);
    setError('');
    try {
      if (modal.modo === 'nuevo') {
        const nuevo = await productosService.create(form);
        setProductos(p => [...p, nuevo]);
      } else {
        const actualizado = await productosService.update(modal.prod.id, form);
        setProductos(p => p.map(x => x.id === actualizado.id ? actualizado : x));
      }
      cerrar();
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }, [form, modal, cerrar]);

  const eliminar = useCallback(async (prod) => {
    if (!window.confirm(`¿Eliminar "${prod.nombre_comercial}"?`)) return;
    try {
      await productosService.remove(prod.id);
      setProductos(p => p.filter(x => x.id !== prod.id));
    } catch (e) { alert(e.message); }
  }, []);

  return {
    productosFiltrados, proveedores, loading, search, setSearch,
    modal, form, setForm, error, saving, abrirNuevo, abrirEditar, cerrar, guardar, eliminar,
    loteModal, loteForm, setLoteForm, loteError, savingLote, abrirNuevoLote, cerrarLote, guardarLote,
    barcodeInputRef, nombreComercialInputRef, handleBarcodeKeyDown,
  };
}

// ── Página ───────────────────────────────────────────────────
const CATEGORIAS = ['Analgésico','Antibiótico','AINE','Antiácido','Antihistamínico','Antidiabético','Vitamina','Otro'];

export default function Inventario() {
  const hook = useInventarioPage();
  const { hasPermiso } = useAuth();
  const puedeGestionar = hasPermiso('inventario.gestionar');

  const columns = [
    { key: 'codigo_barras', label: 'Código' },
    { key: 'nombre_comercial', label: 'Producto', render: r => (
      <><strong>{r.nombre_comercial}</strong><br/><small style={{color:'var(--text-muted)'}}>{r.nombre_generico}</small></>
    )},
    { key: 'categoria', label: 'Categoría', render: r => <span className="badge badge-gray">{r.categoria}</span> },
    { key: 'stock_actual', label: 'Stock', align: 'center', render: r => (
      <span className={`badge ${r.stock_actual === 0 ? 'badge-red' : r.stock_actual <= r.stock_minimo ? 'badge-amber' : 'badge-green'}`}>{r.stock_actual}</span>
    )},
    { key: 'precio_venta', label: 'P.Venta', render: r => `$${parseFloat(r.precio_venta).toFixed(2)}` },
    { key: 'lotes', label: 'Lotes / Vencimiento', render: r => {
      const activos = (r.lotes || []).filter(l => Number(l.cantidad_actual) > 0);
      if (!activos.length) return r.fecha_vencimiento || '—';
      return (
        <div>
          {activos.slice(0, 2).map(l => (
            <div key={l.id} style={{ fontSize: 12 }}>
              <strong>{l.codigo_lote}</strong> ({l.cantidad_actual} uds) — {l.fecha_vencimiento}
            </div>
          ))}
          {activos.length > 2 && <small style={{ color: 'var(--text-muted)' }}>+{activos.length - 2} lote(s) más</small>}
        </div>
      );
    }},
  ];

  return (
    <div className="page-container">
      <div className="page-header">
        <div><h1>Inventario</h1></div>
        {puedeGestionar && (
          <button className="btn btn-primary" onClick={hook.abrirNuevo}>➕ Nuevo producto</button>
        )}
      </div>

      <DataTable
        title="📦 Productos registrados"
        columns={columns}
        data={hook.productosFiltrados}
        loading={hook.loading}
        searchValue={hook.search}
        onSearchChange={hook.setSearch}
        actionsRenderer={puedeGestionar ? (row => (
          <>
            <button type="button" className="btn btn-sm" onClick={() => hook.abrirNuevoLote(row)}>+ Lote</button>
            <button className="btn btn-edit btn-sm" onClick={() => hook.abrirEditar(row)}>✏️ Editar</button>
            <button className="btn btn-delete btn-sm" onClick={() => hook.eliminar(row)}>🗑️</button>
          </>
        )) : undefined}
      />

      <Modal isOpen={hook.modal.open} onClose={hook.cerrar}
        title={hook.modal.modo === 'nuevo' ? '➕ Nuevo Producto' : `✏️ Editar: ${hook.modal.prod?.nombre_comercial}`}
        footer={<>
          <button className="btn" onClick={hook.cerrar}>Cancelar</button>
          <button className="btn btn-primary" onClick={hook.guardar} disabled={hook.saving}>{hook.saving ? 'Guardando...' : 'Guardar'}</button>
        </>}
      >
        {hook.error && <div className="alert alert-error">{hook.error}</div>}
        <div className="form-row">
          <div className="form-group"><label>Código de barras</label><input ref={hook.barcodeInputRef} className="form-input" value={hook.form.codigo_barras||''} onChange={e => hook.setForm(f=>({...f,codigo_barras:e.target.value}))} onKeyDown={hook.handleBarcodeKeyDown}/></div>
          <div className="form-group"><label>Categoría</label><select className="form-input" value={hook.form.categoria||''} onChange={e => hook.setForm(f=>({...f,categoria:e.target.value}))}>{CATEGORIAS.map(c=><option key={c}>{c}</option>)}</select></div>
        </div>
        <div className="form-group"><label>Nombre comercial *</label><input ref={hook.nombreComercialInputRef} className="form-input" value={hook.form.nombre_comercial||''} onChange={e => hook.setForm(f=>({...f,nombre_comercial:e.target.value}))}/></div>
        <div className="form-group"><label>Nombre genérico</label><input className="form-input" value={hook.form.nombre_generico||''} onChange={e => hook.setForm(f=>({...f,nombre_generico:e.target.value}))}/></div>
        <div className="form-group"><label>Presentación</label><input className="form-input" value={hook.form.presentacion||''} onChange={e => hook.setForm(f=>({...f,presentacion:e.target.value}))}/></div>
        <div className="form-row">
          <div className="form-group"><label>Precio compra ($)</label><input className="form-input" type="number" step="0.01" value={hook.form.precio_compra||0} onChange={e => hook.setForm(f=>({...f,precio_compra:e.target.value}))}/></div>
          <div className="form-group"><label>Precio venta ($)</label><input className="form-input" type="number" step="0.01" value={hook.form.precio_venta||0} onChange={e => hook.setForm(f=>({...f,precio_venta:e.target.value}))}/></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label>Stock inicial / actual</label><input className="form-input" type="number" value={hook.form.stock_actual||0} onChange={e => hook.setForm(f=>({...f,stock_actual:e.target.value}))}/></div>
          <div className="form-group"><label>Stock mínimo</label><input className="form-input" type="number" value={hook.form.stock_minimo||10} onChange={e => hook.setForm(f=>({...f,stock_minimo:e.target.value}))}/></div>
        </div>
        {hook.modal.modo === 'nuevo' && (
          <div className="form-row">
            <div className="form-group"><label>Código de lote inicial</label><input className="form-input" placeholder="Ej. LOTE-2026-01" value={hook.form.codigo_lote||''} onChange={e => hook.setForm(f=>({...f,codigo_lote:e.target.value}))}/></div>
            <div className="form-group"><label>Fecha vencimiento lote</label><input className="form-input" type="date" value={hook.form.fecha_vencimiento||''} onChange={e => hook.setForm(f=>({...f,fecha_vencimiento:e.target.value}))}/></div>
          </div>
        )}
        <div className="form-group"><label>Proveedor</label><select className="form-input" value={hook.form.proveedor_id||''} onChange={e => hook.setForm(f=>({...f,proveedor_id:e.target.value}))}><option value="">Seleccionar...</option>{hook.proveedores.map(p=><option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
      </Modal>

      <Modal
        isOpen={hook.loteModal.open}
        onClose={hook.cerrarLote}
        title={`Nuevo Lote — ${hook.loteModal.prod?.nombre_comercial || ''}`}
        footer={
          <>
            <button type="button" className="btn" onClick={hook.cerrarLote}>Cancelar</button>
            <button type="button" className="btn btn-primary" onClick={hook.guardarLote} disabled={hook.savingLote}>
              {hook.savingLote ? 'Guardando...' : 'Agregar lote'}
            </button>
          </>
        }
      >
        {hook.loteError && <div className="alert alert-error">{hook.loteError}</div>}
        <div className="form-row">
          <div className="form-group">
            <label>Código de lote *</label>
            <input className="form-input" placeholder="Ej. LT-8892" value={hook.loteForm.codigo_lote} onChange={e => hook.setLoteForm(f => ({ ...f, codigo_lote: e.target.value }))} />
          </div>
          <div className="form-group">
            <label>Fecha de vencimiento *</label>
            <input className="form-input" type="date" value={hook.loteForm.fecha_vencimiento} onChange={e => hook.setLoteForm(f => ({ ...f, fecha_vencimiento: e.target.value }))} />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Cantidad *</label>
            <input className="form-input" type="number" min="1" value={hook.loteForm.cantidad} onChange={e => hook.setLoteForm(f => ({ ...f, cantidad: e.target.value }))} />
          </div>
          <div className="form-group">
            <label>Precio compra ($)</label>
            <input className="form-input" type="number" step="0.01" value={hook.loteForm.precio_compra} onChange={e => hook.setLoteForm(f => ({ ...f, precio_compra: e.target.value }))} />
          </div>
        </div>
      </Modal>
    </div>
  );
}