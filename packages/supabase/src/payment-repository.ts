import {
  CreatePaymentAdjustmentInputSchema,
  CreatePaymentAdjustmentResponseSchema,
  PaymentReconciliationInputSchema,
  PaymentReconciliationResponseSchema,
} from '@maramaralu/domain';
import type {
  CreatePaymentAdjustmentInput,
  CreatePaymentAdjustmentResponse,
  PaymentReconciliationInput,
  PaymentReconciliationResponse,
} from '@maramaralu/domain';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types.ts';

export async function createPaymentAdjustment(
  client: SupabaseClient<Database>,
  input: CreatePaymentAdjustmentInput,
): Promise<CreatePaymentAdjustmentResponse> {
  const validInput = CreatePaymentAdjustmentInputSchema.parse(input);
  const { data, error } = await client.rpc('adjust_order_payment', {
    p_shop_id: validInput.shopId,
    p_payment_id: validInput.paymentId,
    p_adjustment_type: validInput.type,
    p_direction: validInput.direction,
    p_amount_paise: validInput.amountPaise,
    p_method: validInput.method,
    p_reference: validInput.reference ?? null,
    p_note: validInput.note,
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;
  return CreatePaymentAdjustmentResponseSchema.parse(data);
}

export async function getPaymentReconciliation(
  client: SupabaseClient<Database>,
  input: PaymentReconciliationInput,
): Promise<PaymentReconciliationResponse> {
  const validInput = PaymentReconciliationInputSchema.parse(input);
  const { data, error } = await client.rpc('get_payment_reconciliation', {
    p_shop_id: validInput.shopId,
    p_limit: validInput.limit,
  });
  if (error) throw error;
  return PaymentReconciliationResponseSchema.parse(data);
}
