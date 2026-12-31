import Image from 'next/image';
import type { ReactNode } from 'react';

export interface ProductCardProps {
  name: string;
  description?: string;
  priceLabel: string;
  image?: {
    src: string;
    alt: string;
  };
  imagePlaceholderAlt: string;
  imagePlaceholderCaption: string;
  status?: ReactNode;
}

export function ProductCard({
  name,
  description,
  priceLabel,
  image,
  imagePlaceholderAlt,
  imagePlaceholderCaption,
  status,
}: ProductCardProps) {
  return (
    <article className="ds-product-card">
      <div className="ds-product-image">
        <Image
          src={image?.src ?? '/images/puffed-rice-placeholder.svg'}
          alt={image?.alt ?? imagePlaceholderAlt}
          fill
          sizes="(max-width: 36rem) 100vw, 22rem"
          unoptimized
        />
        {!image ? <span className="ds-image-caption">{imagePlaceholderCaption}</span> : null}
      </div>
      <div className="ds-product-content">
        <div>
          <h3>{name}</h3>
          {description ? <p className="ds-muted">{description}</p> : null}
        </div>
        <p className="ds-product-price">{priceLabel}</p>
        {status}
      </div>
    </article>
  );
}
