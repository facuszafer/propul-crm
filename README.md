# Propul CRM

CRM interno de **Propul** para el seguimiento comercial de clientes: tareas por cliente, historial de interacciones, vencimientos y export a Excel. Reemplaza al Excel `Propul_Seguimiento_INTEGRAL.xlsx`.

## Stack

- **Backend**: Node.js + Express, base de datos SQLite (archivo local `data/propul.db`, vía `better-sqlite3`).
- **Frontend**: React + Vite, CSS propio con los tokens de marca Propul.
- **API REST**: `/api/tareas`, `/api/clientes`, `/api/stats`.

## Requisitos

- Node.js 20 o superior (`node --version` para verificar).

## Instalación

```bash
# 1. Instalar dependencias del backend (raíz) y del frontend (client/)
npm install
npm --prefix client install

# 2. Cargar los datos iniciales desde el Excel
npm run import
```

El import lee la pestaña **"Seguimiento de Clientes"** del xlsx y aplica estas normalizaciones:

- Filas sin empresa se ignoran.
- Estado vacío → *No iniciada*; prioridad vacía → *P3*.
- `paofaerstein@gmail.com` → *Pao Faerstein*.
- Acción vacía queda como *Sin definir*.

Es **idempotente**: si la base ya tiene tareas, pregunta antes de pisarlas (`npm run import -- --force` para saltear la pregunta). **Ojo**: importar borra las tareas existentes y su historial de interacciones.

## Uso

```bash
npm run dev
```

Levanta la API (puerto **3001**) y el frontend (puerto **5173**) juntos. Abrir **http://localhost:5173**.

### Qué se puede hacer

- **Tres vistas** (toggle arriba a la izquierda):
  - **Tablero**: kanban por estado. El botón *Iniciar → / Completar ✓* avanza el estado sin abrir el modal.
  - **Tabla**: click en cualquier header ordena por esa columna (segundo click invierte).
  - **Clientes**: tarjetas agrupadas por empresa con contador de pendientes.
- **Filtros combinables**: búsqueda libre + prioridad + responsable + acción. Persisten al cambiar de vista.
- **Crear/editar/eliminar tareas**: click en cualquier tarjeta o fila, o botón *+ Nueva tarea*. Eliminar pide confirmación (borra también el historial).
- **Historial de interacciones**: dentro del modal de una tarea existente (llamadas, mails, reuniones, WhatsApp, notas), de más reciente a más vieja.
- **Vencimientos**: una tarea con fecha de vencimiento pasada y no completada se marca en rojo (⚠ Vencida) y se ordena primero dentro de su prioridad.
- **Export CSV** (botón *⬇ CSV*): descarga todas las tareas con separador `;` y BOM UTF-8, listo para abrir en Excel argentino.
- **Responsive**: desde el celular el kanban colapsa a una columna y la tabla scrollea horizontal.

## Producción / Deploy

En producción Express sirve también el frontend compilado, todo en un solo puerto:

```bash
npm run build   # compila el frontend (client/dist, incluye el service worker PWA)
npm start       # sirve app + API en el puerto 3001 (o $PORT)
```

Variables de entorno:

- `PORT` — puerto del server (default 3001). Railway/Render la setean solos.
- `DATA_DIR` — carpeta donde vive `propul.db`. En un hosting con filesystem
  efímero apuntarla al disco persistente (ej: `/data`), si no **la base se
  borra en cada deploy**.
- `APP_URL` — dominio público de la app (ej: `https://propul-crm-production.up.railway.app`).
  Se usa para armar la URL absoluta del archivo al previsualizar PPT/Word con
  el visor de Google Docs. Si no está seteada, el frontend usa
  `window.location.origin`.

Pasos en Railway (igual de simple en Render):

1. Subir el repo a GitHub y crear un proyecto desde ese repo — detecta Node
   y corre `npm install && npm run build && npm start` solo.
2. Agregar un **Volume** montado en `/data` y setear `DATA_DIR=/data`.
3. Subir la base actual una vez (o correr `npm run import` contra el volumen).
4. Generar el dominio público (Settings → Networking). Esa URL `https://…`
   es la que se abre en el teléfono para instalar la PWA.

## Backup de la base de datos

Toda la información vive en **un solo archivo**: `data/propul.db`. Para hacer backup:

```bash
cp data/propul.db ~/Backups/propul-$(date +%F).db
```

(idealmente con la app cerrada; si está corriendo, puede haber además archivos `propul.db-wal` y `propul.db-shm` — copiarlos también, o simplemente frenar el server con Ctrl+C antes de copiar). Para restaurar, volver a copiar el archivo a `data/propul.db`.

## Estructura del proyecto

```
├── package.json           # scripts raíz: dev, import, start
├── data/propul.db         # SQLite (fuera de git)
├── scripts/import-excel.js# import inicial desde el xlsx
├── server/
│   ├── index.js           # Express, punto de entrada (puerto 3001)
│   ├── db.js              # conexión SQLite + esquema (tareas, interacciones, contactos)
│   └── routes/            # tareas.js, clientes.js, stats.js
└── client/
    ├── vite.config.js     # proxy /api → 3001
    └── src/
        ├── App.jsx        # estado global: tareas, filtros, vista, modal
        ├── api.js         # helpers fetch
        ├── utils.js       # orden por urgencia, filtros, export CSV
        ├── styles/        # tokens.css (marca), base, vistas, modal
        └── components/    # Header, Filtros, vistas, TareaCard, TareaModal
```

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/tareas` | Todas las tareas (con contador de interacciones) |
| POST | `/api/tareas` | Crear tarea (`empresa` obligatoria) |
| PUT | `/api/tareas/:id` | Editar (acepta parcial, ej. solo `{"estado": "En curso"}`) |
| DELETE | `/api/tareas/:id` | Borrar tarea y su historial |
| GET/POST | `/api/tareas/:id/interacciones` | Historial de una tarea |
| GET | `/api/clientes` | Agregado por empresa (pendientes, P1, total) |
| GET | `/api/stats` | Contadores del header |

## Fase 2 (preparada, no construida)

La tabla `contactos` ya existe (vacía) con los campos de la pestaña **TOTAL CONTACTOS** del Excel (incluye `facebook`, `notas` y `fuente`, que están en el Excel). El plan: módulo de prospección con pipeline *Prospecto → Contactado → Seguimiento → Propuesta → Cliente* y botón "convertir a cliente" que cree la primera tarea de seguimiento. También queda pendiente autenticación simple por usuario.
