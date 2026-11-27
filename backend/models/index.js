const { DataTypes } = require('sequelize');
const sequelize = require('../database');

// ── USUARIO ──────────────────────────────────────────────
const Usuario = sequelize.define('Usuario', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre:    { type: DataTypes.STRING(100), allowNull: false },
  apellido:  { type: DataTypes.STRING(100), allowNull: false },
  username:  { type: DataTypes.STRING(50),  allowNull: false, unique: true },
  password:  { type: DataTypes.STRING(255), allowNull: false },
  rol:       { type: DataTypes.ENUM('administrador','cajero'), defaultValue: 'cajero' },
  activo:    { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'usuarios', timestamps: true });

// ── PROVEEDOR ────────────────────────────────────────────
const Proveedor = sequelize.define('Proveedor', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre:    { type: DataTypes.STRING(200), allowNull: false },
  contacto:  { type: DataTypes.STRING(150) },
  telefono:  { type: DataTypes.STRING(30) },
  email:     { type: DataTypes.STRING(150) },
  direccion: { type: DataTypes.STRING(250) },
  activo:    { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'proveedores', timestamps: true });

// ── CLIENTE ──────────────────────────────────────────────
const Cliente = sequelize.define('Cliente', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre:    { type: DataTypes.STRING(180), allowNull: false },
  documento: { type: DataTypes.STRING(40) },
  telefono:  { type: DataTypes.STRING(30) },
  email:     { type: DataTypes.STRING(150) },
  direccion: { type: DataTypes.STRING(250) },
  activo:    { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'clientes', timestamps: true });

