import { instantIn, type CalendarDate } from '@/shared/domain/calendar-date';
import { taskDay, type Task } from '../domain/task';
import { MANUAL_SOURCE } from '../domain/task-source';

/** Una tarea como la recibe el calendario. Los nombres son los de su contrato (docs/api.md). */
export type CalendarEvent = {
  id: string;
  origen: 'mis-tareas';
  tipo: 'tarea';
  titulo: string;
  todoElDia: boolean;
  /** Un día si es de todo el día; un instante UTC si tiene hora; `null` si no tiene día. */
  inicio: string | null;
  fin: string | null;
  zonaHoraria: string;
  estado: 'por_hacer' | 'en_progreso' | 'hecha';
  proyecto?: { id: string; nombre: string; color: string };
  /** Relativo: el calendario ya conoce la dirección de esta aplicación. */
  enlace: string;
  /** Solo en tareas de otro servicio: la fecha que él les puso. */
  fechaLimite?: CalendarDate;
  modificadoEn: string;
};

const STATUS = { todo: 'por_hacer', in_progress: 'en_progreso', done: 'hecha' } as const;
const ID_PREFIX = 'tarea-';
const NEUTRAL_COLOR = '#64748b';

export const taskIdOf = (eventId: string) =>
  eventId.startsWith(ID_PREFIX) ? eventId.slice(ID_PREFIX.length) : '';

function span(task: Task, timeZone: string) {
  const day = taskDay(task);
  if (day === null || task.startTime === null || task.durationMinutes === null)
    return { todoElDia: true, inicio: day, fin: day };
  const [hours, minutes] = task.startTime.split(':').map(Number) as [number, number];
  const start = instantIn(day, hours * 60 + minutes, timeZone);
  return {
    todoElDia: false,
    inicio: start.toISOString(),
    fin: new Date(start.getTime() + task.durationMinutes * 60_000).toISOString(),
  };
}

export function toCalendarEvent(task: Task, timeZone: string): CalendarEvent {
  return {
    id: `${ID_PREFIX}${task.id}`,
    origen: 'mis-tareas',
    tipo: 'tarea',
    titulo: task.title,
    ...span(task, timeZone),
    zonaHoraria: timeZone,
    estado: STATUS[task.status],
    ...(task.sourceGroup !== null && {
      proyecto: {
        id: task.sourceGroupId ?? `${task.source}:${task.sourceGroup}`,
        nombre: task.sourceGroup,
        color: task.sourceGroupColor ?? NEUTRAL_COLOR,
      },
    }),
    enlace: `/?tarea=${task.id}`,
    ...(task.source !== MANUAL_SOURCE && task.dueDate !== null && { fechaLimite: task.dueDate }),
    modificadoEn: task.updatedAt.toISOString(),
  };
}
