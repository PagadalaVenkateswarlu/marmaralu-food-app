import type { ReactNode } from 'react';

import { requireShopPermission } from '../../../auth/server-access';

export default async function StaffInventoryLayout({ children }: { children: ReactNode }) {
  await requireShopPermission(['view_inventory', 'manage_inventory']);
  return children;
}
