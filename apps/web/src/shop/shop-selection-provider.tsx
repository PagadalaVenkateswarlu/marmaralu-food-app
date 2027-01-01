'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { listShopStorefronts } from '@maramaralu/supabase';
import type { ShopStorefront } from '@maramaralu/supabase';

import { useAuth } from '../auth/auth-provider';
import { getWebSupabaseEnv } from '../lib/supabase/public-env';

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
    void listShopStorefronts(client)
      .then((result) => {
        if (!active) return;
        setShops(result);
        const savedShopId = window.localStorage.getItem(STORAGE_KEY);
        const configuredShopId = getWebSupabaseEnv().defaultShopId;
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
    if (selectedShopId) window.localStorage.setItem(STORAGE_KEY, selectedShopId);
    else window.localStorage.removeItem(STORAGE_KEY);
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

export function ShopSelector({
  allowedShopIds,
  label,
}: {
  allowedShopIds?: readonly string[];
  label?: string;
}) {
  const { t } = useTranslation();
  const visibleLabel = label ?? t('tenant.shopLabel');
  const { availableShops, selectedShopId, selectShop } =
    useScopedShopSelection(allowedShopIds);
  if (availableShops.length < 2) return null;

  return (
    <label className="shop-selector">
      <span>{visibleLabel}</span>
      <select
        aria-label={visibleLabel}
        value={selectedShopId ?? ''}
        onChange={(event) => selectShop(event.currentTarget.value)}
      >
        {availableShops.map((shop) => (
          <option key={shop.id} value={shop.id}>
            {shop.name}
          </option>
        ))}
      </select>
    </label>
  );
}
