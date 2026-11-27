import { useState, useEffect, useMemo, useContext } from 'react';
import { FaSlidersH } from 'react-icons/fa';
import api from '@services/api';
import { AuthContext } from '@contexts/AuthContext';
import DataTable from '@components/DataTable';
import Modal from '@components/Modal';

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

export default function Kardex() {
  const { hasPermiso } = useContext(AuthContext) || { hasPermiso: () => false };

  const [movimientos, setMovimientos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [filtroProducto, setFiltroProducto] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [searchValue, setSearchValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  // Modal ajuste manual
  const [modalAjuste, setModalAjuste] = useState(false);
  const [prodAjuste, setProdAjuste] = useState('');
  const [nuevoStock, setNuevoStock] = useState('');
  const [observacion, setObservacion] = useState('');
  const [guardandoAjuste, setGuardandoAjuste] = useState(false);

  const cargarKardex = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (filtroProducto) params.producto_id = filtroProducto;
      if (filtroTipo) params.tipo_movimiento = filtroTipo;

      const [resKardex, resProd] = await Promise.all([
        api.get('/kardex', { params }),
        api.get('/productos'),
      ]);
      setMovimientos(resKardex.data?.data || []);
      setProductos(resProd.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al cargar el Kardex');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarKardex();
  }, [filtroProducto, filtroTipo]);

  const movimientosFiltrados = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    if (!q) return movimientos;
    return movimientos.filter(m => {
      const prod = (m.producto?.nombre_comercial || '').toLowerCase();
      const lote = (m.lote?.codigo_lote || '').toLowerCase();
      const tipo = (m.tipo_movimiento || '').toLowerCase();
      const ref = (m.referencia || '').toLowerCase();
      const obs = (m.observacion || '').toLowerCase();
      const usr = (m.usuario?.username || '').toLowerCase();
      return (
        prod.includes(q) ||
        lote.includes(q) ||
        tipo.includes(q) ||
        ref.includes(q) ||
        obs.includes(q) ||
        usr.includes(q)
      );
    });
  }, [movimientos, searchValue]);

  const registrarAjuste = async (e) => {
    e.preventDefault();
    setGuardandoAjuste(true);
    setError('');
    setMensaje('');
    try {
      await api.post('/kardex/ajuste', {
        producto_id: Number(prodAjuste),
        nuevo_stock: Number(nuevoStock),
        observacion,
      });
      setModalAjuste(false);
      setProdAjuste('');
      setNuevoStock('');
      setObservacion('');
      setMensaje('Ajuste registrado en Kardex y stock actualizado.');
      await cargarKardex();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo registrar el ajuste');
    } finally {
      setGuardandoAjuste(false);
    }
  };

  const columnas = [
    {
      key: 'fecha_hora',
      label: 'Fecha / Hora',
      render: row => new Date(row.fecha_hora).toLocaleString(),
    },
    {
      key: 'producto',
      label: 'Producto',
      render: row => row.producto?.nombre_comercial || `Producto #${row.producto_id}`,
    },
    {
      key: 'lote',
      label: 'Lote',
      render: row => row.lote?.codigo_lote || '—',
    },
    {
      key: 'tipo_movimiento',
      label: 'Movimiento',
      render: row => <span className="badge badge-info">{row.tipo_movimiento}</span>,
    },
    { key: 'cantidad', label: 'Cant.' },
    { key: 'stock_anterior', label: 'Stock ant.' },
    { key: 'stock_nuevo', label: 'Stock nuevo' },
    {
      key: 'referencia',
      label: 'Referencia / Observación',
      render: row => `${row.referencia || ''} ${row.observacion ? `— ${row.observacion}` : ''}`.trim() || '—',
    },
    {
      key: 'usuario',
      label: 'Usuario',
      render: row => row.usuario?.username || '—',
    },
  ];

  return (
    <div className="page-container">
      <div
        className="page-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1>Kardex de Inventario</h1>
        </div>
        {hasPermiso('inventario.gestionar') && (
          <button type="button" className="btn btn-primary" onClick={() => setModalAjuste(true)}>
            <FaSlidersH /> Ajuste de Stock
          </button>
        )}
      </div>

      {mensaje && <div className="alert alert-success">{mensaje}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '0.9rem',
          marginBottom: '1rem',
          padding: '0.9rem 1rem',
          backgroundColor: '#ffffff',
          borderRadius: '10px',
          border: '1px solid #e2e8f0',
        }}
      >
        <div>
          <label style={ESTILO_LABEL}>Filtrar por producto</label>
          <select
            style={ESTILO_INPUT}
            value={filtroProducto}
            onChange={e => setFiltroProducto(e.target.value)}
          >
            <option value="">Todos los productos</option>
            {productos.map(p => (
              <option key={p.id} value={p.id}>{p.nombre_comercial}</option>
            ))}
          </select>
        </div>
        <div>
          <label style={ESTILO_LABEL}>Filtrar por tipo de movimiento</label>
          <select
            style={ESTILO_INPUT}
            value={filtroTipo}
            onChange={e => setFiltroTipo(e.target.value)}
          >
            <option value="">Todos</option>
            <option value="entrada_compra">entrada_compra</option>
            <option value="salida_venta">salida_venta</option>
            <option value="anulacion_compra">anulacion_compra</option>
            <option value="anulacion_venta">anulacion_venta</option>
            <option value="ajuste">ajuste</option>
          </select>
        </div>
      </div>

      <DataTable
        title="Movimientos de Kardex"
        description="Historial cronológico de entradas, salidas, anulaciones y ajustes"
        columns={columnas}
        data={movimientosFiltrados}
        searchValue={searchValue}
        onSearchChange={setSearchValue}
        loading={loading}
        emptyMessage="No hay registros"
      />

      <Modal
        isOpen={modalAjuste}
        onClose={() => setModalAjuste(false)}
        title="Registrar Ajuste de Stock"
      >
        <form onSubmit={registrarAjuste} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div>
            <label style={ESTILO_LABEL}>Producto *</label>
            <select
              style={ESTILO_INPUT}
              value={prodAjuste}
              onChange={e => {
                const val = e.target.value;
                setProdAjuste(val);
                const found = productos.find(p => String(p.id) === String(val));
                if (found) setNuevoStock(String(found.stock_actual ?? 0));
              }}
              required
            >
              <option value="">Seleccione un producto...</option>
              {productos.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nombre_comercial} (Stock actual: {p.stock_actual ?? 0})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={ESTILO_LABEL}>Nuevo stock físico *</label>
            <input
              type="number"
              min="0"
              style={ESTILO_INPUT}
              value={nuevoStock}
              onChange={e => setNuevoStock(e.target.value)}
              placeholder="0"
              required
            />
          </div>
          <div>
            <label style={ESTILO_LABEL}>Observación / motivo *</label>
            <input
              type="text"
              style={ESTILO_INPUT}
              value={observacion}
              onChange={e => setObservacion(e.target.value)}
              placeholder="Ej. Conteo físico mensual"
              required
            />
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.6rem',
              borderTop: '1px solid #e2e8f0',
              paddingTop: '0.85rem',
            }}
          >
            <button type="button" className="btn btn-secondary" onClick={() => setModalAjuste(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={guardandoAjuste}>
              {guardandoAjuste ? 'Guardando...' : 'Aplicar Ajuste'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}