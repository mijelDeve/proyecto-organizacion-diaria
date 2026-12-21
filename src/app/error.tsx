'use client';

import { useEffect } from 'react';
import { Button } from '@/shared/ui/components/button';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">Algo salió mal</h1>
      <p className="text-muted-foreground">
        No pudimos cargar esta página. Comprueba que la base de datos esté en marcha e inténtalo de
        nuevo.
      </p>
      <Button onClick={reset} className="h-11">
        Reintentar
      </Button>
    </main>
  );
}
