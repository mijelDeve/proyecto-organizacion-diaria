import type { MetadataRoute } from 'next';

// Para añadirla a la pantalla de inicio. Sin service worker (no hay modo offline).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Mis Tareas',
    short_name: 'Tareas',
    description: 'Tus tareas del día, en un solo lugar.',
    lang: 'es',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fbfaf8',
    theme_color: '#fbfaf8',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [{ name: 'Nueva tarea', url: '/?nueva=1' }],
  };
}
