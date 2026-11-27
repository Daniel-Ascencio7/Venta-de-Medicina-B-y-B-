/**
 * Farmacia La Salud — Backend API REST
 * Stack: Express + Sequelize + MySQL + express-session (JWT en cookie HttpOnly)
 * Mismo patrón arquitectónico que el backend de Consultas Médicas
 */
require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const session  = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const sequelize = require('./database');
const app  = express();
const PORT = process.env.PORT || 5000;

// ── CORS ──────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  credentials: true,   // imprescindible para enviar cookies cross-origin
}));

// ── BODY PARSERS ──────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── SESIÓN CON COOKIE HTTPONLY ────────────────────────────
// El JWT viaja dentro de una cookie HttpOnly; el frontend nunca lo lee.
// Esto protege contra ataques XSS — mismo patrón que Consultas Médicas.
const sessionStore = new SequelizeStore({ db: sequelize });
app.use(session({
  secret:            process.env.SESSION_SECRET || 'farmacia_salud_secret_2026',
  resave:            false,
  saveUninitialized: false,
  store:             sessionStore,
  cookie: {
    httpOnly: true,          // JS del navegador no puede leer la cookie
    secure:   process.env.NODE_ENV === 'production',
    maxAge:   1000 * 60 * 60 * 8, // 8 horas (horario de la farmacia)
    sameSite: 'lax',
  },
}));
sessionStore.sync();

// ── RUTAS ─────────────────────────────────────────────────
app.use('/api/auth',        require('./routes/auth.routes'));
app.use('/api/productos',   require('./routes/productos.routes'));
app.use('/api/ventas',      require('./routes/ventas.routes'));
app.use('/api/proveedores', require('./routes/proveedores.routes'));
app.use('/api/usuarios',    require('./routes/usuarios.routes'));
app.use('/api/reportes',    require('./routes/reportes.routes'));
app.use('/api/dashboard',   require('./routes/dashboard.routes'));
app.use('/api/auditoria',   require('./routes/auditoria.routes'));
app.use('/api/compras',    require('./routes/compras.routes'));
app.use('/api/kardex',     require('./routes/kardex.routes'));
const clientesRoutes = require('./routes/clientes.routes');
app.use('/api/clientes', clientesRoutes);

// ── HEALTH CHECK ──────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok', app: 'Farmacia La Salud API', version: '1.0.0' }));

// ── ERROR HANDLER ─────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Error no manejado:', err);
  res.status(500).json({ success: false, error: 'Error interno del servidor' });
});

// ── INICIO ────────────────────────────────────────────────
sequelize.authenticate()
  .then(() => {
    console.log('✅ Conectado a MySQL');
    return sequelize.sync({ alter: false });
  })
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Farmacia La Salud API corriendo en http://localhost:${PORT}`);
      console.log(`   Entorno: ${process.env.NODE_ENV || 'development'}`);
    });
  })
  .catch(err => {
    console.error('❌ Error al conectar con la BD:', err.message);
    process.exit(1);
  });
