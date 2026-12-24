import type { Metadata } from 'next';
import { habits } from '@/composition/container';
import { parseRangeParam } from '@/modules/habits/ui/labels';
import { ProgressScreen } from '@/modules/habits/ui/progress-screen';

export const metadata: Metadata = { title: 'Progreso de hábitos · Mis Tareas' };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function HabitsProgressPage({ searchParams }: { searchParams: SearchParams }) {
  const range = parseRangeParam((await searchParams).rango);
  return <ProgressScreen progress={await habits.progress(range)} />;
}
