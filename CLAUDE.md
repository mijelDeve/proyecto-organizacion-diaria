# Mis Tareas

Aplicación web personal para gestionar tareas diarias, con categorías, prioridades, fecha, vista kanban y vista de listado. Un solo usuario, sin login. Debe ser **súper sencilla** y verse igual de bien en móvil que en escritorio.

**Es también el sistema central de tareas de otros servicios.** Por ejemplo, un futuro sistema de proyectos creará aquí sus tareas, y deben verse junto a las demás. Lo hará mediante una API HTTP que escribe en esta misma base de datos (sección 9).

Este archivo es la especificación y las reglas del proyecto. Ante la duda, elige la opción más simple que cumpla lo escrito aquí.

## 1. Alcance

**Incluye**
- Crear, editar, completar y eliminar tareas.
- Asignar a cada tarea una fecha (opcional), una prioridad y una categoría (opcional).
- Subtareas simples dentro de una tarea, con título y casilla.
- Crear, editar y eliminar categorías, con nombre y color.
- Vista kanban y vista de listado sobre los mismos datos.
- Filtros por fecha, categoría, prioridad y origen, y búsqueda por título.
- API HTTP para que otros servicios propios creen, consulten, actualicen y eliminen sus tareas.

**No incluye (no lo agregues sin que se pida)**
- Login, usuarios, roles o sesiones.
- Etiquetas, comentarios, adjuntos, recurrencia, recordatorios o notificaciones.
- Columnas de kanban configurables.
- Tiempo real, webhooks, modo offline o API abierta a terceros.
- El sistema de proyectos: es otra aplicación. Aquí no existen tablas ni pantallas de proyectos.

## 2. Stack

- Next.js (última versión estable) con App Router, React y TypeScript en modo `strict`.
- PostgreSQL 17, en local con Docker Compose.
- Drizzle ORM y drizzle-kit para esquema y migraciones, con el driver `pg`.
- Zod para validar entradas y variables de entorno.
- Tailwind CSS y shadcn/ui, instalando solo los componentes que se usen.
- dnd-kit para arrastrar tarjetas, lucide-react para iconos.
- Vitest para pruebas unitarias y de integración, Playwright para e2e.
- pnpm.

Todo vive en Next.js, sin backend aparte. En la interfaz, las lecturas se hacen en Server Components y las escrituras con Server Actions. Los Route Handlers de `/api/v1` son solo para otros servicios. Ambas entradas llaman a los mismos casos de uso. No agregues una librería de estado global: los filtros y la vista viven en la URL.

Antes de usar una API de Next.js, Tailwind, Drizzle o dnd-kit, comprueba la documentación de la versión instalada.

## 3. Arquitectura

Se combinan dos ideas:
- **Screaming Architecture**: las carpetas de primer nivel nombran el negocio (`tasks`, `categories`), no la tecnología.
- **Hexagonal**: dentro de cada módulo, el dominio no conoce Next.js, React ni Postgres.

```text
src/
├── app/                              # Solo rutas: archivos delgados, sin lógica
│   ├── layout.tsx
│   ├── page.tsx                      # Tareas (kanban o listado según la URL)
│   ├── categorias/page.tsx
│   ├── api/v1/                       # Rutas para otros servicios
│   ├── error.tsx
│   └── globals.css
├── modules/
│   ├── tasks/
│   │   ├── domain/
│   │   │   ├── task.ts               # Entidad y sus reglas
│   │   │   ├── task-status.ts
│   │   │   ├── task-priority.ts
│   │   │   ├── task-errors.ts
│   │   │   └── task-repository.ts    # Puerto de salida (interfaz)
│   │   ├── application/              # Un archivo por caso de uso
│   │   │   ├── create-task.ts
│   │   │   ├── update-task.ts
│   │   │   ├── move-task.ts
│   │   │   ├── delete-task.ts
│   │   │   └── list-tasks.ts
│   │   ├── infrastructure/
│   │   │   ├── persistence/
│   │   │   │   ├── task.schema.ts    # Tabla Drizzle
│   │   │   │   ├── task.mapper.ts    # Fila <-> entidad
│   │   │   │   └── drizzle-task-repository.ts
│   │   │   ├── next/task.actions.ts  # Adaptador de entrada: interfaz
│   │   │   └── http/                 # Adaptador de entrada: API
│   │   │       ├── task.handlers.ts
│   │   │       └── task.dto.ts       # Contrato público, separado de la entidad
│   │   └── ui/                       # Componentes React del módulo
│   └── categories/                   # Misma estructura
├── shared/
│   ├── domain/                       # CalendarDate, Clock, IdGenerator, DomainError
│   ├── infrastructure/               # Cliente de BD, env, reloj, UUID, autenticación de la API
│   └── ui/                           # shadcn/ui, layout y navegación
└── composition/container.ts          # Une puertos con adaptadores
```

