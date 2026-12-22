# API v1 de Mis Tareas

API HTTP para que **otros servicios propios** (por ejemplo, el sistema de proyectos) creen, consulten, actualicen y eliminen sus tareas. Las tareas se guardan en la misma base de datos que las de la interfaz y aparecen junto a ellas, con una etiqueta de origen.

Los servicios **nunca escriben directamente en las tablas**: usan esta API, que aplica las mismas validaciones, el mismo orden y el mismo tratamiento de fechas que la interfaz. Así el esquema puede cambiar sin romperlos.

- Base: `http://<host>:3300/api/v1`
- Formato: JSON (`Content-Type: application/json`).
- Se llama **de servidor a servidor**. No hay CORS.
- Un cambio incompatible de este contrato exige `/api/v2`.

## Autenticación

Cada servicio tiene su propia clave en la variable `API_KEYS` del servidor, como pares `nombre:clave` separados por comas:

```bash
# Generar cada clave con: openssl rand -hex 32
API_KEYS=proyectos:3f1c…e9a2,compras:7b0d…41c8
```

- La clave se envía en la cabecera `Authorization: Bearer <clave>`.
- El **origen** (`source`) de las tareas se deduce de la clave. Si llega `source` en el cuerpo, se ignora.
- `manual` está reservado para las tareas creadas desde la interfaz.
- Si `API_KEYS` está vacía, la API está desactivada y todas las peticiones responden `401`.
- Un servicio **solo ve y modifica sus propias tareas**: las de otros orígenes responden `404`, como si no existieran.

Las claves se comparan en tiempo constante y nunca se registran en los logs.

## Tarea

```json
{
  "id": "5b6f0c1e-2f0b-4a53-9d8e-2b1f3c4d5e6f",
  "title": "Preparar propuesta",
  "description": null,
  "status": "todo",
  "priority": "high",
  "dueDate": "2027-01-15",
  "categoryId": null,
  "completedAt": null,
  "source": "proyectos",
  "externalId": "proyecto-12-tarea-45",
  "externalUrl": "https://proyectos.example.com/12/tareas/45",
  "sourceGroup": "Rediseño web",
  "createdAt": "2026-12-21T15:04:05.123Z",
  "updatedAt": "2026-12-21T15:04:05.123Z"
}
```

| Campo                    | Tipo                          | Reglas                                                                                                                                                                                                                   |
| ------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                     | UUID                          | Lo asigna Mis Tareas.                                                                                                                                                                                                    |
| `title`                  | texto                         | Obligatorio al crear. De 1 a 200 caracteres; se quitan los espacios sobrantes.                                                                                                                                           |
| `description`            | texto o `null`                | Máximo 2000 caracteres.                                                                                                                                                                                                  |
| `status`                 | `todo`, `in_progress`, `done` | Por defecto `todo`. Una tarea que cambia de estado va al inicio de la columna de destino.                                                                                                                                |
| `priority`               | `low`, `medium`, `high`       | Por defecto `medium`.                                                                                                                                                                                                    |
| `dueDate`                | `YYYY-MM-DD` o `null`         | Un día de calendario, no un instante.                                                                                                                                                                                    |
| `categoryId`             | UUID o `null`                 | Debe existir (ver `GET /categories`).                                                                                                                                                                                    |
| `completedAt`            | ISO 8601 o `null`             | Se asigna al pasar a `done` y vuelve a `null` al salir. Solo lectura.                                                                                                                                                    |
| `source`                 | texto                         | El nombre del servicio. Solo lectura.                                                                                                                                                                                    |
| `externalId`             | texto                         | Obligatorio al crear, máximo 200 caracteres. Único por servicio. No se puede modificar.                                                                                                                                  |
| `externalUrl`            | URL `http`/`https` o `null`   | Enlace al elemento original: la interfaz muestra «Abrir en &lt;origen&gt;».                                                                                                                                              |
| `sourceGroup`            | texto o `null`                | Grupo dentro del servicio, por ejemplo el nombre del proyecto. Máximo 80 caracteres. La interfaz lo muestra en la etiqueta de origen y permite filtrar por él. Se puede cambiar (por ejemplo, al renombrar el proyecto). |
| `createdAt`, `updatedAt` | ISO 8601                      | Solo lectura.                                                                                                                                                                                                            |

## Endpoints

| Método y ruta        | Función                                  | Respuesta correcta             |
| -------------------- | ---------------------------------------- | ------------------------------ |
| `POST /tasks`        | Crear una tarea (idempotente)            | `201` creada, `200` ya existía |
| `GET /tasks`         | Listar las tareas del servicio           | `200`                          |
| `GET /tasks/{id}`    | Consultar una tarea                      | `200`                          |
| `PATCH /tasks/{id}`  | Actualizar solo los campos enviados      | `200`                          |
| `DELETE /tasks/{id}` | Eliminar                                 | `204` sin cuerpo               |
| `GET /categories`    | Listar categorías, para conocer sus `id` | `200`                          |

Las respuestas correctas envuelven el resultado en `data`.

En los ejemplos:

```bash
API=http://localhost:3300/api/v1
KEY=<clave del servicio>
```

### Crear: `POST /tasks`

```bash
curl -sS -X POST "$API/tasks" \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "externalId": "proyecto-12-tarea-45",
    "externalUrl": "https://proyectos.example.com/12/tareas/45",
    "sourceGroup": "Rediseño web",
    "title": "Preparar propuesta",
    "priority": "high",
    "dueDate": "2027-01-15"
  }'
```

