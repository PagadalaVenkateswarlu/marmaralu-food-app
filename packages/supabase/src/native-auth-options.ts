export interface AuthStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface AuthRefreshLifecycle {
  startAutoRefresh(): void;
  stopAutoRefresh(): void;
}

export interface AppLifecycleSource<State extends string = string> {
  currentState: State | null | undefined;
  addEventListener(event: 'change', listener: (state: State) => void): { remove(): void };
}

export function createNativeAuthOptions(storage: AuthStorage) {
  return {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  };
}

export function bindNativeAuthLifecycle<State extends string>(
  auth: AuthRefreshLifecycle,
  appState: AppLifecycleSource<State>,
): () => void {
  const syncAutoRefresh = (state: State) => {
    if (state === 'active') {
      auth.startAutoRefresh();
    } else {
      auth.stopAutoRefresh();
    }
  };
  const subscription = appState.addEventListener('change', syncAutoRefresh);

  if (appState.currentState != null) {
    syncAutoRefresh(appState.currentState);
  } else {
    auth.stopAutoRefresh();
  }

  return () => {
    subscription.remove();
    auth.stopAutoRefresh();
  };
}
