'use client';

import { Button } from '@/shared/ui/components/button';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">Algo salió mal</h1>
      <p className="text-muted-foreground">No pudimos cargar esta página. Inténtalo de nuevo.</p>
      <Button onClick={reset}>Reintentar</Button>
    </main>
  );
}
