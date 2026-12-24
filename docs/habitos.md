# Hábitos

Ampliación pedida después de la especificación inicial. `CLAUDE.md` excluye la recurrencia **de tareas**, así que los hábitos no son tareas repetidas: forman un módulo propio (`src/modules/habits`) con sus propias tablas. No tocan las tareas, el kanban ni la API v1.

## Qué es un hábito

- Tiene un nombre (de 1 a 60 caracteres) y los días de la semana en que toca (al menos uno; por defecto, todos).
- Cada día se marca como hecho o no. No hay cantidades ni objetivos.
- **Pausar** lo oculta de «Hoy» y de la semana, pero conserva su historial. **Eliminar** borra también el historial y pide confirmación.
- El orden se cambia con «Subir» y «Bajar» en el formulario de edición.

## Reglas

- La semana va de **lunes a domingo**.
- Solo se marcan días que tocan, de hoy hacia atrás: se pueden corregir días pasados, nunca marcar los futuros.
- Antes del día en que se creó, el hábito no toca.
- Marcar es idempotente: marcar dos veces deja un solo registro.
- «Hoy» se calcula en el servidor con `APP_TIMEZONE`.
- **Racha**: días programados seguidos que se cumplieron, contando hacia atrás desde hoy. Los días que no tocan se saltan. Hoy sin hacer todavía no la rompe.
- En la cuadrícula, «3/4» son los días cumplidos sobre los programados **hasta hoy**. El resumen de la semana suma todos los hábitos.

## Pantalla (`/habitos`)

- **Hoy**: los hábitos que tocan hoy, con casilla, racha y el progreso del día («2 de 5 hechos»).
- **Semana**: cuadrícula de hábitos × días. Cada día se muestra como hecho (check), pendiente (círculo, se puede pulsar), no toca (guion) o futuro (círculo punteado).
- La semana mostrada va en la URL: `?semana=YYYY-MM-DD`, con cualquier día de esa semana. Un valor inválido o futuro muestra la semana actual.
- **Pausados**: sección plegada al final.
- Marcar es optimista: si falla, se revierte y aparece un aviso.
- En escritorio, `N` abre un hábito nuevo.
- A menos de 360 px de ancho, las celdas bajan de 44 a 40 px para que quepan los 7 días sin desplazamiento horizontal.

## Progreso (`/habitos/progreso`)

Pestaña «Progreso», junto a «Seguimiento». El periodo va en la URL: `?rango=30|90|365` (por defecto, 30 días).

- **Cumplimiento**: días cumplidos sobre días programados de todos los hábitos activos, comparado con el periodo anterior de igual duración (en puntos).
- **Días perfectos**: días en que tocaba algo y se cumplió todo.
- **Mejor racha ahora**: la racha actual más larga y de qué hábito es.
- **Por semana**: barras de cumplimiento por semana (de lunes a domingo). Al pasar, tocar o moverse con las flechas se lee el valor; «Ver como tabla» muestra los datos.
- **Por día de la semana**: cumplimiento de lunes a domingo, con el día que más cuesta y el que mejor va.
- **Cada hábito**: cumplimiento del periodo, racha actual, mejor racha de todo su historial y un mapa de las últimas 13 semanas (hecho, no hecho, pendiente hoy, no toca).

Hoy sin hacer todavía no cuenta como fallado. Los hábitos pausados no aparecen.

## Base de datos

- `habits`: `weekdays` es una máscara de bits `smallint` (el bit `n` es el día `n`, 0 = domingo), con `CHECK` entre 1 y 127. `paused_at` es `null` si está activo.
- `habit_checks`: clave primaria (`habit_id`, `date`), con `ON DELETE CASCADE` hacia `habits`. Que exista la fila es que se hizo ese día.
- La migración es `drizzle/0002_habits.sql`. El contenedor la aplica solo al arrancar.

## Fuera de alcance

Recordatorios, notificaciones, cantidades u objetivos, frecuencias tipo «3 veces por semana», API externa para hábitos y vínculo con tareas.
