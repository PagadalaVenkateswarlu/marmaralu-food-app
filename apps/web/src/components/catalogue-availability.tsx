import { StatusBadge } from './ui/status-badge';

import type { ProductAvailability } from '@maramaralu/domain';

export function CatalogueAvailability({
  availability,
  labels,
}: {
  availability: ProductAvailability;
  labels: {
    available: string;
    lowStock: string;
    outOfStock: string;
    untracked: string;
    unknown: string;
  };
}) {
  const status = {
    available: { label: labels.available, tone: 'success' as const },
    low_stock: { label: labels.lowStock, tone: 'warning' as const },
    out_of_stock: { label: labels.outOfStock, tone: 'danger' as const },
    untracked: { label: labels.untracked, tone: 'neutral' as const },
    unknown: { label: labels.unknown, tone: 'neutral' as const },
  }[availability];
  return <StatusBadge label={status.label} tone={status.tone} />;
}
