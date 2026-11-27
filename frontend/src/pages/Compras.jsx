import { useState, useEffect, useMemo, useContext } from 'react';
import { FaPlus, FaBan, FaEye, FaTrash } from 'react-icons/fa';
import api from '@services/api';
import { AuthContext } from '@contexts/AuthContext';
import DataTable from '@components/DataTable';
import Modal from '@components/Modal';

const ITEM_VACIO = {
  producto_id: '',
  codigo_lote: '',
  fecha_vencimiento: '',
  cantidad: 1,
  precio_unitario: '',
};

const ESTILO_LABEL = {
  display: 'block',
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: '#475569',
  marginBottom: '0.3rem',
};

const ESTILO_INPUT = {
  width: '100%',
  padding: '0.5rem 0.68rem',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  backgroundColor: '#ffffff',
  color: '#0f172a',
  fontSize: '0.88rem',
  boxSizing: 'border-box',
};

export default function Compras() {
  const { hasPermiso } = useContext(AuthContext) || { hasPermiso: () => false };

  const [compras, setCompras] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [searchValue, setSearchValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  // Modal nueva compra
  const [modalNueva, setModalNueva] = useState(false);
  const [proveedorId, setProveedorId] = useState('');
  const [fechaOrden, setFechaOrden] = useState(new Date().toISOString().slice(0, 10));
  const [fechaEntrega, setFechaEntrega] = useState(new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState([{ ...ITEM_VACIO }]);
  const [guardando, setGuardando] = useState(false);

  // Modal detalle compra
  const [compraDetalle, setCompraDetalle] = useState(null);

  // Modal anulación compra
  const [compraAnular, setCompraAnular] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [anulando, setAnulando] = useState(false);

  const cargarDatos = async () => {
    setLoading(true);
    setError('');
    try {
      const [resCompras, resProv, resProd] = await Promise.all([
        api.get('/compras'),
        api.get('/proveedores'),
        api.get('/productos'),
      ]);
      setCompras(resCompras.data?.data || []);
      setProveedores((resProv.data?.data || []).filter(p => p.activo !== false));
      setProductos((resProd.data?.data || []).filter(p => p.activo !== false));
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudieron cargar las compras');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const comprasFiltradas = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    if (!q) return compras;
    return compras.filter(c => {
      const prov = (c.proveedor?.nombre || '').toLowerCase();
      const estado = (c.estado || '').toLowerCase();
      const usuario = (c.usuario?.username || '').toLowerCase();
      const idStr = String(c.id || '');
      return prov.includes(q) || estado.includes(q) || usuario.includes(q) || idStr.includes(q);
    });
  }, [compras, searchValue]);

  const totalCalculado = useMemo(() => {
    return items.reduce((acc, item) => {
      const cant = Number(item.cantidad) || 0;
      const precio = Number(item.precio_unitario) || 0;
      return acc + cant * precio;
    }, 0);
  }, [items]);

  const actualizarItem = (index, campo, valor) => {
    setItems(prev => prev.map((it, idx) => (idx === index ? { ...it, [campo]: valor } : it)));
  };

  const agregarFila = () => {
    setItems(prev => [...prev, { ...ITEM_VACIO }]);
  };

  const quitarFila = (index) => {
    if (items.length === 1) return;
    setItems(prev => prev.filter((_, idx) => idx !== index));
  };

  const abrirNuevaCompra = () => {
    setProveedorId(proveedores[0]?.id ? String(proveedores[0].id) : '');
    const hoy = new Date().toISOString().slice(0, 10);
    setFechaOrden(hoy);
    setFechaEntrega(hoy);
    setItems([{ ...ITEM_VACIO }]);
    setError('');
    setModalNueva(true);
  };

  const guardarCompra = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    setMensaje('');
    try {
      const payload = {
        proveedor_id: Number(proveedorId),
        fecha_orden: fechaOrden,
        fecha_entrega: fechaEntrega,
        items: items.map(it => ({
          producto_id: Number(it.producto_id),
          codigo_lote: it.codigo_lote,
          fecha_vencimiento: it.fecha_vencimiento,
          cantidad: Number(it.cantidad),
          precio_unitario: Number(it.precio_unitario),
        })),
      };
      await api.post('/compras', payload);
      setModalNueva(false);
      setMensaje('Compra registrada correctamente. Lotes, stock y Kardex actualizados.');
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.error || 'Error al registrar la compra');
    } finally {
      setGuardando(false);
    }
  };

  const confirmarAnulacion = async (e) => {
    e.preventDefault();
    if (!compraAnular) return;
    if (!motivoAnulacion.trim()) {
      setError('Debe escribir un motivo de anulación');
      return;
    }

    const ok = window.confirm(
      `¿Deseas anular la compra #${compraAnular.id}? El registro se conservará como ANULADA y se revertirá el stock.`
    );
    if (!ok) return;

    setAnulando(true);
    setError('');
    setMensaje('');
    try {
      await api.put(`/compras/${compraAnular.id}/anular`, { motivo: motivoAnulacion.trim() });
      setCompraAnular(null);
      setMotivoAnulacion('');
      setMensaje(`Compra #${compraAnular.id} anulada sin borrar el registro.`);
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo anular la compra');
    } finally {
      setAnulando(false);
    }
  };

  const columnas = [
    { key: 'id', label: '#', render: row => `#${row.id}` },
    { key: 'fecha_orden', label: 'Fecha' },
    {
      key: 'proveedor',
      label: 'Proveedor',
      render: row => row.proveedor?.nombre || `ID ${row.proveedor_id}`,
    },
    {
      key: 'usuario',
      label: 'Registró',
      render: row => row.usuario?.username || '—',
    },
    {
      key: 'total',
      label: 'Total',
      render: row => `$${Number(row.total || 0).toFixed(2)}`,
    },
    {
      key: 'estado',
      label: 'Estado',
      render: row => (
        <span className={`badge ${row.estado === 'anulada' ? 'badge-danger' : 'badge-success'}`}>
          {row.estado}
        </span>
      ),
    },
  ];

  const renderAcciones = (row) => (
    <>
      <button
        type="button"
        className="btn btn-sm btn-secondary"
        onClick={() => setCompraDetalle(row)}
        title="Ver detalle"
      >
        <FaEye />
      </button>
      {hasPermiso('compras.anular') && row.estado !== 'anulada' && (
        <button
          type="button"
          className="btn btn-sm btn-danger"
          onClick={() => {
            setCompraAnular(row);
            setMotivoAnulacion('');
          }}
          title="Anular compra"
        >
          <FaBan />
        </button>
      )}
    </>
  );

  return (
    <div className="page-container">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1>Compras y Lotes</h1>
        </div>
        {hasPermiso('compras.gestionar') && (
          <button type="button" className="btn btn-primary" onClick={abrirNuevaCompra}>
            <FaPlus /> Nueva Compra
          </button>
        )}
      </div>

      {mensaje && <div className="alert alert-success">{mensaje}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <DataTable
        title="Historial de Compras"
        description="Órdenes de compra registradas y trazabilidad de anulaciones"
        columns={columnas}
        data={comprasFiltradas}
        searchValue={searchValue}
        onSearchChange={setSearchValue}
        loading={loading}
        emptyMessage="No hay compras registradas"
        actionsRenderer={renderAcciones}
      />

      {/* Modal Registrar Compra */}
      <Modal
        isOpen={modalNueva}
        onClose={() => setModalNueva(false)}
        title="+ Registrar Compra"
      >
        <form onSubmit={guardarCompra} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div>
            <label style={ESTILO_LABEL}>Proveedor *</label>
            <select
              style={ESTILO_INPUT}
              value={proveedorId}
              onChange={e => setProveedorId(e.target.value)}
              required
            >
              <option value="">Seleccione un proveedor...</option>
              {proveedores.map(p => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={ESTILO_LABEL}>Fecha de orden *</label>
              <input
                type="date"
                style={ESTILO_INPUT}
                value={fechaOrden}
                onChange={e => setFechaOrden(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={ESTILO_LABEL}>Fecha de entrega</label>
              <input
                type="date"
                style={ESTILO_INPUT}
                value={fechaEntrega}
                onChange={e => setFechaEntrega(e.target.value)}
              />
            </div>
          </div>

          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '0.8rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
              <span style={ESTILO_LABEL}>Productos y Lotes</span>
              <button type="button" className="btn btn-sm btn-secondary" onClick={agregarFila}>
                <FaPlus /> Agregar producto
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {items.map((item, idx) => {
                const subtotalFila = (Number(item.cantidad) || 0) * (Number(item.precio_unitario) || 0);
                return (
                  <div
                    key={idx}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '0.75rem',
                      backgroundColor: '#f8fafc',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.82rem', color: '#0f172a' }}>Ítem #{idx + 1}</strong>
                      {items.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => quitarFila(idx)}
                          title="Quitar ítem"
                        >
                          <FaTrash /> Quitar
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: '0.65rem' }}>
                      <div>
                        <label style={ESTILO_LABEL}>Producto *</label>
                        <select
                          style={ESTILO_INPUT}
                          value={item.producto_id}
                          onChange={e => actualizarItem(idx, 'producto_id', e.target.value)}
                          required
                        >
                          <option value="">Seleccione producto...</option>
                          {productos.map(pr => (
                            <option key={pr.id} value={pr.id}>{pr.nombre_comercial}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={ESTILO_LABEL}>Código de lote *</label>
                        <input
                          type="text"
                          style={ESTILO_INPUT}
                          value={item.codigo_lote}
                          onChange={e => actualizarItem(idx, 'codigo_lote', e.target.value)}
                          placeholder="Ej. LOTE-2026-01"
                          required
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.75fr 0.9fr 1fr', gap: '0.6rem', alignItems: 'end' }}>
                      <div>
                        <label style={ESTILO_LABEL}>Vencimiento *</label>
                        <input
                          type="date"
                          style={ESTILO_INPUT}
                          value={item.fecha_vencimiento}
                          onChange={e => actualizarItem(idx, 'fecha_vencimiento', e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <label style={ESTILO_LABEL}>Cant. *</label>
                        <input
                          type="number"
                          min="1"
                          style={ESTILO_INPUT}
                          value={item.cantidad}
                          onChange={e => actualizarItem(idx, 'cantidad', e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <label style={ESTILO_LABEL}>Costo ($) *</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          style={ESTILO_INPUT}
                          value={item.precio_unitario}
                          onChange={e => actualizarItem(idx, 'precio_unitario', e.target.value)}
                          placeholder="0.00"
                          required
                        />
                      </div>
                      <div
                        style={{
                          padding: '0.5rem 0.65rem',
                          borderRadius: '8px',
                          backgroundColor: '#ecfdf5',
                          border: '1px solid #a7f3d0',
                          color: '#065f46',
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ${subtotalFila.toFixed(2)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
              borderTop: '1px solid #e2e8f0',
              paddingTop: '0.8rem',
            }}
          >
            <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>
              Total compra: ${totalCalculado.toFixed(2)}
            </div>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setModalNueva(false)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar Compra'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal Detalle Compra */}
      <Modal
        isOpen={Boolean(compraDetalle)}
        onClose={() => setCompraDetalle(null)}
        title={`Detalle de Compra #${compraDetalle?.id || ''}`}
      >
        {compraDetalle && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
              <div>
                <span style={ESTILO_LABEL}>Proveedor</span>
                <div>{compraDetalle.proveedor?.nombre || '—'}</div>
              </div>
              <div>
                <span style={ESTILO_LABEL}>Estado</span>
                <div>{compraDetalle.estado}</div>
              </div>
              <div>
                <span style={ESTILO_LABEL}>Total</span>
                <strong>${Number(compraDetalle.total || 0).toFixed(2)}</strong>
              </div>
            </div>

            {compraDetalle.motivo_anulacion && (
              <div className="alert alert-danger">
                <strong>Motivo de anulación:</strong> {compraDetalle.motivo_anulacion}
              </div>
            )}

            <table className="dt-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Lote</th>
                  <th>Vencimiento</th>
                  <th>Cant.</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {(compraDetalle.detalles || []).map(d => (
                  <tr key={d.id}>
                    <td>{d.producto?.nombre_comercial || `Prod #${d.producto_id}`}</td>
                    <td>{d.codigo_lote}</td>
                    <td>{d.fecha_vencimiento}</td>
                    <td>{d.cantidad}</td>
                    <td>${Number(d.subtotal || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Modal Anular Compra */}
      <Modal
        isOpen={Boolean(compraAnular)}
        onClose={() => setCompraAnular(null)}
        title={`Anular Compra #${compraAnular?.id || ''}`}
      >
        <form onSubmit={confirmarAnulacion} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, color: '#475569' }}>
            Esta acción marcará la compra como <strong>anulada</strong> sin eliminar el registro y revertirá el stock y lote asociados.
          </p>
          <div>
            <label style={ESTILO_LABEL}>Motivo de anulación *</label>
            <textarea
              style={ESTILO_INPUT}
              rows="3"
              value={motivoAnulacion}
              onChange={e => setMotivoAnulacion(e.target.value)}
              placeholder="Ej. Error de digitación, devolución al proveedor..."
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCompraAnular(null)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-danger" disabled={anulando}>
              {anulando ? 'Anulando...' : 'Confirmar Anulación'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}