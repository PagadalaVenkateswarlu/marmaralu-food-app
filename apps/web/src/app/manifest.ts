import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sri Lakshmi Mudi Mill',
    short_name: 'Mudi Mill',
    description: 'Browse products and request pickup orders.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f7f8f2',
    theme_color: '#176b45',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icons/icon-192.svg',
        sizes: '192x192',
        type: 'image/svg+xml',
      },
      {
        src: '/icons/icon-512.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
      },
    ],
  };
}
