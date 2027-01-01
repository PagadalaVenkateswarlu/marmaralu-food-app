import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ productId: string }>;
}): Promise<Metadata> {
  const { productId } = await params;
  return {
    title: 'Product | Maramaralu Business Suite',
    description: 'View product details, availability and pickup options.',
    alternates: {
      canonical: `/products/${encodeURIComponent(productId)}`,
    },
    openGraph: {
      title: 'Product | Maramaralu Business Suite',
      description: 'View product details, availability and pickup options.',
      type: 'website',
    },
  };
}

export default function ProductLayout({ children }: { children: ReactNode }) {
  return children;
}