### Reglas de dependencia

| Capa | Puede importar |
|---|---|
| `domain` | Su propio dominio y `shared/domain` |
| `application` | Lo anterior y la aplicación de su módulo |
| `infrastructure/persistence` | `domain`, `shared`, esquemas Drizzle |
| `infrastructure/next` e `infrastructure/http` | `application`, `domain`, `composition`, `shared` |
| `ui` | Tipos y constantes de `domain`, actions de su módulo, `shared/ui` |
| `composition` | `application` e `infrastructure/persistence` |
| `app` | `composition` (solo lecturas) y `ui`. En `app/api`, solo `infrastructure/http` |

- `domain` y `application` son TypeScript puro: nada de `next/*`, `react`, `drizzle-orm`, `pg` ni `zod`.
- Los casos de uso reciben sus puertos como parámetros. Funciones con dependencias inyectadas, sin framework de DI.
- Un módulo nunca importa el dominio o la aplicación de otro. `tasks` conoce una categoría solo por su `categoryId`. Las excepciones son la clave foránea entre esquemas Drizzle y la página, que lee ambos módulos y pasa los datos por props.
- La UI recibe datos planos y serializables, nunca entidades con métodos.
- Los módulos de servidor (`shared/infrastructure`, `composition`, persistencia) importan `server-only`. En las pruebas de integración, sustituye ese paquete por un módulo vacío.
- Haz cumplir estas reglas con dependency-cruiser en el script `pnpm arch`.

## 4. Dominio

### Tarea

| Campo | Regla |
|---|---|
| `id` | UUID |
| `title` | Obligatorio, sin espacios sobrantes, de 1 a 200 caracteres |
| `description` | Opcional, máximo 2000 caracteres |
| `status` | `todo`, `in_progress`, `done` |
| `priority` | `low`, `medium`, `high`. Por defecto `medium` |
| `dueDate` | Fecha de calendario `YYYY-MM-DD` o `null`. En una tarea de otro servicio es la fecha que él envía |
| `plannedDate` | Solo en tareas de otro servicio: el día en que se planea hacerla. El servicio no lo ve ni lo borra |
| `startTime`, `durationMinutes` | Hora `HH:MM` y duración de 15 a 1440 minutos. Ambas o ninguna, y solo si hay día |
| `kind` | `task` o `milestone` (hito de otro servicio: no se envía al calendario) |
| `categoryId` | UUID o `null` |
| `position` | Orden dentro de la columna del kanban |
| `completedAt` | Instante o `null` |
| `source` | Origen: `manual` o el nombre del servicio, como `proyectos`. No cambia nunca |
| `externalId` | Identificador en el servicio de origen, máximo 200 caracteres. `null` si es manual |
| `externalUrl` | Enlace `http` o `https` opcional al elemento original |
| `subtasks` | Lista ordenada de `{ title, done }`, máximo 50, con título de 1 a 200 caracteres |
| `createdAt`, `updatedAt` | Instantes |

