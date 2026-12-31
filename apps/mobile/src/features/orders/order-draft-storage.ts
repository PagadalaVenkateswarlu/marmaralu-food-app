import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  ORDER_DRAFT_STORAGE_KEY,
  OrderDraftSchema,
  addOrderDraftItem,
  removeOrderDraftItem,
  updateOrderDraftDetails,
  updateOrderDraftItemQuantity,
} from '@maramaralu/domain';
import type { OrderDraft, OrderDraftItem, PickupWindow } from '@maramaralu/domain';

async function readOrderDraft(): Promise<OrderDraft | null> {
  const stored = await AsyncStorage.getItem(ORDER_DRAFT_STORAGE_KEY);
  if (stored === null) return null;
  try {
    return OrderDraftSchema.parse(JSON.parse(stored));
  } catch (error) {
    throw new Error('The saved order draft is invalid. Clear it and start again.', {
      cause: error,
    });
  }
}

async function writeOrderDraft(draft: OrderDraft | null): Promise<OrderDraft | null> {
  if (draft) {
    const validDraft = OrderDraftSchema.parse(draft);
    await AsyncStorage.setItem(ORDER_DRAFT_STORAGE_KEY, JSON.stringify(validDraft));
    return validDraft;
  }
  await AsyncStorage.removeItem(ORDER_DRAFT_STORAGE_KEY);
  return null;
}

export function getMobileOrderDraft(): Promise<OrderDraft | null> {
  return readOrderDraft();
}

export async function replaceMobileOrderDraft(draft: OrderDraft): Promise<OrderDraft> {
  return (await writeOrderDraft(draft))!;
}

export async function addMobileOrderDraftItem(
  shopId: string,
  item: OrderDraftItem,
): Promise<OrderDraft> {
  return (await writeOrderDraft(addOrderDraftItem(await readOrderDraft(), shopId, item)))!;
}

export async function updateMobileOrderDraftItemQuantity(
  draft: OrderDraft,
  productId: string,
  sellingUnitId: string,
  quantity: number,
): Promise<OrderDraft> {
  return (await writeOrderDraft(
    updateOrderDraftItemQuantity(draft, productId, sellingUnitId, quantity),
  ))!;
}

export async function removeMobileOrderDraftItem(
  draft: OrderDraft,
  productId: string,
  sellingUnitId: string,
): Promise<OrderDraft | null> {
  return writeOrderDraft(removeOrderDraftItem(draft, productId, sellingUnitId));
}

export async function updateMobileOrderDraftDetails(
  draft: OrderDraft,
  details: { pickupWindow: PickupWindow | null; customerNote: string },
): Promise<OrderDraft> {
  return (await writeOrderDraft(updateOrderDraftDetails(draft, details)))!;
}

export async function clearMobileOrderDraft(): Promise<void> {
  await writeOrderDraft(null);
}
