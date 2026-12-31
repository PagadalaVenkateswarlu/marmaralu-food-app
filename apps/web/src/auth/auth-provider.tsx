'use client';

import type { User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { getAuthAccessSnapshot } from '@maramaralu/supabase';
import type { AuthAccessSnapshot, Database } from '@maramaralu/supabase';
import type { SupabaseClient } from '@supabase/supabase-js';

import { createWebSupabaseBrowserClient } from '../lib/supabase/client';

type AuthStatus = 'loading' | 'anonymous' | 'authenticated' | 'unconfigured' | 'error';

interface AuthContextValue extends AuthAccessSnapshot {
  user: User | null;
  status: AuthStatus;
  error: string | null;
  client: SupabaseClient<Database> | null;
  refresh(): Promise<void>;
}

const emptyAccess: AuthAccessSnapshot = {
  profile: null,
  role: 'customer',
  memberships: [],
  pendingMemberships: [],
};

const AuthContext = createContext<AuthContextValue | null>(null);

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Authentication could not be completed.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [client, setClient] = useState<SupabaseClient<Database> | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<AuthAccessSnapshot>(emptyAccess);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  const loadAccess = useCallback(
    async (supabase: SupabaseClient<Database>, nextUser: User | null) => {
      if (!nextUser) {
        setUser(null);
        setAccess(emptyAccess);
        setStatus('anonymous');
        setError(null);
        return;
      }

      setUser(nextUser);
      setStatus('loading');
      try {
        const snapshot = await getAuthAccessSnapshot(supabase, nextUser.id);
        setAccess(snapshot);
        setStatus('authenticated');
        setError(null);
      } catch (loadError) {
        setAccess(emptyAccess);
        setStatus('error');
        setError(messageOf(loadError));
        throw loadError;
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    let requestId = 0;
    let supabase: SupabaseClient<Database>;

    try {
      supabase = createWebSupabaseBrowserClient();
      setClient(supabase);
    } catch (configurationError) {
      setStatus('unconfigured');
      setError(messageOf(configurationError));
      return;
    }

    const subscription = supabase.auth.onAuthStateChange((_event, session) => {
      const currentRequest = ++requestId;
      if (!session?.user) {
        setUser(null);
        setAccess(emptyAccess);
        setStatus('anonymous');
        setError(null);
        return;
      }

      setUser(session.user);
      setStatus('loading');
      window.setTimeout(() => {
        if (active && currentRequest === requestId) {
          void loadAccess(supabase, session.user).catch(() => undefined);
        }
      }, 0);
    }).data.subscription;

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        setStatus('error');
        setError(sessionError.message);
        return;
      }
      void loadAccess(supabase, data.session?.user ?? null).catch(() => undefined);
    });

    return () => {
      active = false;
      requestId += 1;
      subscription.unsubscribe();
    };
  }, [loadAccess]);

  const refresh = useCallback(async () => {
    if (!client) {
      throw new Error(error ?? 'Supabase is not configured for this application.');
    }
    const { data, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    await loadAccess(client, data.session?.user ?? null);
  }, [client, error, loadAccess]);

  const value = useMemo(
    () => ({ ...access, user, status, error, client, refresh }),
    [access, user, status, error, client, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