Reglas:
- Al pasar a `done` se asigna `completedAt`. Al salir de `done` vuelve a `null`.
- El **día** de una tarea es `plannedDate` o, si no hay, `dueDate`. Las vistas, los filtros y el formulario usan el día.
- Una tarea está **vencida** si su día es anterior a hoy y no está en `done`.
- Una tarea nueva va al inicio de su columna.
- `update-task` también admite cambiar `status`. Si cambia, la tarea va al inicio de la columna de destino.
- Las subtareas no cambian el estado de la tarea, ni al revés. Al editar se reemplaza la lista completa.
- Una tarea `manual` no tiene `externalId`. Una de otro servicio siempre lo tiene, y el par (`source`, `externalId`) es único.

### Categoría

- `id`, `name` (de 1 a 40 caracteres, único sin distinguir mayúsculas) y `color` (una clave de una paleta fija de 8 colores, no un hex libre).
- Al eliminar una categoría, sus tareas se conservan y quedan sin categoría.

### Fechas

`dueDate` es un día, no un instante. Trátala siempre como cadena `YYYY-MM-DD` y nunca la conviertas con `new Date("YYYY-MM-DD")`, porque puede desplazarla un día. «Hoy» se calcula en el servidor con `Clock` y `APP_TIMEZONE`.

### Mover tareas

`move-task` recibe `taskId`, `status`, `previousTaskId` y `nextTaskId` (vecinas visibles, pueden ser `null`).
- La posición nueva es el punto medio entre las vecinas.
- Si solo hay una vecina, usa su posición más o menos 1024.
- Si no hay ninguna, coloca la tarea al inicio de la columna completa.
- Si no queda espacio entre las vecinas, renumera la columna de 1024 en 1024 dentro de una transacción.

## 5. Base de datos

- Tablas `tasks` y `categories`, con columnas en `snake_case`.
- `due_date` es `date` (en Drizzle, `mode: "string"`). Los instantes son `timestamptz`. `position` es `double precision`.
- `subtasks` es `jsonb` con valor por defecto `[]`: se lee y se guarda siempre con su tarea.
- `status` y `priority` son `text` con restricción `CHECK`.
- `tasks.category_id` referencia a `categories.id` con `ON DELETE SET NULL`.
- Restricción única sobre `(source, external_id)` en `tasks`, y un `CHECK` que exija `external_id` salvo cuando `source` sea `manual`.
- Índice único sobre `lower(name)` en `categories`.
- Índices en `tasks` sobre `(status, position)`, `due_date`, `category_id` y `(source, updated_at)`.
- Los cambios de esquema van siempre por migraciones versionadas. No uses `drizzle-kit push`.
- Semilla idempotente con cuatro categorías: Trabajo, Personal, Casa y Salud. Sin tareas de ejemplo.
- En desarrollo, reutiliza el pool de conexiones entre recargas.

`.env.example`:

```bash
DATABASE_URL=postgresql://tareas:tareas@localhost:5432/tareas
# Un par nombre:clave por servicio, separados por comas. Vacío = API desactivada.
# Generar cada clave con: openssl rand -hex 32
API_KEYS=
```

En Docker Compose, publica Postgres solo en `127.0.0.1` y usa un volumen con nombre.

## 6. Pantallas

Toda la interfaz está en español.

### Tareas (`/`)

La URL guarda el estado: `?vista=kanban|lista&agrupar=prioridad|categoria&fecha=hoy&categoria=<id>&prioridad=high&origen=proyectos&q=texto`. Un valor inválido se ignora y se usa el predeterminado. Sin `vista`, se muestra el listado.

Filtro de fecha:

| Opción | Muestra |
|---|---|
| Hoy (predeterminada) | Vencidas, las de hoy y las completadas hoy |
| Mañana | Las de mañana |
| Próximos 7 días | Vencidas y desde hoy hasta dentro de 6 días |
| Sin fecha | Las que no tienen fecha |
| Todas | Todas |
| Fecha concreta | Las del día elegido en un calendario |

En «Todas» y «Sin fecha», muestra solo las completadas de los últimos 7 días, con un botón «Ver todas las completadas» que añade `completadas=todas` a la URL.

