/**
 * Seed: datos iniciales para Farmacia La Salud
 * Ejecutar: node seed.js
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { sequelize, Usuario, Proveedor, Producto } = require('./models');

async function seed() {
  try {
    await sequelize.sync({ force: true });
    console.log(' Tablas creadas');

    // Usuarios — RNF-S01: contraseñas cifradas con bcrypt
    await Usuario.bulkCreate([
      { nombre:'Admin', apellido:'Sistema', username:'admin',   password: await bcrypt.hash('admin123', 12),   rol:'administrador', activo:true },
      { nombre:'Juan',  apellido:'Morales', username:'cajero1', password: await bcrypt.hash('cajero123', 12),  rol:'cajero',        activo:true },
    ]);
    console.log(' Usuarios creados');

    // Proveedores
    const [prov1, prov2, prov3] = await Proveedor.bulkCreate([
      { nombre:'Distribuidora MedPharma', contacto:'Carlos López',   telefono:'2222-3333', email:'ventas@medpharma.com',  direccion:'San Salvador', activo:true },
      { nombre:'Laboratorios GenFar SV',  contacto:'María Rivas',    telefono:'2444-5555', email:'pedidos@genfar.sv',     direccion:'Santa Ana',    activo:true },
      { nombre:'Farmacéutica Stein',      contacto:'Roberto Stein',  telefono:'2111-9090', email:'r.stein@stein.com.sv', direccion:'Sonsonate',    activo:true },
    ]);
    console.log(' Proveedores creados');

    // Productos — RF-01
    await Producto.bulkCreate([
      { codigo_barras:'7501234001', nombre_comercial:'Amoxicilina 500mg',  nombre_generico:'Amoxicilina',      categoria:'Antibiótico',     presentacion:'Cápsulas x30',     precio_compra:2.50, precio_venta:4.80, stock_actual:45, stock_minimo:10, fecha_vencimiento:'2025-11-30', proveedor_id:prov1.id },
      { codigo_barras:'7501234002', nombre_comercial:'Paracetamol 500mg',  nombre_generico:'Acetaminofén',     categoria:'Analgésico',      presentacion:'Tabletas x20',     precio_compra:0.80, precio_venta:1.50, stock_actual:8,  stock_minimo:20, fecha_vencimiento:'2026-08-15', proveedor_id:prov2.id },
      { codigo_barras:'7501234003', nombre_comercial:'Loratadina 10mg',    nombre_generico:'Loratadina',       categoria:'Antihistamínico', presentacion:'Tabletas x10',     precio_compra:1.20, precio_venta:2.80, stock_actual:32, stock_minimo:15, fecha_vencimiento:'2025-12-20', proveedor_id:prov1.id },
      { codigo_barras:'7501234004', nombre_comercial:'Omeprazol 20mg',     nombre_generico:'Omeprazol',        categoria:'Antiácido',       presentacion:'Cápsulas x14',     precio_compra:3.50, precio_venta:6.50, stock_actual:5,  stock_minimo:10, fecha_vencimiento:'2026-03-10', proveedor_id:prov3.id },
      { codigo_barras:'7501234005', nombre_comercial:'Ibuprofeno 400mg',   nombre_generico:'Ibuprofeno',       categoria:'AINE',            presentacion:'Tabletas x20',     precio_compra:1.00, precio_venta:2.20, stock_actual:60, stock_minimo:25, fecha_vencimiento:'2026-07-01', proveedor_id:prov2.id },
      { codigo_barras:'7501234006', nombre_comercial:'Metformina 850mg',   nombre_generico:'Metformina',       categoria:'Antidiabético',   presentacion:'Tabletas x30',     precio_compra:4.20, precio_venta:8.00, stock_actual:22, stock_minimo:10, fecha_vencimiento:'2025-10-05', proveedor_id:prov3.id },
      { codigo_barras:'7501234007', nombre_comercial:'Vitamina C 1g',      nombre_generico:'Ácido Ascórbico',  categoria:'Vitamina',        presentacion:'Efervescente x10', precio_compra:1.50, precio_venta:3.20, stock_actual:0,  stock_minimo:10, fecha_vencimiento:'2027-01-20', proveedor_id:prov1.id },
    ]);
    console.log(' Productos creados');

    console.log('\n Seed completado exitosamente');
    console.log('   Usuario admin:   admin / admin123');
    console.log('   Usuario cajero:  cajero1 / cajero123');
    process.exit(0);
  } catch (err) {
    console.error(' Error en seed:', err);
    process.exit(1);
  }
}

seed();
