import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import './globals.css';
import '../styles/design-system.css';
import { AppProviders } from '../auth/app-providers';

export const metadata: Metadata = {
  title: 'Sri Lakshmi Mudi Mill',
  description: 'Sri Lakshmi Mudi Mill customer ordering and shop management',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="te">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
