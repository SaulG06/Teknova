# Teknova

Plataforma de comercio electrónico académico con frontend nativo (HTML, CSS y JavaScript), API REST en Express, PostgreSQL/Supabase y Firestore. La marca visible de la aplicación es **Teknova**. El proyecto arranca en `DEMO_MODE=true` para poder revisar la experiencia sin credenciales cloud; los adaptadores de Supabase y Firebase se activan al configurar el `.env`.

## Ejecutar localmente

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Abre http://localhost:3000. El frontend consume siempre la API; el modo demo usa datos claramente identificados en `backend/src/data/demo.js` y no pretende representar clientes o transacciones reales.

## Variables de entorno

Configura `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` para PostgreSQL/Supabase. Configura `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` y `FIREBASE_PRIVATE_KEY` para Firebase Admin. Las claves privadas solo viven en el backend. Mantén `DEMO_MODE=true` hasta cargar el esquema y verificar las credenciales.

`FIREBASE_PRIVATE_KEY` debe conservar el formato PEM. En `.env` puede escribirse en una sola línea con `\\n` para los saltos de línea, por ejemplo: `FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"`. Si la clave está incompleta o conserva el texto `YOUR_KEY`, el servidor avisa y continúa en modo demo en lugar de detenerse.

## Base de datos

1. Ejecuta `database/supabase/schema.sql` en el SQL Editor de Supabase.
2. Publica `database/firestore/firestore.rules` con Firebase CLI.
3. Configura el proveedor de correo de Supabase Auth.
4. Cambia `DEMO_MODE=false` y reinicia el servidor.

Para crear el administrador inicial, define una contraseña temporal segura en la sesión de PowerShell y ejecuta:

```powershell
$env:ADMIN_EMAIL="admin@teknova.mx"
$env:ADMIN_PASSWORD="cambia-esta-contrasena"
npm run create-admin
```

El script crea o actualiza el usuario en Supabase Auth y sincroniza su registro en `usuario` con el rol `administrador`. La contraseña no se guarda en el repositorio.

## Preparar y desplegar en producción

El proyecto no necesita un proceso de build: el servidor Express entrega el frontend y la API. El proveedor sólo debe ejecutar `npm ci` y `npm start` con las variables de producción configuradas.

Antes de subirlo a Git:

```powershell
git status --short
git add .
git commit -m "Preparar aplicacion para produccion"
git push origin main
```

Confirma que `.env` no aparezca en `git status`. Si alguna credencial real se subió anteriormente al repositorio, revócala y genera una nueva antes de publicar.

En el proveedor de hosting configura:

```text
NODE_ENV=production
DEMO_MODE=false
HOST=0.0.0.0
PORT=(la proporciona el proveedor; no la fijes si el hosting la inyecta)
CORS_ORIGIN=https://tu-dominio.com
SUPABASE_URL=...
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
FIREBASE_PROJECT_ID=...
FIREBASE_CLIENT_EMAIL=...
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n
```

Pasos recomendados:

1. Ejecuta `database/supabase/schema.sql` en el proyecto de Supabase.
2. Publica `database/firestore/firestore.rules` en Firebase.
3. Configura Auth de Supabase y verifica el correo/dominio permitido.
4. Despliega con `npm ci` como instalación y `npm start` como comando de inicio.
5. Ejecuta una comprobación en `https://tu-dominio.com/api/health`; debe responder `ok: true` y `mode: "cloud"`.
6. Ejecuta `npm run create-admin` una sola vez como tarea administrativa del proveedor, usando una contraseña temporal segura.

También puedes desplegar con el `Dockerfile` incluido. El contenedor usa Node 20, instala dependencias con `npm ci --omit=dev` y ejecuta el servidor como usuario no root.

## API implementada en esta etapa

- `GET /api/health`
- `GET /api/categories`
- `GET /api/products?search=&category=&sort=`
- `GET /api/products/:id`
- `GET /api/cart`, `POST /api/cart/items`, `DELETE /api/cart/items/:variantId`, `DELETE /api/cart`
- `POST /api/orders`, `GET /api/orders`
- `GET /api/notifications`

El checkout es explícitamente simulado: genera un estado `paid`, una referencia `SIM-*` y no solicita ni procesa información financiera real. Para aceptar pagos reales todavía se requiere integrar un proveedor de pagos y revisar el flujo de checkout con transacciones SQL y pruebas de integración.
