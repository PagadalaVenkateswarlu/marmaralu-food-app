import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import { createWebSupabaseServerClient } from '../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function UpdatePasswordLayout({ children }: { children: ReactNode }) {
  const supabase = await createWebSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) redirect('/auth');
  return children;
}
