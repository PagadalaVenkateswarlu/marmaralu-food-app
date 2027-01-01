import type { ReactNode } from 'react';

import { requireShopPermission } from '../../../auth/server-access';

export default async function StaffOrdersLayout({ children }: { children: ReactNode }) {
  await requireShopPermission(['view_orders', 'manage_orders']);
  return children;
}
