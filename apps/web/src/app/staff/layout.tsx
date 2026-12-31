import type { ReactNode } from 'react';

import { requireProtectedArea } from '../../auth/server-access';

export const dynamic = 'force-dynamic';

export default async function StaffLayout({ children }: { children: ReactNode }) {
  await requireProtectedArea('staff');
  return children;
}