- `title` y `externalId` son obligatorios. El resto, opcional: `description`, `priority`, `status`, `dueDate`, `categoryId`, `externalUrl`, `sourceGroup`.
- **Idempotente**: si ya existe una tarea de este servicio con el mismo `externalId`, se devuelve la existente con `200`, **sin duplicarla ni cambiarla**. Una creación nueva devuelve `201`. También se cumple con peticiones simultáneas.
- La tarea nueva va al inicio de su columna.

```json
{ "data": { "id": "5b6f0c1e-…", "title": "Preparar propuesta", "source": "proyectos", "…": "…" } }
```

### Listar: `GET /tasks`

```bash
# Primera página
curl -sS "$API/tasks?limit=50" -H "Authorization: Bearer $KEY"

# Una tarea por su externalId
curl -sS "$API/tasks?externalId=proyecto-12-tarea-45" -H "Authorization: Bearer $KEY"

# Cambios desde la última sincronización
curl -sS -G "$API/tasks" -H "Authorization: Bearer $KEY" \
  --data-urlencode "updatedSince=2026-12-21T15:00:00.000Z"
```

| Parámetro      | Descripción                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------- |
| `externalId`   | Solo la tarea con ese `externalId`.                                                               |
| `status`       | `todo`, `in_progress` o `done`.                                                                   |
| `updatedSince` | Solo las modificadas desde ese instante (incluido), en ISO 8601 con zona: `2026-12-21T15:00:00Z`. |
| `limit`        | De 1 a 100. Por defecto, 100.                                                                     |
| `cursor`       | El `nextCursor` de la página anterior.                                                            |

Los resultados se ordenan por `updatedAt` y luego por `id`. La respuesta incluye `nextCursor`: si no es `null`, hay más páginas y se pide la siguiente con `cursor=<nextCursor>` y los mismos filtros.

```json
{
  "data": [{ "id": "…", "title": "…", "updatedAt": "2026-12-21T15:04:05.123Z", "…": "…" }],
  "nextCursor": "MjAyNi0xMi0yMVQxNTowNDowNS4xMjNafDViNmYwYzFlLTJmMGItNGE1My05ZDhlLTJiMWYzYzRkNWU2Zg"
}
```

**Sincronizar los cambios hechos en Mis Tareas** (cuando alguien completa o mueve la tarea desde la interfaz): consulta periódicamente `GET /tasks?updatedSince=<último updatedAt visto>` y recorre todas las páginas. Las tareas eliminadas no aparecen en esa lista: para detectarlas, consulta `GET /tasks/{id}`, que responde `404`.

### Consultar: `GET /tasks/{id}`

```bash
curl -sS "$API/tasks/5b6f0c1e-2f0b-4a53-9d8e-2b1f3c4d5e6f" -H "Authorization: Bearer $KEY"
```

### Actualizar: `PATCH /tasks/{id}`

```bash
curl -sS -X PATCH "$API/tasks/5b6f0c1e-2f0b-4a53-9d8e-2b1f3c4d5e6f" \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{ "status": "done", "dueDate": null }'
```

- Solo cambian los campos enviados. Un campo **ausente no se toca**; un campo con **`null` se vacía** (`description`, `dueDate`, `categoryId`, `externalUrl`, `sourceGroup`).
- `title`, `priority` y `status` no admiten `null`.
- `externalId` no se puede modificar: enviarlo responde `400`. `source` se ignora.
- Si la interfaz y el servicio modifican el mismo campo, **prevalece el último cambio**.

### Eliminar: `DELETE /tasks/{id}`

```bash
curl -sS -X DELETE "$API/tasks/5b6f0c1e-2f0b-4a53-9d8e-2b1f3c4d5e6f" -H "Authorization: Bearer $KEY"
```

Responde `204` sin cuerpo. Después, `GET /tasks/{id}` responde `404`.

### Categorías: `GET /categories`

```bash
curl -sS "$API/categories" -H "Authorization: Bearer $KEY"
```

```json
{ "data": [{ "id": "9e75ae0c-…", "name": "Trabajo", "color": "blue" }] }
```

Las categorías se gestionan desde la interfaz. Si se elimina una categoría, sus tareas se conservan con `categoryId: null`.

## Errores

Todos los errores tienen la misma forma, sin detalles internos:

```json
{
  "error": {
    "code": "invalid_request",
    "message": "La petición no es válida.",
    "fields": { "externalId": "Debe ser un texto." }
  }
}
```

| Estado | `code`            | Cuándo                                                                         |
| ------ | ----------------- | ------------------------------------------------------------------------------ |
| `400`  | `invalid_request` | JSON mal formado o datos inválidos. `fields` indica el problema de cada campo. |
| `401`  | `unauthorized`    | Sin clave, clave no válida o API desactivada.                                  |
| `404`  | `not_found`       | La tarea no existe, fue eliminada o pertenece a otro servicio.                 |
| `409`  | `conflict`        | Conflicto con el estado actual.                                                |
| `500`  | `internal`        | Error inesperado; se registra en el servidor.                                  |

## Red y seguridad

La clave protege la API, no la interfaz: Mis Tareas no tiene login. Si el servicio corre en otro servidor, conéctalo por la misma red privada que protege la aplicación (por ejemplo, Tailscale), nunca por internet abierto. Ver la sección de seguridad del [README](../README.md).
