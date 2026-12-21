import type { Metadata, Viewport } from 'next';
import { Toaster } from '@/shared/ui/components/sonner';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mis Tareas',
  description: 'Tus tareas del día, en un solo lugar.',
  applicationName: 'Mis Tareas',
  appleWebApp: { capable: true, title: 'Mis Tareas', statusBarStyle: 'default' },
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Android: el teclado reduce el viewport y el panel inferior queda por encima de él
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfaf8' },
    { media: '(prefers-color-scheme: dark)', color: '#1c1a18' },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
