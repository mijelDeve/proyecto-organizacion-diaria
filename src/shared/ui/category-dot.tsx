import { cn } from './utils';

const KNOWN = new Set(['gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet']);

/** Punto de color de una categoría (las variables `--cat-*` están en globals.css). */
export function CategoryDot({ color, className }: { color: string; className?: string }) {
  const key = KNOWN.has(color) ? color : 'gray';
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2.5 shrink-0 rounded-full', className)}
      style={{ backgroundColor: `var(--cat-${key})` }}
    />
  );
}
