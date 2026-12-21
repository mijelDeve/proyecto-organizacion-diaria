import Link from 'next/link';
import { Button } from '@/shared/ui/components/button';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">Página no encontrada</h1>
      <p className="text-muted-foreground">La dirección no existe.</p>
      <Button asChild className="h-11">
        <Link href="/">Ir a mis tareas</Link>
      </Button>
    </main>
  );
}
