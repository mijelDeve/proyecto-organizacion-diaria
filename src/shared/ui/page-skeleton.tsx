/** Esqueleto de carga: misma estructura que la página, sin contenido. */
export function PageSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-[800px] px-4 pt-4 md:px-6 md:pt-8"
    >
      <span className="sr-only">Cargando…</span>
      <div className="bg-muted mb-2 h-7 w-32 animate-pulse rounded-md" />
      <div className="bg-muted mb-6 h-4 w-20 animate-pulse rounded-md" />
      <div className="mb-8 flex gap-2 overflow-hidden">
        {[64, 80, 128, 88, 72].map((width) => (
          <div
            key={width}
            className="bg-muted h-9 shrink-0 animate-pulse rounded-full"
            style={{ width }}
          />
        ))}
      </div>
      <div className="flex flex-col gap-5">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-start gap-3 px-2">
            <div className="bg-muted size-5 shrink-0 animate-pulse rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <div
                className="bg-muted h-4 animate-pulse rounded-md"
                style={{ width: `${70 - i * 7}%` }}
              />
              <div className="bg-muted h-3 w-24 animate-pulse rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