**Listado**
- Agrupado por fecha: Vencidas, Hoy, Mañana, fechas siguientes, Sin fecha y Completadas (plegada).
- Dentro de cada grupo, ordena por prioridad de alta a baja y luego por `position`.
- «Agrupar por» cambia los grupos a Prioridad (de alta a baja, cada uno ordenado por fecha) o Categoría (cada uno ordenado por prioridad y fecha, con «Sin categoría» al final). Los grupos vacíos no se muestran y Completadas sigue al final.
- Cada fila tiene casilla para completar, título, categoría, prioridad y fecha. Al pulsar la fila se abre la edición.
- Desmarcar la casilla devuelve la tarea a `todo`.

**Kanban**
- Tres columnas: Por hacer, En progreso y Hecho, con contador.
- Se arrastra entre columnas y dentro de ellas, con orden persistente.
- Cada tarjeta tiene además un menú «Mover a…», para no depender del arrastre.

**Crear y editar**
- Un único formulario para ambos casos. Solo el título es obligatorio.
- Atajos de fecha: Hoy, Mañana, Sin fecha y calendario. Al crear, la fecha predeterminada es la del filtro si corresponde a un solo día. En los demás filtros es hoy, salvo «Sin fecha», que no asigna ninguna.
- Las subtareas se añaden, marcan, renombran y quitan en el formulario, y se guardan con la tarea. El listado y el kanban muestran el progreso (`2/5`).
- Eliminar está dentro del formulario de edición y pide confirmación.

**Tareas de otros servicios**
- Aparecen mezcladas con las manuales y se pueden editar, mover, completar y eliminar igual.
- Llevan una etiqueta discreta con su origen. Si tienen `externalUrl`, el formulario muestra «Abrir en <origen>».
- El filtro de origen solo aparece si existe alguna tarea que no sea manual.
- La página se actualiza al recuperar el foco y cada 60 segundos mientras está visible, salvo si hay un formulario abierto o un arrastre en curso.

### Categorías (`/categorias`)

Lista con color, nombre y número de tareas. Permite crear, editar y eliminar. La confirmación de borrado avisa de que las tareas no se eliminan.

## 7. Diseño

Diseña primero a 375 px y luego amplía. El móvil es una experiencia propia, no el escritorio encogido.

**Móvil (menos de 768 px)**
- Barra inferior fija con Tareas, botón central «+» y Categorías.
- Kanban con una sola columna visible y un selector arriba (Por hacer, En progreso, Hecho) con contadores. El cambio de estado se hace con «Mover a…» y el reordenamiento, arrastrando desde un asa.
- El formulario se abre como panel inferior, y el botón de guardar sigue visible con el teclado abierto.
- Los filtros de fecha son chips con desplazamiento horizontal. Categoría, prioridad y origen van en un panel de filtros, con indicador si hay alguno activo.
- Zonas táctiles de al menos 44 × 44 px y texto de campos de al menos 16 px, para evitar el zoom automático de iOS.
- Respeta `env(safe-area-inset-*)` y usa `dvh` en lugar de `vh`.
- La página nunca se desplaza en horizontal.
- Incluye manifest e iconos para añadirla a la pantalla de inicio. Sin service worker.

**Escritorio (desde 768 px)**
- Cabecera compacta con navegación, selector de vista y botón «Nueva tarea».
- Kanban con las tres columnas a la vista. Listado centrado, con ancho máximo cercano a 800 px.
- El formulario se abre como diálogo.
- Atajos: `N` para nueva tarea y `/` para buscar, desactivados mientras se escribe en un campo.

**Estilo**
- Sobrio y cálido: fondos neutros, un solo color de acento, bordes suaves, sombras mínimas y mucho aire. Sin degradados ni decoración.
- El título de la tarea es lo más visible. Los metadatos van más pequeños y tenues.
- El color de categoría aparece como un punto junto al nombre, no como fondo de toda la tarjeta.
- La prioridad se indica con icono y texto, nunca solo con color. La media se muestra discreta.
- Modo claro y oscuro según el sistema, con los colores definidos como variables CSS.
- Transiciones de 150 a 200 ms, respetando `prefers-reduced-motion`.
- Estados vacíos con una frase corta y un botón para crear.
- Contraste WCAG AA, foco visible, etiquetas en los campos y uso completo con teclado.

