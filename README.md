# Farmacia B y B  — Sistema de Gestión Integral

> Proyecto académico · Universidad de Sonsonate · implantacion de Sistemas 2026

---

## Stack tecnológico

### Frontend
| Herramienta | Versión | Para qué |
|---|---|---|s
| Vite 7 | bundler | Build y dev server con HMR y proxy `/api` |
| React 19 | librería UI | Componentes, hooks (useState, useEffect, useMemo, useCallback) |
| React Router DOM v7 | enrutamiento | SPA con rutas protegidas por permisos |
| Axios | HTTP client | `withCredentials: true` — envía la cookie de sesión |
| TailwindCSS 4 | estilos | Clases utilitarias inline |
| MUI 9 + Emotion | componentes | Material Design en Dashboard |
| Recharts | gráficas | BarChart y PieChart del Dashboard |
| jsPDF + autotable | PDF | Reportes generados en el navegador sin backend |
| Lucide React + React Icons | íconos | SVG como componentes |
| PropTypes | validación | Verificación de props en desarrollo |

### Backend
| Herramienta | Para qué |
|---|---|
| Express.js | servidor HTTP y API REST |
| Sequelize + MySQL2 | ORM + base de datos MySQL |
| express-session + connect-session-sequelize | sesión en cookie HttpOnly |
| bcryptjs | hash de contraseñas — RNF-S01 |
| cors | habilitar peticiones cross-origin con credenciales |
| dotenv | variables de entorno |
| nodemon | reinicio automático en desarrollo |

---

## Estructura del proyecto

```
farmacia-la-salud/
├── backend/
│   ├── models/index.js          ← Sequelize models (Usuario, Producto, Venta…)
│   ├── routes/
│   │   ├── auth.routes.js       ← POST /login, /logout, GET /me
│   │   ├── productos.routes.js  ← RF-01, RF-02, RF-03
│   │   ├── ventas.routes.js     ← RF-04 (con transacción SQL)
│   │   ├── proveedores.routes.js← RF-06
│   │   ├── usuarios.routes.js   ← RF-07
│   │   ├── reportes.routes.js   ← RF-05
│   │   ├── dashboard.routes.js
│   │   └── auditoria.routes.js  ← RNF-S02
│   ├── middleware/
│   │   ├── auth.middleware.js   ← requireAuth, requireAdmin
│   │   └── audit.middleware.js  ← logAudit()
│   ├── database.js              ← Sequelize + MySQL connection
│   ├── server.js                ← Express app + sesión cookie HttpOnly
│   ├── seed.js                  ← Datos iniciales
│   └── .env.example
│
└── frontend/
    ├── src/
    │   ├── app/routes.jsx       ← Rutas centralizadas con ProtectedRoute
    │   ├── components/
    │   │   ├── DataTable.jsx    ← Tabla reutilizable con buscador client-side
    │   │   ├── Modal.jsx
    │   │   ├── Layout.jsx
    │   │   ├── Navbar.jsx
    │   │   ├── Sidebar.jsx
    │   │   ├── ProtectedRoute.jsx
    │   │   └── Loading.jsx
    │   ├── contexts/AuthContext.jsx ← JWT en cookie, /auth/me, hasPermiso()
    │   ├── hooks/index.js           ← useAuth, useConfirmModal
    │   ├── pages/
    │   │   ├── Login.jsx
    │   │   ├── Dashboard.jsx        ← useMemo + Promise.allSettled
    │   │   ├── Inventario.jsx       ← Custom hook con buscador useMemo
    │   │   ├── PuntoVenta.jsx       ← Carrito + descuento automático stock
    │   │   ├── Vencimientos.jsx     ← RF-03: alertas < 60 días
    │   │   ├── Proveedores.jsx      ← RF-06
    │   │   ├── Reportes.jsx         ← RF-05 + Recharts
    │   │   ├── Usuarios.jsx         ← RF-07
    │   │   └── Auditoria.jsx        ← RNF-S02
    │   ├── services/
    │   │   ├── api.js               ← Axios instance + interceptores
    │   │   ├── auth.service.js
    │   │   └── index.js             ← productosService, ventasService…
    │   └── utils/
    │       └── reportesPdf.js       ← jsPDF + autotable sin backend
    └── vite.config.js               ← Aliases + proxy /api
```

---

## Instalación y uso

### 1. Clonar el repositorio y configurar el backend

```bash
cd backend
cp .env.example .env
# Editar .env con tus credenciales de MySQL
npm install
node seed.js        # Crea tablas y datos iniciales
npm run dev         # http://localhost:5000
```

### 2. Configurar y correr el frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev         # http://localhost:5173
```

### 3. Crear la base de datos en MySQL primero

```sql
CREATE DATABASE farmacia_la_salud CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

---

## Credenciales iniciales

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `admin123` | Administrador |
| `cajero1` | `cajero123` | Cajero |

---

## Requerimientos cubiertos

| RF/RNF | Descripción | Módulo |
|---|---|---|
| RF-01 | Registro de productos con código de barras | Inventario |
| RF-02 | Inventario en tiempo real, descuento automático | PuntoVenta + backend transacción |
| RF-03 | Alertas automáticas < 60 días para vencer | Vencimientos |
| RF-04 | Registro de ventas con búsqueda y ticket | PuntoVenta |
| RF-05 | Reportes diarios/semanales/mensuales | Reportes + jsPDF |
| RF-06 | Registro de proveedores | Proveedores |
| RF-07 | Módulo de usuarios con roles | Usuarios |
| RNF-S01 | Contraseñas cifradas con bcrypt | Backend auth |
| RNF-S02 | Log de auditoría de operaciones críticas | Auditoría |
| RNF-D02 | Modo local sin pérdida de datos (MySQL local) | Arquitectura |
| RNF-D03 | Respaldo en la nube (AWS S3 — extensión futura) | — |



> **Nota sobre la base de datos:** El script SQL incluido crea y utiliza el esquema `farmacia_la_salud` (nombre inicial con el que arrancó el proyecto). Al configurar el archivo `.env` del `backend`, asegúrate de establecer `DB_NAME=farmacia_la_salud` junto con tus credenciales locales de MySQL para que la conexión funcione sin cambios adicionales.s