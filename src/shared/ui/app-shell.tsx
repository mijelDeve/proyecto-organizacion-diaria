import { FolderIcon, ListTodoIcon, RepeatIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SystemSwitcher } from './system-switcher';
import { cn } from './utils';

type Section = 'tasks' | 'habits' | 'categories';

type AppShellProps = {
  current: Section;
  /** Escritorio: controles a la derecha de la cabecera (p. ej. el selector de vista). */
  headerActions?: ReactNode;
  /** Escritorio: acción principal de la pantalla (p. ej. «Nueva tarea»). */
  primaryAction: ReactNode;
  /** Móvil: botón central «+» de la barra inferior. */
  fabAction: ReactNode;
  children: ReactNode;
};

const NAV: { section: Section; href: string; label: string; icon: typeof ListTodoIcon }[] = [
  { section: 'tasks', href: '/', label: 'Tareas', icon: ListTodoIcon },
  { section: 'habits', href: '/habitos', label: 'Hábitos', icon: RepeatIcon },
  { section: 'categories', href: '/categorias', label: 'Categorías', icon: FolderIcon },
];

export function AppShell({
  current,
  headerActions,
  primaryAction,
  fabAction,
  children,
}: AppShellProps) {
  const [tasksNav, habitsNav, categoriesNav] = NAV;
  return (
    <div className="min-h-dvh pr-[env(safe-area-inset-right)] pb-[calc(4rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] md:pb-0">
      <a
        href="#contenido"
        className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>

      <header className="bg-background/95 sticky top-0 z-30 hidden border-b backdrop-blur md:block">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-6">
          <Link href="/" className="font-semibold tracking-tight">
            Mis Tareas
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1">
            {NAV.map(({ section, href, label }) => (
              <Link
                key={section}
                href={href}
                aria-current={current === section ? 'page' : undefined}
                className={cn(
                  'text-muted-foreground hover:text-foreground rounded-md px-3 py-2 text-sm transition-colors',
                  current === section && 'text-foreground bg-secondary font-medium',
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {headerActions}
            {primaryAction}
            <SystemSwitcher />
          </div>
        </div>
      </header>

      <div id="contenido" tabIndex={-1} className="outline-none">
        {children}
      </div>

      <nav
        aria-label="Principal"
        className="bg-background/95 fixed inset-x-0 bottom-0 z-30 border-t pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {[tasksNav!, habitsNav!, null, categoriesNav!].map((item) =>
            item === null ? (
              <div key="fab" className="flex justify-center">
                {fabAction}
              </div>
            ) : (
              <Link
                key={item.section}
                href={item.href}
                aria-current={current === item.section ? 'page' : undefined}
                className={cn(
                  'text-muted-foreground pressable flex h-full flex-col items-center justify-center gap-0.5 text-xs',
                  current === item.section && 'text-primary font-medium',
                )}
              >
                <item.icon className="size-5" aria-hidden />
                {item.label}
              </Link>
            ),
          )}
          <SystemSwitcher
            withLabel
            className="pressable size-full flex-col gap-0.5 rounded-none text-xs hover:bg-transparent"
          />
        </div>
      </nav>
    </div>
  );
}

/** Estilo del botón central «+» de la barra inferior. */
export const fabClassName =
  'bg-primary text-primary-foreground inline-flex size-12 items-center justify-center rounded-full shadow-md pressable';
