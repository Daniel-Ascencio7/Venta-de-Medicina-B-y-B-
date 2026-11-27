import PropTypes from 'prop-types';
import { FaSearch } from 'react-icons/fa';
import Loading from './Loading'; // Importamos el componente de carga con difuminación
import '../styles/DataTable.css';

/**
 * DataTable reutilizable — mismo patrón que Consultas Médicas
 * Props: columns[], data[], searchValue, onSearchChange, toolbarActions, loading, actionsRenderer
 * Buscador client-side: el hook de la página pasa el valor y actualiza con useState
 */
export default function DataTable({
  title, description, columns, data,
  searchValue = '', onSearchChange,
  toolbarActions, loading = false, emptyMessage = 'No hay registros',
  actionsRenderer,
}) {
  return (
    <div className="datatable-shell" style={{ position: 'relative' }}>
      {/* 🌟 Capa de difuminación que aparece automáticamente cuando loading es true */}
      {loading && <Loading message="Cargando registros..." />}

      <div className="datatable-header">
        <div className="datatable-header-info">
          <h3 className="datatable-title">{title}</h3>
          {description && <p className="datatable-desc">{description}</p>}
        </div>
        <div className="datatable-tools">
          {onSearchChange && (
            <div className="dt-search">
              <FaSearch className="dt-search-icon" />
              <input
                value={searchValue}
                onChange={e => onSearchChange(e.target.value)}
                placeholder="Buscar..."
                className="dt-search-input"
              />
            </div>
          )}
          {toolbarActions}
        </div>
      </div>

      {/* Contenedor de la tabla con opacidad sutil opcional cuando carga */}
      <div className={`datatable-wrapper ${loading ? 'opacity-40 pointer-events-none' : ''}`}>
        {data.length === 0 && !loading ? (
          <div className="datatable-empty">{emptyMessage}</div>
        ) : (
          <table className="dt-table">
            <thead>
              <tr>
                {columns.map(col => (
                  <th key={col.key} style={{ textAlign: col.align || 'left' }}>{col.label}</th>
                ))}
                {actionsRenderer && <th style={{ textAlign: 'center' }}>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={row.id ?? i}>
                  {columns.map(col => (
                    <td key={col.key} style={{ textAlign: col.align || 'left' }}
                        data-label={col.label}>
                      {col.render ? col.render(row) : row[col.key] ?? '—'}
                    </td>
                  ))}
                  {actionsRenderer && (
                    <td data-label="Acciones" style={{ textAlign: 'center' }}>
                      <div className="dt-actions">{actionsRenderer(row)}</div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

DataTable.propTypes = {
  title:            PropTypes.string,
  description:      PropTypes.string,
  columns:          PropTypes.array.isRequired,
  data:             PropTypes.array.isRequired,
  searchValue:      PropTypes.string,
  onSearchChange:   PropTypes.func,
  toolbarActions:   PropTypes.node,
  loading:          PropTypes.bool,
  emptyMessage:     PropTypes.string,
  actionsRenderer:  PropTypes.func,
};