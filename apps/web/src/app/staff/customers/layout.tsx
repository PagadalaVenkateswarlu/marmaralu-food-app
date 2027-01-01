import type { ReactNode } from 'react';

import { requireShopPermission } from '../../../auth/server-access';

export default async function StaffCustomersLayout({ children }: { children: ReactNode }) {
  await requireShopPermission(['view_customers', 'manage_customers']);
  return children;
}
