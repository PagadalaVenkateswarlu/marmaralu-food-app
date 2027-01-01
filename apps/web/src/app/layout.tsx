import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import './globals.css';
import '../styles/design-system.css';
import { AppProviders } from '../auth/app-providers';
import { PwaRegister } from '../components/pwa-register';

export const metadata: Metadata = {
  title: 'Maramaralu Business Suite',
  description: 'Choose a local store, place orders and manage your business.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/icon-192.svg',
    apple: '/icons/icon-192.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#0f766e',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="te">
      <body>
        <PwaRegister />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
