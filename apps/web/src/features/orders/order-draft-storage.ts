import {
  ORDER_DRAFT_STORAGE_KEY,
  OrderDraftSchema,
  addOrderDraftItem,
  removeOrderDraftItem,
  updateOrderDraftDetails,
  updateOrderDraftItemQuantity,
} from '@maramaralu/domain';
import type { OrderDraft, OrderDraftItem, PickupWindow } from '@maramaralu/domain';

function readOrderDraft(): OrderDraft | null {
  if (typeof window === 'undefined') return null;
  const stored = window.sessionStorage.getItem(ORDER_DRAFT_STORAGE_KEY);
  if (stored === null) return null;
  try {
    return OrderDraftSchema.parse(JSON.parse(stored));
  } catch (error) {
    throw new Error('The saved order draft is invalid. Clear it and start again.', {
      cause: error,
    });
  }
}

function writeOrderDraft(draft: OrderDraft | null): OrderDraft | null {
  if (typeof window === 'undefined') return draft;
  if (draft) {
    const validDraft = OrderDraftSchema.parse(draft);
    window.sessionStorage.setItem(ORDER_DRAFT_STORAGE_KEY, JSON.stringify(validDraft));
    return validDraft;
  }
  window.sessionStorage.removeItem(ORDER_DRAFT_STORAGE_KEY);
  return null;
}

export function getWebOrderDraft(): OrderDraft | null {
  return readOrderDraft();
}

export function replaceWebOrderDraft(draft: OrderDraft): OrderDraft {
  return writeOrderDraft(draft)!;
}

export function addWebOrderDraftItem(shopId: string, item: OrderDraftItem): OrderDraft {
  return writeOrderDraft(addOrderDraftItem(readOrderDraft(), shopId, item))!;
}

export function updateWebOrderDraftItemQuantity(
  draft: OrderDraft,
  productId: string,
  sellingUnitId: string,
  quantity: number,
): OrderDraft {
  return writeOrderDraft(updateOrderDraftItemQuantity(draft, productId, sellingUnitId, quantity))!;
}

export function removeWebOrderDraftItem(
  draft: OrderDraft,
  productId: string,
  sellingUnitId: string,
): OrderDraft | null {
  return writeOrderDraft(removeOrderDraftItem(draft, productId, sellingUnitId));
}

export function updateWebOrderDraftDetails(
  draft: OrderDraft,
  details: { pickupWindow: PickupWindow | null; customerNote: string },
): OrderDraft {
  return writeOrderDraft(updateOrderDraftDetails(draft, details))!;
}

export function clearWebOrderDraft(): void {
  writeOrderDraft(null);
}