## 8. Convenciones

- Código, carpetas y base de datos en inglés. Textos visibles y rutas en español.
- Archivos en `kebab-case`, componentes y tipos en `PascalCase`. Sin `any`.
- Cada Server Action valida con Zod, llama a un caso de uso, revalida la ruta y devuelve `{ ok: true, data }` o `{ ok: false, error }`. Sin reglas de negocio.
- Los errores de dominio se traducen a mensajes claros en español. Los inesperados se registran en el servidor y muestran un mensaje genérico.
- Completar y mover usan actualización optimista. Si falla, se revierte y se avisa.
- Usa `"use client"` solo donde haya interacción.
- Las páginas que leen la BD se renderizan en cada petición. `pnpm build` debe funcionar sin base de datos disponible.
- No crees abstracciones para necesidades futuras.

## 9. Integración con otros servicios

Los demás servicios **nunca escriben directamente en las tablas**. Usan la API, que guarda en la misma base de datos y aplica las mismas validaciones, orden y fechas. Así, el esquema puede cambiar sin romperlos.

| Método y ruta | Función |
|---|---|
| `POST /api/v1/tasks` | Crear una tarea |
| `GET /api/v1/tasks` | Listar, con filtros `externalId`, `status` y `updatedSince` |
| `GET /api/v1/tasks/{id}` | Consultar una |
| `PATCH /api/v1/tasks/{id}` | Actualizar solo los campos enviados |
| `DELETE /api/v1/tasks/{id}` | Eliminar |
| `GET /api/v1/categories` | Listar categorías, para conocer sus `id` |
| `GET /api/v1/eventos` | Solo el calendario: tareas de todos los orígenes por rango, o sin fecha |
| `PATCH /api/v1/tareas/{id}/planificacion` | Solo el calendario: día, hora, duración y completada |

Ejemplo:

```http
POST /api/v1/tasks
Authorization: Bearer <clave>
Content-Type: application/json

{
  "externalId": "proyecto-12-tarea-45",
  "externalUrl": "https://proyectos.example.com/12/tareas/45",
  "title": "Preparar propuesta",
  "priority": "high",
  "dueDate": "2027-01-15"
}
```

Reglas:
- Cada servicio tiene su propia clave en `API_KEYS`. El `source` se deduce de la clave y se ignora si llega en el cuerpo. `manual` y `calendario` están reservados: la clave `calendario` solo sirve en las rutas del calendario.
- Un servicio solo ve y modifica sus propias tareas. Las ajenas responden `404`.
- `title` y `externalId` son obligatorios al crear. `source` y `externalId` no se pueden modificar.
- **Crear es idempotente:** repetir un `externalId` devuelve la tarea existente con `200`, sin duplicarla ni cambiarla. Una creación nueva devuelve `201`. Debe cumplirse también con peticiones simultáneas, apoyándose en la restricción única.
- Un `PATCH` con `null` vacía un campo opcional. Un campo ausente no se toca.
- Si la interfaz y un servicio modifican el mismo campo, prevalece el último cambio.
- Para reflejar cambios hechos aquí, el servicio consulta `updatedSince` periódicamente. Las eliminadas no salen en esa lista: responden `404` al consultarlas por `id`.
- Los listados usan paginación por cursor, con un máximo de 100 elementos, ordenados por `updatedAt` e `id`.
- Los errores tienen la forma `{ "error": { "code", "message", "fields"? } }`, con `400`, `401`, `404`, `409` o `500`, sin detalles internos.
- Las claves se comparan en tiempo constante y nunca se registran en logs. No habilites CORS: la API se llama de servidor a servidor.
- Las subtareas no forman parte de la API v1.
- El contrato se documenta en `docs/api.md`, con ejemplos de `curl`. Un cambio incompatible exige `/api/v2`.

