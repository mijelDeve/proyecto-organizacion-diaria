import type { Metadata } from 'next';
import { habits } from '@/composition/container';
import { HabitsScreen } from '@/modules/habits/ui/habits-screen';
import { parseWeekParam } from '@/modules/habits/ui/labels';

export const metadata: Metadata = { title: 'Hábitos · Mis Tareas' };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function HabitsPage({ searchParams }: { searchParams: SearchParams }) {
  const week = parseWeekParam((await searchParams).semana);
  return <HabitsScreen week={await habits.week({ week })} />;
}
