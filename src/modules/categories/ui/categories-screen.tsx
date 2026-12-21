'use client';

import { ChevronRightIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell, fabClassName } from '@/shared/ui/app-shell';
import { CategoryDot } from '@/shared/ui/category-dot';
import { Button } from '@/shared/ui/components/button';
import type { CategoryView } from '../application/category-view';
import { CategoryFormSheet, type CategoryFormTarget } from './category-form';
import { taskCountLabel } from './labels';

type CategoriesScreenProps = {
  categories: CategoryView[];
  /** Número de tareas por id de categoría (lo calcula el módulo de tareas). */
  taskCounts: Record<string, number>;
};

export function CategoriesScreen({ categories, taskCounts }: CategoriesScreenProps) {
  const [target, setTarget] = useState<CategoryFormTarget | null>(null);
  const openCreate = () => setTarget({ mode: 'create' });

  return (
    <AppShell
      current="categories"
      primaryAction={
        <Button asChild className="h-9">
          <Link href="/?nueva=1">
            <PlusIcon aria-hidden />
            Nueva tarea
          </Link>
        </Button>
      }
      fabAction={
        <Link href="/?nueva=1" className={fabClassName} aria-label="Nueva tarea">
          <PlusIcon className="size-6" aria-hidden />
        </Link>
      }
    >
      <main className="mx-auto w-full max-w-[800px] px-4 pt-4 pb-8 md:px-6 md:pt-8">
        <div className="mb-6 flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Categorías</h1>
          <Button variant="outline" className="ml-auto h-11 md:h-9" onClick={openCreate}>
            <PlusIcon aria-hidden />
            Nueva categoría
          </Button>
        </div>

        {categories.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-14 text-center">
            <p className="text-muted-foreground">Aún no tienes categorías.</p>
            <Button onClick={openCreate} className="h-11">
              <PlusIcon aria-hidden />
              Crear categoría
            </Button>
          </div>
        ) : (
          <ul className="bg-card divide-y rounded-xl border">
            {categories.map((category) => {
              const count = taskCounts[category.id] ?? 0;
              return (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => setTarget({ mode: 'edit', category, taskCount: count })}
                    className="hover:bg-accent/50 flex min-h-14 w-full items-center gap-3 px-4 text-left transition-colors duration-150 first:rounded-t-xl last:rounded-b-xl"
                  >
                    <CategoryDot color={category.color} className="size-3" />
                    <span className="min-w-0 flex-1 truncate font-medium">{category.name}</span>
                    <span className="text-muted-foreground text-sm">{taskCountLabel(count)}</span>
                    <ChevronRightIcon className="text-muted-foreground size-4" aria-hidden />
                    <span className="sr-only">Editar</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <CategoryFormSheet target={target} onClose={() => setTarget(null)} />
    </AppShell>
  );
}