## 10. Seguridad sin login

La clave protege la API, no la interfaz: cualquiera que abra la app puede leer y borrar todo. Por eso:
- `pnpm dev` y `pnpm start` escuchan en `127.0.0.1`.
- `pnpm dev:lan` escucha en `0.0.0.0`, para probar desde el móvil en una red de confianza. Configura `allowedDevOrigins` si la versión de Next.js lo requiere.
- El README debe advertir que no se publique en internet sin protección delante, como una VPN tipo Tailscale o un proxy con contraseña. Si otro servicio corre en un servidor distinto, debe conectarse por esa misma red privada.

## 11. Comandos

| Comando | Función |
|---|---|
| `pnpm dev` / `pnpm dev:lan` | Desarrollo local / accesible en la red |
| `pnpm build` / `pnpm start` | Compilar / ejecutar en producción |
| `pnpm db:up` / `pnpm db:down` | Levantar / detener Postgres |
| `pnpm db:generate` / `pnpm db:migrate` / `pnpm db:seed` | Generar migración / aplicarla / sembrar |
| `pnpm lint` / `pnpm typecheck` / `pnpm arch` | Lint / tipos / reglas de capas |
| `pnpm test` / `pnpm test:integration` / `pnpm test:e2e` | Unitarias / integración / e2e |

Las pruebas de integración y e2e usan una base de datos separada, nunca la de desarrollo.

## 12. Plan de trabajo

Trabaja en orden. Al cerrar cada fase, ejecuta lint, tipos, arquitectura y las pruebas existentes, corrige lo que falle y marca la casilla. Continúa sin pedir permiso entre fases y pregunta solo si algo bloquea o contradice este archivo.

- [x] **Fase 1. Base.** Proyecto Next.js, herramientas, Docker Compose, variables de entorno y scripts. Si el generador rechaza la carpeta porque ya contiene este archivo, genera el proyecto en una carpeta temporal y muévelo. **No sobrescribas este `CLAUDE.md`.**
- [x] **Fase 2. Dominio y aplicación.** Entidades, puertos y casos de uso de ambos módulos, con pruebas unitarias sobre repositorios en memoria.
- [x] **Fase 3. Persistencia.** Esquemas, migraciones, repositorios, semilla y pruebas de integración con Postgres real.
- [x] **Fase 4. Listado.** Layout adaptable, Server Actions, formulario, filtros y vista de listado.
- [x] **Fase 5. Categorías.** Pantalla completa de gestión.
- [x] **Fase 6. Kanban.** Columnas, arrastre, «Mover a…» y orden persistente.
- [x] **Fase 7. API.** Autenticación por clave, endpoints, etiqueta y filtro de origen, actualización automática, pruebas de integración y `docs/api.md`.
- [x] **Fase 8. Pulido.** Modo oscuro, estados vacíos, carga y error, accesibilidad, manifest, e2e y README.

## 13. Terminado cuando

- [x] Desde un clon limpio, los pasos del README dejan la app funcionando.
- [x] Se puede crear una tarea escribiendo solo el título.
- [x] Un cambio hecho en una vista aparece en la otra.
- [x] El orden y el estado del kanban se conservan al recargar.
- [x] Una tarea con fecha de hoy sigue en hoy a las 23:30 en `APP_TIMEZONE`.
- [x] Una tarea creada por la API aparece en ambas vistas con su origen, sin recargar a mano.
- [x] Enviar dos veces el mismo `externalId`, incluso a la vez, deja una sola tarea.
- [x] Sin clave válida la API responde `401`, y un servicio no accede a tareas ajenas.
- [x] Eliminar una categoría conserva sus tareas.
- [x] Revisado con capturas a 375, 768 y 1280 px, en claro y oscuro, sin desbordes horizontales.
- [x] Los e2e cubren crear, editar, completar, mover y eliminar, en tamaño móvil y de escritorio.
- [x] Pasan `lint`, `typecheck`, `arch`, `build` y todas las pruebas.
