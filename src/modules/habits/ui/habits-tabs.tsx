import Link from 'next/link';
import { cn } from '@/shared/ui/utils';

const TABS = [
  { href: '/habitos', label: 'Seguimiento', value: 'tracking' },
  { href: '/habitos/progreso', label: 'Progreso', value: 'progress' },
] as const;

/** Cambia entre marcar los hábitos y ver su progreso. */
export function HabitsTabs({ current }: { current: (typeof TABS)[number]['value'] }) {
  return (
    <nav aria-label="Vistas de hábitos" className="bg-secondary inline-flex rounded-lg p-1">
      {TABS.map((tab) => (
        <Link
          key={tab.value}
          href={tab.href}
          aria-current={current === tab.value ? 'page' : undefined}
          className={cn(
            'text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors duration-150 md:min-h-9',
            current === tab.value && 'bg-card text-foreground shadow-sm',
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
