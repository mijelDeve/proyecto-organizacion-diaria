# Mis Tareas

Aplicación web personal para organizar las tareas del día: categorías, prioridades, fechas, vista de listado y vista kanban. Un solo usuario, sin login. Funciona igual de bien en el móvil que en el escritorio.

También es el **sistema central de tareas de otros servicios propios**: por ejemplo, un sistema de proyectos puede crear aquí sus tareas mediante la [API v1](docs/api.md), y aparecen junto a las demás con una etiqueta de origen.

> La especificación completa y las reglas del proyecto están en [`CLAUDE.md`](CLAUDE.md).

## ⚠️ Seguridad: no tiene login

Cualquiera que pueda abrir la aplicación puede **leer, cambiar y borrar todas las tareas**. La clave de la API protege solo la API, no la interfaz. Por eso:

- `pnpm dev` y `pnpm start` escuchan solo en `127.0.0.1`.
- **No la publiques en internet sin protección delante**, como una VPN tipo [Tailscale](https://tailscale.com/) o un proxy inverso con contraseña (por ejemplo, Caddy o Nginx con autenticación básica sobre HTTPS).
- Si otro servicio que usa la API corre en un servidor distinto, debe conectarse por esa misma red privada.

## Requisitos

- Node.js 22 o superior.
- pnpm (`corepack enable` lo activa).
- Docker con Docker Compose, para PostgreSQL 17.

## Puesta en marcha

```bash
pnpm install
cp .env.example .env
pnpm db:up        # PostgreSQL en 127.0.0.1:5482
pnpm db:migrate   # crea las tablas
pnpm db:seed      # categorías iniciales: Trabajo, Personal, Casa y Salud
pnpm dev          # http://127.0.0.1:3300
```

Si Docker corre dentro de WSL (sin Docker Desktop), ejecuta el paso de la base de datos desde WSL, en la carpeta del proyecto: `docker compose up -d --wait db`. El resto de comandos funcionan igual desde Windows.

### Variables de entorno (`.env`)

| Variable       | Descripción                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | Conexión a PostgreSQL. Por defecto, el contenedor de `docker-compose.yml`.                                                      |
| `APP_TIMEZONE` | Zona horaria IANA con la que se calcula «hoy». Por defecto `America/Lima`.                                                      |
| `API_KEYS`     | Un par `nombre:clave` por servicio, separados por comas. Vacía = API desactivada. Genera cada clave con `openssl rand -hex 32`. |

Los puertos de este proyecto son **3300** (aplicación) y **5482** (PostgreSQL), porque 3000 y 5432 ya los usan otros servicios de este equipo. Para cambiar el de PostgreSQL, define `DB_PORT` al levantar Docker Compose y ajústalo en `DATABASE_URL`.

### Probar desde el móvil

En una red de confianza:

```bash
pnpm dev:lan      # escucha en 0.0.0.0:3300
```

Abre `http://<IP-de-tu-equipo>:3300` en el móvil. Desde el navegador puedes **añadirla a la pantalla de inicio**: tiene manifest e iconos (no funciona sin conexión).

## Despliegue en un servidor con Docker

El `Dockerfile` construye la imagen de la aplicación y `docker-compose.yml` la levanta junto con PostgreSQL 17. Al arrancar, el contenedor aplica las migraciones pendientes. En la primera instalación también crea las categorías iniciales. El servidor solo necesita Docker con Docker Compose: no hacen falta Node.js ni pnpm.

1. Copia el proyecto al servidor, por ejemplo con `git clone`.
2. Crea el archivo `.env` en esa carpeta:

   ```bash
   POSTGRES_PASSWORD=<contraseña larga>           # openssl rand -hex 24
   APP_TIMEZONE=America/Lima
   API_KEYS=proyectos:<clave>                     # openssl rand -hex 32; vacío = API desactivada
   APP_BIND=<IP de Tailscale del servidor>        # por defecto 127.0.0.1
   APP_PORT=3300
   ```

   Define `POSTGRES_PASSWORD` **antes del primer arranque**: PostgreSQL la guarda en el volumen y cambiarla después en `.env` no la cambia en la base de datos.

3. Levanta todo:

   ```bash
   docker compose up -d --build
   docker compose logs -f app      # «Migraciones aplicadas.» y «Ready»
   ```

La aplicación queda en `http://<APP_BIND>:<APP_PORT>`. PostgreSQL solo se publica en `127.0.0.1:5482` del servidor y los datos viven en el volumen `mis-tareas_pgdata`.

Por seguridad, la aplicación se publica por defecto solo en `127.0.0.1`. Elige una de estas opciones:

- **VPN (recomendado):** pon en `APP_BIND` la IP de Tailscale del servidor y abre la app desde tus dispositivos conectados a la VPN.
- **Proxy con contraseña:** deja `127.0.0.1` y pon delante Caddy o Nginx con HTTPS y autenticación básica.

No uses `APP_BIND=0.0.0.0` en un servidor con IP pública.

Tareas habituales:

```bash
git pull && docker compose up -d --build                                       # actualizar (aplica las migraciones nuevas)
docker compose exec db pg_dump -U tareas tareas > copia-$(date +%F).sql        # copia de seguridad
docker compose exec -T db psql -U tareas tareas < copia.sql                    # restaurar en una base vacía
docker compose down                                                            # detener (conserva los datos)
```

### Sin Docker

```bash
pnpm build
pnpm db:migrate
pnpm start        # http://127.0.0.1:3300
```

`pnpm build` no necesita la base de datos. Pon delante la protección descrita en la sección de seguridad.

## Uso

- **Tareas** (`/`): listado agrupado por fecha (Vencidas, Hoy, Mañana, fechas siguientes, Sin fecha y Completadas) o kanban (Por hacer, En progreso, Hecho).
- En el listado, **Agrupar por** separa las tareas por fecha, prioridad o categoría.
- El estado de la pantalla vive en la URL, así que se puede guardar o compartir: `?vista=kanban&fecha=hoy&categoria=<id>&prioridad=high&origen=proyectos&q=texto`.
- Para crear una tarea basta el título. En escritorio: `N` abre una tarea nueva y `/` busca.
- Cada tarea puede tener **subtareas**: se añaden, marcan y quitan en su formulario, y la tarea muestra cuántas van hechas (`2/5`). Completar todas no completa la tarea.
- En el kanban, cada tarjeta tiene «Mover a…». En el móvil, el orden se cambia arrastrando desde el asa.
- **Hábitos** (`/habitos`): lo que se repite ciertos días de la semana. Se marca hoy, se ve la semana en una cuadrícula y se lleva la racha. Detalles en [`docs/habitos.md`](docs/habitos.md).
- **Categorías** (`/categorias`): nombre y color. Al eliminar una, sus tareas se conservan sin categoría.
- La pantalla de tareas se actualiza sola al volver a ella y cada 60 segundos, para mostrar las tareas que crean otros servicios.

## API para otros servicios

Ver [`docs/api.md`](docs/api.md): autenticación por clave, endpoints, idempotencia, paginación y ejemplos con `curl`.

**Proyectos** la usa para copiar aquí sus tareas: su etiqueta muestra el nombre del proyecto (`sourceGroup`) y el filtro de origen permite elegir un proyecto. En el mismo servidor, Proyectos llega a esta aplicación por la red Docker `mis-tareas-api` (alias `mis-tareas`), que crea `docker-compose.yml`. Ver el README de Proyectos.

## Comandos

| Comando                                                 | Función                                                |
| ------------------------------------------------------- | ------------------------------------------------------ |
| `pnpm dev` / `pnpm dev:lan`                             | Desarrollo local / accesible en la red                 |
| `pnpm build` / `pnpm start`                             | Compilar / ejecutar en producción                      |
| `pnpm db:up` / `pnpm db:down`                           | Levantar / detener PostgreSQL                          |
| `pnpm db:generate` / `pnpm db:migrate` / `pnpm db:seed` | Generar una migración / aplicarlas / sembrar           |
| `pnpm lint` / `pnpm typecheck` / `pnpm arch`            | Lint / tipos / reglas de capas                         |
| `pnpm test` / `pnpm test:integration` / `pnpm test:e2e` | Unitarias / integración / e2e                          |
| `pnpm format`                                           | Formatear con Prettier                                 |
| `pnpm icons`                                            | Regenerar los iconos PNG desde `public/icons/icon.svg` |

Los cambios de esquema van siempre por migraciones: edita el esquema, ejecuta `pnpm db:generate` y luego `pnpm db:migrate`. No uses `drizzle-kit push`.

## Pruebas

- **Unitarias** (`pnpm test`): dominio y casos de uso sobre repositorios en memoria.
- **Integración** (`pnpm test:integration`): repositorios y API contra PostgreSQL real, en la base `tareas_test`, que se crea con el contenedor la primera vez.
- **e2e** (`pnpm test:e2e`): compila la app y la prueba con Playwright en tamaño móvil y de escritorio, sobre la base `tareas_e2e`, que se recrea en cada ejecución.

Las pruebas **nunca usan la base de datos de desarrollo**. Necesitan PostgreSQL en marcha (`pnpm db:up`). La primera vez, instala Chromium para los e2e con `pnpm exec playwright install chromium`.

## Arquitectura

Todo vive en Next.js (App Router), sin backend aparte. Las lecturas de la interfaz se hacen en Server Components y las escrituras con Server Actions. Los Route Handlers de `/api/v1` son solo para otros servicios. Ambas entradas llaman a los mismos casos de uso.

```text
src/
├── app/            # Solo rutas: archivos delgados
├── modules/
│   ├── tasks/      # domain · application · infrastructure (persistence, next, http) · ui
│   └── categories/ # misma estructura
├── shared/         # domain (fechas, reloj, ids, errores) · infrastructure (BD, env, API) · ui (shadcn/ui)
└── composition/    # une los puertos con sus adaptadores
```

- **Screaming Architecture**: las carpetas de primer nivel nombran el negocio.
- **Hexagonal**: `domain` y `application` son TypeScript puro (sin Next.js, React, Drizzle, pg ni Zod). Los casos de uso reciben sus puertos como parámetros.
- Las reglas de dependencia entre capas se comprueban con dependency-cruiser (`pnpm arch`).
- Las fechas de vencimiento son días (`YYYY-MM-DD`), no instantes: nunca se convierten con `new Date('YYYY-MM-DD')`.

Stack: Next.js 16, React 19, TypeScript, PostgreSQL 17, Drizzle ORM, Zod, Tailwind CSS 4, shadcn/ui, dnd-kit, lucide-react, Vitest y Playwright.
