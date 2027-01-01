import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { listShopStorefronts } from '@maramaralu/supabase';
import type { ShopStorefront } from '@maramaralu/supabase';

import { useAuth } from '../auth/auth-provider';
import { getNativeSupabaseEnv } from '../lib/supabase/public-env';

const STORAGE_KEY = 'maramaralu.selected-shop.v1';

interface ShopSelectionValue {
  shops: ShopStorefront[];
  selectedShopId: string | null;
  isLoading: boolean;
  error: string | null;
  selectShop(shopId: string): void;
  retry(): void;
}

const ShopSelectionContext = createContext<ShopSelectionValue | null>(null);

export function ShopSelectionProvider({ children }: { children: ReactNode }) {
  const { client } = useAuth();
  const [shops, setShops] = useState<ShopStorefront[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!client) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    void Promise.all([listShopStorefronts(client), AsyncStorage.getItem(STORAGE_KEY)])
      .then(([result, savedShopId]) => {
        if (!active) return;
        setShops(result);
        const configuredShopId = getNativeSupabaseEnv().defaultShopId;
        const selected =
          result.find((shop) => shop.id === savedShopId)?.id ??
          result.find((shop) => shop.id === configuredShopId)?.id ??
          (result.length === 1 ? result[0]?.id : null);
        setSelectedShopId(selected ?? null);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(loadError instanceof Error ? loadError.message : 'Stores could not be loaded.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [client, reload]);

  useEffect(() => {
    if (selectedShopId) {
      void AsyncStorage.setItem(STORAGE_KEY, selectedShopId).catch((storageError: unknown) => {
        setError(
          storageError instanceof Error ? storageError.message : 'Store selection could not be saved.',
        );
      });
    } else {
      void AsyncStorage.removeItem(STORAGE_KEY);
    }
  }, [selectedShopId]);

  const selectShop = useCallback(
    (shopId: string) => {
      if (!shops.some((shop) => shop.id === shopId)) {
        throw new Error('Select a store from the available store list.');
      }
      setSelectedShopId(shopId);
    },
    [shops],
  );
  const retry = useCallback(() => setReload((value) => value + 1), []);
  const value = useMemo(
    () => ({ shops, selectedShopId, isLoading, error, selectShop, retry }),
    [shops, selectedShopId, isLoading, error, selectShop, retry],
  );

  return <ShopSelectionContext.Provider value={value}>{children}</ShopSelectionContext.Provider>;
}

export function useShopSelection() {
  const value = useContext(ShopSelectionContext);
  if (!value) throw new Error('useShopSelection must be used inside ShopSelectionProvider.');
  return value;
}

export function useScopedShopSelection(allowedShopIds?: readonly string[]) {
  const selection = useShopSelection();
  const availableShops =
    allowedShopIds === undefined
      ? selection.shops
      : selection.shops.filter((shop) => allowedShopIds.includes(shop.id));
  const selectedShopId = availableShops.some((shop) => shop.id === selection.selectedShopId)
    ? selection.selectedShopId
    : (availableShops[0]?.id ?? null);
  const selectShop = useCallback(
    (shopId: string) => {
      if (!availableShops.some((shop) => shop.id === shopId)) {
        throw new Error('Select a store you are authorized to access.');
      }
      selection.selectShop(shopId);
    },
    [availableShops, selection],
  );

  return { ...selection, availableShops, selectedShopId, selectShop };
}