// ── PRODUCTO ─────────────────────────────────────────────
const Producto = sequelize.define('Producto', {
  id:                 { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  codigo_barras:      { type: DataTypes.STRING(50), unique: true },
  nombre_comercial:   { type: DataTypes.STRING(200), allowNull: false },
  nombre_generico:    { type: DataTypes.STRING(200) },
  categoria:          { type: DataTypes.STRING(100) },
  presentacion:       { type: DataTypes.STRING(150) },
  precio_compra:      { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  precio_venta:       { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  stock_actual:       { type: DataTypes.INTEGER, defaultValue: 0 },
  stock_minimo:       { type: DataTypes.INTEGER, defaultValue: 10 },
  fecha_vencimiento:  { type: DataTypes.DATEONLY },
  proveedor_id:       { type: DataTypes.INTEGER },
  activo:             { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'productos', timestamps: true });

// ── LOTE ─────────────────────────────────────────────────
const Lote = sequelize.define('Lote', {
  id:                { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  producto_id:       { type: DataTypes.INTEGER, allowNull: false },
  codigo_lote:       { type: DataTypes.STRING(80), allowNull: false },
  fecha_vencimiento: { type: DataTypes.DATEONLY, allowNull: false },
  cantidad_inicial:  { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  cantidad_actual:   { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  precio_compra:     { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  estado:            { type: DataTypes.ENUM('activo','agotado','vencido'), defaultValue: 'activo' },
}, { tableName: 'lotes', timestamps: true });

// ── VENTA ─────────────────────────────────────────────────
const Venta = sequelize.define('Venta', {
  id:               { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  fecha_hora:       { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  usuario_id:       { type: DataTypes.INTEGER, allowNull: false },
  cliente_id:       { type: DataTypes.INTEGER },
  total:            { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  metodo_pago:      { type: DataTypes.ENUM('efectivo','tarjeta'), defaultValue: 'efectivo' },
  estado:           { type: DataTypes.ENUM('completada','anulada'), defaultValue: 'completada' },
  motivo_anulacion: { type: DataTypes.STRING(255) },
  anulada_por:      { type: DataTypes.INTEGER },
  fecha_anulacion:  { type: DataTypes.DATE },
}, { tableName: 'ventas', timestamps: true });

// ── DETALLE VENTA ─────────────────────────────────────────
const DetalleVenta = sequelize.define('DetalleVenta', {
  id:              { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  venta_id:        { type: DataTypes.INTEGER, allowNull: false },
  producto_id:     { type: DataTypes.INTEGER, allowNull: false },
  cantidad:        { type: DataTypes.INTEGER, allowNull: false },
  precio_unitario: { type: DataTypes.DECIMAL(10,2), allowNull: false },
  subtotal:        { type: DataTypes.DECIMAL(10,2), allowNull: false },
}, { tableName: 'detalle_ventas', timestamps: false });

// ── ORDEN COMPRA ──────────────────────────────────────────
const OrdenCompra = sequelize.define('OrdenCompra', {
  id:               { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  proveedor_id:     { type: DataTypes.INTEGER, allowNull: false },
  usuario_id:       { type: DataTypes.INTEGER, allowNull: false },
  fecha_orden:      { type: DataTypes.DATEONLY, defaultValue: DataTypes.NOW },
  fecha_entrega:    { type: DataTypes.DATEONLY },
  total:            { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  estado:           { type: DataTypes.ENUM('pendiente','recibida','cancelada','anulada'), defaultValue: 'pendiente' },
  motivo_anulacion: { type: DataTypes.STRING(255) },
  anulada_por:      { type: DataTypes.INTEGER },
  fecha_anulacion:  { type: DataTypes.DATE },
}, { tableName: 'ordenes_compra', timestamps: true });

// ── DETALLE COMPRA ────────────────────────────────────────
const DetalleCompra = sequelize.define('DetalleCompra', {
  id:                { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  orden_compra_id:   { type: DataTypes.INTEGER, allowNull: false },
  producto_id:       { type: DataTypes.INTEGER, allowNull: false },
  lote_id:           { type: DataTypes.INTEGER },
  codigo_lote:       { type: DataTypes.STRING(80), allowNull: false },
  fecha_vencimiento: { type: DataTypes.DATEONLY, allowNull: false },
  cantidad:          { type: DataTypes.INTEGER, allowNull: false },
  precio_unitario:   { type: DataTypes.DECIMAL(10,2), allowNull: false },
  subtotal:          { type: DataTypes.DECIMAL(10,2), allowNull: false },
}, { tableName: 'detalle_compras', timestamps: false });

// ── KARDEX ────────────────────────────────────────────────
const Kardex = sequelize.define('Kardex', {
  id:              { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  producto_id:     { type: DataTypes.INTEGER, allowNull: false },
  lote_id:         { type: DataTypes.INTEGER },
  usuario_id:      { type: DataTypes.INTEGER },
  tipo_movimiento: {
    type: DataTypes.ENUM('entrada_compra','salida_venta','anulacion_compra','anulacion_venta','ajuste'),
    allowNull: false,
  },
  cantidad:        { type: DataTypes.INTEGER, allowNull: false },
  stock_anterior:  { type: DataTypes.INTEGER, allowNull: false },
  stock_nuevo:     { type: DataTypes.INTEGER, allowNull: false },
  referencia:      { type: DataTypes.STRING(120) },
  observacion:     { type: DataTypes.STRING(255) },
  fecha_hora:      { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { tableName: 'kardex', timestamps: false });

// ── AUDITORIA ─────────────────────────────────────────────
const Auditoria = sequelize.define('Auditoria', {
  id:         { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuario_id: { type: DataTypes.INTEGER },
  username:   { type: DataTypes.STRING(50) },
  accion:     { type: DataTypes.STRING(100), allowNull: false },
  detalle:    { type: DataTypes.TEXT },
  fecha_hora: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  ip:         { type: DataTypes.STRING(50) },
}, { tableName: 'auditoria', timestamps: false });

// ── RELACIONES ────────────────────────────────────────────
Producto.belongsTo(Proveedor, { foreignKey: 'proveedor_id', as: 'proveedor' });
Proveedor.hasMany(Producto,   { foreignKey: 'proveedor_id', as: 'productos' });

Producto.hasMany(Lote,  { foreignKey: 'producto_id', as: 'lotes' });
Lote.belongsTo(Producto,{ foreignKey: 'producto_id', as: 'producto' });

Venta.belongsTo(Usuario,        { foreignKey: 'usuario_id',   as: 'usuario' });
Venta.belongsTo(Usuario,        { foreignKey: 'anulada_por',  as: 'usuarioAnulador' });
Venta.belongsTo(Cliente,        { foreignKey: 'cliente_id',   as: 'cliente' });
Cliente.hasMany(Venta,          { foreignKey: 'cliente_id',   as: 'ventas' });
Venta.hasMany(DetalleVenta,     { foreignKey: 'venta_id',     as: 'detalles' });
DetalleVenta.belongsTo(Venta,   { foreignKey: 'venta_id' });
DetalleVenta.belongsTo(Producto,{ foreignKey: 'producto_id',  as: 'producto' });

OrdenCompra.belongsTo(Proveedor,     { foreignKey: 'proveedor_id',    as: 'proveedor' });
OrdenCompra.belongsTo(Usuario,       { foreignKey: 'usuario_id',      as: 'usuario' });
OrdenCompra.belongsTo(Usuario,       { foreignKey: 'anulada_por',     as: 'usuarioAnulador' });
OrdenCompra.hasMany(DetalleCompra,   { foreignKey: 'orden_compra_id', as: 'detalles' });
DetalleCompra.belongsTo(OrdenCompra, { foreignKey: 'orden_compra_id' });
DetalleCompra.belongsTo(Producto,    { foreignKey: 'producto_id',     as: 'producto' });
DetalleCompra.belongsTo(Lote,        { foreignKey: 'lote_id',         as: 'lote' });

Kardex.belongsTo(Producto, { foreignKey: 'producto_id', as: 'producto' });
Kardex.belongsTo(Lote,     { foreignKey: 'lote_id',     as: 'lote' });
Kardex.belongsTo(Usuario,  { foreignKey: 'usuario_id',  as: 'usuario' });

module.exports = {
  sequelize,
  Usuario,
  Proveedor,
  Cliente,
  Producto,
  Lote,
  Venta,
  DetalleVenta,
  OrdenCompra,
  DetalleCompra,
  Kardex,
  Auditoria,
};