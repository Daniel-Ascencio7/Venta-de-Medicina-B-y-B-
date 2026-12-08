import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Genera reportes PDF en el navegador — sin pasar por el servidor
 * Mismo patrón que el utils/reportesPdf.js de Consultas Médicas
 */

const EMPRESA = 'Venta de Medicina B y B';
const DIRECCION = 'Sonsonate, El Salvador';
const COLOR_HEADER = [15, 107, 79]; // var(--primary) en RGB

function encabezado(doc, titulo, subtituloRango = '') {
  // Franja de color superior
  doc.setFillColor(...COLOR_HEADER);
  doc.rect(0, 0, 210, subtituloRango ? 32 : 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(EMPRESA, 14, 12);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(DIRECCION, 14, 19);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(titulo, 14, 25.5);

  if (subtituloRango) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Período: ${subtituloRango}`, 14, 30.5);
  }

  // Fecha de generación
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const fecha = new Date().toLocaleString('es-SV', { dateStyle: 'full', timeStyle: 'short' });
  doc.text(`Generado: ${fecha}`, 210 - 14, 19, { align: 'right' });

  doc.setTextColor(0, 0, 0);
}

// ── Reporte de ventas ─────────────────────────────────────────
export function generarReporteVentas(ventas, resumen, opciones = {}) {
  const { periodo = 'dia', rangoLabel = '' } = opciones;
  const etiquetasPeriodo = {
    dia: 'Del día',
    semana: 'De la semana',
    mes: 'Del mes',
    anio: 'Del año',
  };
  const textoPeriodo = rangoLabel || etiquetasPeriodo[periodo] || 'General';

  const doc = new jsPDF();
  encabezado(doc, 'REPORTE DE VENTAS', textoPeriodo);

  const startResumenY = 39;

  // Resumen
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Resumen ejecutivo', 14, startResumenY);

  autoTable(doc, {
    startY: startResumenY + 4,
    head: [['Total ventas', 'Transacciones', 'Efectivo', 'Tarjeta']],
    body: [[
      `$${(resumen?.totalGeneral || 0).toFixed(2)}`,
      resumen?.cantidad || 0,
      `$${(resumen?.efectivo || 0).toFixed(2)}`,
      `$${(resumen?.tarjeta  || 0).toFixed(2)}`,
    ]],
    headStyles: { fillColor: COLOR_HEADER, textColor: 255, fontStyle: 'bold', fontSize: 10 },
    bodyStyles: { fontSize: 11, fontStyle: 'bold' },
    theme: 'grid',
  });

  // Detalle
  const rows = (ventas || []).map(v => [
    v.id,
    v.fecha_hora?.slice(0, 16).replace('T', ' ') || '—',
    v.usuario?.nombre || v.usuario?.username || '—',
    v.metodo_pago,
    `$${parseFloat(v.total).toFixed(2)}`,
    v.estado,
  ]);

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [['#', 'Fecha', 'Cajero', 'Método', 'Total', 'Estado']],
    body: rows,
    headStyles: { fillColor: [52, 73, 94], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    alternateRowStyles: { fillColor: [247, 250, 248] },
    theme: 'striped',
  });

  doc.save(`reporte_ventas_${periodo}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

// ── Reporte de inventario ─────────────────────────────────────
export function generarReporteInventario(productos) {
  const doc = new jsPDF({ orientation: 'landscape' });
  encabezado(doc, 'REPORTE DE INVENTARIO');

  const rows = (productos || []).map(p => [
    p.codigo_barras || '—',
    p.nombre_comercial,
    p.nombre_generico || '—',
    p.categoria || '—',
    p.stock_actual,
    p.stock_minimo,
    `$${parseFloat(p.precio_venta).toFixed(2)}`,
    p.fecha_vencimiento || '—',
    p.stock_actual === 0 ? 'AGOTADO' : p.stock_actual <= p.stock_minimo ? 'STOCK BAJO' : 'OK',
  ]);

  autoTable(doc, {
    startY: 32,
    head: [['Código', 'Nombre comercial', 'Genérico', 'Categoría', 'Stock', 'Mín.', 'P.Venta', 'Vence', 'Estado']],
    body: rows,
    headStyles: { fillColor: COLOR_HEADER, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    alternateRowStyles: { fillColor: [247, 250, 248] },
    theme: 'striped',
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 8) {
        if (data.cell.text[0] === 'AGOTADO')    data.cell.styles.textColor = [192, 57, 43];
        if (data.cell.text[0] === 'STOCK BAJO') data.cell.styles.textColor = [230, 126, 34];
        if (data.cell.text[0] === 'OK')         data.cell.styles.textColor = [15, 107, 79];
      }
    },
  });

  doc.save(`inventario_${new Date().toISOString().slice(0,10)}.pdf`);
}

// ── Cierre de caja ────────────────────────────────────────────
export function generarCierreCaja(cierre) {
  const doc = new jsPDF();
  encabezado(doc, 'CIERRE DE CAJA');

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Fecha: ${cierre.fecha}`, 14, 36);

  autoTable(doc, {
    startY: 42,
    head: [['Concepto', 'Valor']],
    body: [
      ['Total del día',      `$${(cierre.totalDia   || 0).toFixed(2)}`],
      ['Ventas en efectivo', `$${(cierre.efectivo   || 0).toFixed(2)}`],
      ['Ventas en tarjeta',  `$${(cierre.tarjeta    || 0).toFixed(2)}`],
      ['N.º transacciones',  cierre.transacciones   || 0],
      ['Artículos vendidos', cierre.articulos        || 0],
    ],
    headStyles: { fillColor: COLOR_HEADER, textColor: 255 },
    bodyStyles: { fontSize: 11 },
    theme: 'grid',
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  doc.save(`cierre_caja_${cierre.fecha}.pdf`);
}

// ── Formateador de moneda ─────────────────────────────────────
export const formatCurrency = (value, currency = 'USD') =>
  new Intl.NumberFormat('es-SV', { style: 'currency', currency }).format(value || 0);