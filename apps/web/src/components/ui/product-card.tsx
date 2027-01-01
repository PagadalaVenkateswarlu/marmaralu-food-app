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
        {image ? (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="(max-width: 36rem) 100vw, 22rem"
            unoptimized
          />
        ) : (
          <div className="ds-photo-placeholder" role="img" aria-label={imagePlaceholderAlt}>
            <span className="ds-photo-placeholder__icon" aria-hidden="true" />
            <span>{imagePlaceholderCaption}</span>
          </div>
        )}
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
