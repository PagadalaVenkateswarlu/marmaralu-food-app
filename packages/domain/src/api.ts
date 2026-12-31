import { z } from 'zod';

import {
  CanonicalBaseUnitSchema,
  DateOnlySchema,
  IdempotencyKeySchema,
  IdentifierSchema,
  LanguageCodeSchema,
  MoneyPaiseSchema,
  NonNegativeQuantitySchema,
  PhoneNumberSchema,
  PositiveMoneyPaiseSchema,
  PositiveQuantitySchema,
  UtcTimestampSchema,
} from './common.ts';
import {
  CustomerAddressSchema,
  CustomerDirectoryEntrySchema,
  CustomerInternalNoteSchema,
  MessageSchema,
  OrderSchema,
  OrderDraftItemSchema,
  OrderStatusSchema,
  OrderStatusTimelineEventSchema,
  OrderTransitionTargetSchema,
  PaymentAdjustmentDirectionSchema,
  PaymentAdjustmentSchema,
  PaymentAdjustmentTypeSchema,
  PaymentStatusSchema,
  PaymentMethodSchema,
  PaymentSchema,
  PickupWindowSchema,
  PurchaseStatusSchema,
  StockMovementDirectionSchema,
  ExpenseCategorySchema,
  FinancialReportFiltersSchema,
  ReportFiltersSchema,
  type ReportFilters,
} from './models.ts';

export const CustomerOrderHistoryInputSchema = z
  .object({ shopId: IdentifierSchema, limit: z.number().int().min(1).max(100).default(50) })
  .strict();

export const OrderPaymentSummarySchema = z
  .object({
    state: z
      .enum(['unpaid', 'partially_paid', 'paid', 'partially_refunded', 'refunded'])
      .nullable(),
    paidPaise: MoneyPaiseSchema.nullable(),
    refundedPaise: MoneyPaiseSchema.nullable(),
    balanceDuePaise: MoneyPaiseSchema.nullable(),
    statuses: z.array(PaymentStatusSchema),
    paymentCount: z.number().int().nonnegative(),
    adjustmentCount: z.number().int().nonnegative(),
  })
  .strict();

export const CustomerOrderHistoryEntrySchema = z
  .object({
    order: OrderSchema,
    paymentSummary: OrderPaymentSummarySchema,
  })
  .strict();

export const CustomerOrderHistoryResponseSchema = z
  .object({ orders: z.array(CustomerOrderHistoryEntrySchema) })
  .strict();

export const SaveCustomerAddressInputSchema = z
  .object({
    shopId: IdentifierSchema,
    addressId: IdentifierSchema.optional(),
    address: CustomerAddressSchema.omit({ id: true, isDefault: true }),
    isDefault: z.boolean(),
  })
  .strict();

export const DeleteCustomerAddressInputSchema = z
  .object({ shopId: IdentifierSchema, addressId: IdentifierSchema })
  .strict();

export const SearchShopCustomersInputSchema = z
  .object({
    shopId: IdentifierSchema,
    query: z.string().trim().min(1).max(100),
    limit: z.number().int().min(1).max(50).default(20),
  })
  .strict();

export const CustomerInternalNoteInputSchema = z
  .object({
    shopId: IdentifierSchema,
    customerId: IdentifierSchema,
    note: z.string().trim().min(1).max(2000),
  })
  .strict();

export const ShopCustomerHistoryResponseSchema = z
  .object({
    customer: CustomerDirectoryEntrySchema,
    canManageCustomers: z.boolean(),
    canViewOrders: z.boolean(),
    canViewPayments: z.boolean(),
    orders: z.array(CustomerOrderHistoryEntrySchema),
    internalNotes: z.array(CustomerInternalNoteSchema),
  })
  .strict();

export const CustomerShopContactSchema = z
  .object({
    shopId: IdentifierSchema,
    storeName: z.string().trim().min(1).max(120),
    supportPhone: PhoneNumberSchema.nullable(),
  })
  .strict();

export const CreateOrderInputSchema = z
  .object({
    shopId: IdentifierSchema,
    items: z.array(OrderDraftItemSchema).min(1).max(50),
    pickupWindow: PickupWindowSchema,
    customerNote: z.string().trim().max(1000).optional(),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export const CreateOrderResponseSchema = z
  .object({
    order: OrderSchema,
  })
  .strict();

export const UpdateOrderStatusInputSchema = z
  .object({
    shopId: IdentifierSchema,
    orderId: IdentifierSchema,
    nextStatus: OrderTransitionTargetSchema,
    expectedUpdatedAt: UtcTimestampSchema,
    reason: z.string().trim().min(1).max(500).optional(),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict()
  .superRefine((input, context) => {
    if (['rejected', 'cancelled'].includes(input.nextStatus) && !input.reason) {
      context.addIssue({
        code: 'custom',
        message: 'A reason is required when rejecting or cancelling an order.',
        path: ['reason'],
      });
    }
    if (!['rejected', 'cancelled'].includes(input.nextStatus) && input.reason) {
      context.addIssue({
        code: 'custom',
        message: 'A reason is only accepted for rejection or cancellation.',
        path: ['reason'],
      });
    }
  });

export const UpdateOrderStatusResponseSchema = z
  .object({
    orderId: IdentifierSchema,
    status: OrderStatusSchema,
    updatedAt: UtcTimestampSchema,
    idempotent: z.boolean(),
  })
  .strict();

export const OrderReviewQueueInputSchema = z
  .object({
    shopId: IdentifierSchema,
    pickupDate: DateOnlySchema.optional(),
    status: OrderStatusSchema.optional(),
    limit: z.number().int().min(1).max(100).default(100),
  })
  .strict();

export const OrderAvailabilitySchema = z
  .object({
    productId: IdentifierSchema,
    productName: z.string().trim().min(1).max(120),
    baseUnit: CanonicalBaseUnitSchema,
    requestedQuantity: PositiveQuantitySchema,
    stockTracked: z.boolean(),
    availableToSell: NonNegativeQuantitySchema.nullable(),
  })
  .strict()
  .refine(
    (availability) => availability.stockTracked === (availability.availableToSell !== null),
    'Tracked products must include an available quantity; untracked products must not.',
  );

export const OrderReviewSchema = z
  .object({
    order: OrderSchema,
    customerName: z.string().trim().min(1).max(120),
    customerPhone: PhoneNumberSchema,
    stockAvailability: z.array(OrderAvailabilitySchema),
  })
  .strict();

export const OrderReviewQueueResponseSchema = z
  .object({
    orders: z.array(OrderReviewSchema),
  })
  .strict();

export const OrderFulfilmentQueueInputSchema = z
  .object({
    shopId: IdentifierSchema,
    pickupDate: DateOnlySchema.optional(),
    status: z.enum(['accepted', 'preparing', 'ready']).optional(),
    limit: z.number().int().min(1).max(100).default(100),
  })
  .strict();

export const CustomerOrderTrackingSchema = z
  .object({
    order: OrderSchema,
    timeline: z.array(OrderStatusTimelineEventSchema),
  })
  .strict();

export const OrderFulfilmentOrderSchema = z
  .object({
    order: OrderSchema,
    customerName: z.string().trim().min(1).max(120),
    customerPhone: PhoneNumberSchema,
    timeline: z.array(OrderStatusTimelineEventSchema),
    payments: z.array(PaymentSchema),
    adjustments: z.array(PaymentAdjustmentSchema),
  })
  .strict();

export const OrderFulfilmentQueueResponseSchema = z
  .object({
    shopName: z.string().trim().min(1).max(120),
    canManageOrders: z.boolean(),
    canViewPayments: z.boolean(),
    canManagePayments: z.boolean(),
    orders: z.array(OrderFulfilmentOrderSchema),
  })
  .strict();

export const RecordPaymentStatusSchema = z.enum(['pending', 'completed', 'failed']);

export const RecordPaymentInputSchema = z
  .object({
    shopId: IdentifierSchema,
    orderId: IdentifierSchema,
    amountPaise: PositiveMoneyPaiseSchema,
    method: PaymentMethodSchema,
    status: RecordPaymentStatusSchema,
    reference: z.string().trim().min(1).max(120).optional(),
    note: z.string().trim().min(1).max(500).optional(),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export const RecordPaymentResponseSchema = z
  .object({
    payment: PaymentSchema,
    idempotent: z.boolean(),
  })
  .strict();

export const CreatePaymentAdjustmentInputSchema = z
  .object({
    shopId: IdentifierSchema,
    paymentId: IdentifierSchema,
    type: PaymentAdjustmentTypeSchema,
    direction: PaymentAdjustmentDirectionSchema,
    amountPaise: PositiveMoneyPaiseSchema,
    method: PaymentMethodSchema,
    reference: z.string().trim().min(1).max(120).optional(),
    note: z.string().trim().min(1).max(500),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict()
  .superRefine((input, context) => {
    if (input.type === 'refund' && input.direction !== 'debit') {
      context.addIssue({
        code: 'custom',
        message: 'A refund must reduce the order payment balance.',
        path: ['direction'],
      });
    }
  });

export const CreatePaymentAdjustmentResponseSchema = z
  .object({
    adjustment: PaymentAdjustmentSchema,
    idempotent: z.boolean(),
  })
  .strict();

export const PaymentReconciliationInputSchema = z
  .object({
    shopId: IdentifierSchema,
    limit: z.number().int().min(1).max(200).default(100),
  })
  .strict();

const ReconciliationPaymentEntrySchema = z
  .object({
    entryType: z.literal('payment'),
    id: IdentifierSchema,
    orderId: IdentifierSchema,
    orderNumber: z.string().trim().min(1).max(32),
    customerName: z.string().trim().min(1).max(120),
    amountPaise: PositiveMoneyPaiseSchema,
    status: PaymentStatusSchema,
    method: PaymentMethodSchema,
    reference: z.string().trim().max(120).nullable(),
    note: z.string().trim().max(500).nullable(),
    recordedByName: z.string().trim().min(1).max(120).nullable(),
    paidAt: UtcTimestampSchema.nullable(),
    recordedAt: UtcTimestampSchema,
  })
  .strict();

const ReconciliationAdjustmentEntrySchema = z
  .object({
    entryType: z.literal('adjustment'),
    id: IdentifierSchema,
    paymentId: IdentifierSchema,
    orderId: IdentifierSchema,
    orderNumber: z.string().trim().min(1).max(32),
    customerName: z.string().trim().min(1).max(120),
    type: PaymentAdjustmentTypeSchema,
    direction: PaymentAdjustmentDirectionSchema,
    amountPaise: PositiveMoneyPaiseSchema,
    method: PaymentMethodSchema,
    reference: z.string().trim().max(120).nullable(),
    note: z.string().trim().min(1).max(500),
    recordedByName: z.string().trim().min(1).max(120).nullable(),
    createdAt: UtcTimestampSchema,
  })
  .strict();

export const PaymentReconciliationResponseSchema = z
  .object({
    entries: z.array(
      z.discriminatedUnion('entryType', [
        ReconciliationPaymentEntrySchema,
        ReconciliationAdjustmentEntrySchema,
      ]),
    ),
    totals: z
      .object({
        collectedPaise: MoneyPaiseSchema,
        cashCollectedPaise: MoneyPaiseSchema,
        upiCollectedPaise: MoneyPaiseSchema,
        otherCollectedPaise: MoneyPaiseSchema,
        refundedPaise: MoneyPaiseSchema,
        correctionCreditsPaise: MoneyPaiseSchema,
        correctionDebitsPaise: MoneyPaiseSchema,
        netCollectedPaise: MoneyPaiseSchema,
        completedPaymentCount: z.number().int().nonnegative().safe(),
      })
      .strict(),
  })
  .strict();

const InventoryQuantitySchema = PositiveQuantitySchema.lt(1_000_000_000_000).refine((value) => {
  const [coefficient, exponentText = '0'] = value.toString().toLowerCase().split('e');
  const fractionalDigits = coefficient?.split('.')[1]?.length ?? 0;
  return fractionalDigits - Number(exponentText) <= 6;
}, 'Quantity must have at most six decimal places.');

const CatalogSellingUnitInputSchema = z
  .object({
    id: IdentifierSchema.optional(),
    code: z.string().regex(/^[a-z][a-z0-9_-]{0,19}$/),
    name: z.string().trim().min(1).max(60),
    localizedNames: z
      .partialRecord(LanguageCodeSchema, z.string().trim().min(1).max(60))
      .optional(),
    baseUnit: CanonicalBaseUnitSchema,
    baseQuantityPerUnit: InventoryQuantitySchema,
    pricePaise: MoneyPaiseSchema,
    isActive: z.boolean(),
  })
  .strict();

export const SaveCatalogProductInputSchema = z
  .object({
    shopId: IdentifierSchema,
    productId: IdentifierSchema.optional(),
    categoryId: IdentifierSchema.nullable(),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000).optional(),
    localizedContent: z
      .partialRecord(
        LanguageCodeSchema,
        z
          .object({
            name: z.string().trim().min(1).max(120).optional(),
            description: z.string().trim().max(2000).optional(),
          })
          .strict(),
      )
      .optional(),
    imageUrl: z
      .url()
      .refine((value) => ['https:', 'http:'].includes(new URL(value).protocol))
      .optional(),
    baseUnit: CanonicalBaseUnitSchema,
    minOrderQuantityBase: InventoryQuantitySchema,
    maxOrderQuantityBase: InventoryQuantitySchema.optional(),
    lowStockThresholdBase: InventoryQuantitySchema,
    isAvailable: z.boolean(),
    stockTracked: z.boolean(),
    sellingUnits: z.array(CatalogSellingUnitInputSchema).min(1).max(50),
  })
  .strict()
  .superRefine((input, context) => {
    if (
      input.maxOrderQuantityBase !== undefined &&
      input.maxOrderQuantityBase < input.minOrderQuantityBase
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Maximum order quantity must not be smaller than minimum order quantity.',
        path: ['maxOrderQuantityBase'],
      });
    }
    if (input.sellingUnits.some((unit) => unit.baseUnit !== input.baseUnit)) {
      context.addIssue({
        code: 'custom',
        message: 'Every selling unit must use the product base unit.',
        path: ['sellingUnits'],
      });
    }
    const codes = input.sellingUnits.map((unit) => unit.code);
    if (new Set(codes).size !== codes.length) {
      context.addIssue({
        code: 'custom',
        message: 'Selling unit codes must be unique per product.',
        path: ['sellingUnits'],
      });
    }
    if (!input.productId && input.sellingUnits.some((unit) => unit.id)) {
      context.addIssue({
        code: 'custom',
        message: 'New products cannot reference existing selling units.',
        path: ['sellingUnits'],
      });
    }
  });

export const RecordInventoryMovementInputSchema = z
  .object({
    shopId: IdentifierSchema,
    productId: IdentifierSchema,
    sellingUnitId: IdentifierSchema,
    quantity: InventoryQuantitySchema,
    direction: StockMovementDirectionSchema,
    reason: z.enum(['adjustment', 'waste', 'damage', 'correction']),
    note: z.string().trim().max(500).optional(),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict()
  .superRefine((input, context) => {
    if ((input.reason === 'waste' || input.reason === 'damage') && input.direction !== 'out') {
      context.addIssue({
        code: 'custom',
        message: 'Waste and damage must reduce on-hand stock.',
        path: ['direction'],
      });
    }
  });

export const RecordInventoryMovementResponseSchema = z
  .object({
    movementId: IdentifierSchema,
    onHandQuantity: NonNegativeQuantitySchema,
    reservedQuantity: NonNegativeQuantitySchema,
    availableToSell: NonNegativeQuantitySchema,
    idempotent: z.boolean(),
  })
  .strict()
  .refine(
    (result) => result.availableToSell === result.onHandQuantity - result.reservedQuantity,
    'Available stock must equal on-hand stock minus reserved stock.',
  );

export const PurchaseIdInputSchema = z
  .object({
    shopId: IdentifierSchema,
    purchaseId: IdentifierSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export const ReceiveStockPurchaseInputSchema = PurchaseIdInputSchema;

export const ReceiveStockPurchaseResponseSchema = z
  .object({
    purchaseId: IdentifierSchema,
    totalPaise: MoneyPaiseSchema,
    status: PurchaseStatusSchema,
    idempotent: z.boolean(),
  })
  .strict();

export const CreateStockPurchaseInputSchema = z
  .object({
    shopId: IdentifierSchema,
    supplierName: z.string().trim().max(120).optional(),
    purchasedOn: DateOnlySchema,
    invoiceReference: z.string().trim().max(120).optional(),
    note: z.string().trim().max(500).optional(),
    items: z
      .array(
        z
          .object({
            productId: IdentifierSchema,
            sellingUnitId: IdentifierSchema,
            quantity: InventoryQuantitySchema,
            unitCostPaisePerBase: MoneyPaiseSchema,
          })
          .strict(),
      )
      .min(1)
      .max(50),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict()
  .superRefine((input, context) => {
    const itemKeys = input.items.map((item) => `${item.productId}:${item.sellingUnitId}`);
    if (new Set(itemKeys).size !== itemKeys.length) {
      context.addIssue({
        code: 'custom',
        message: 'A product and selling unit may appear only once in a purchase.',
        path: ['items'],
      });
    }
  });

export const PurchaseOperationResponseSchema = z
  .object({
    purchaseId: IdentifierSchema,
    status: PurchaseStatusSchema,
    idempotent: z.boolean(),
    totalPaise: MoneyPaiseSchema.optional(),
  })
  .strict();

export const CreateExpenseInputSchema = z
  .object({
    shopId: IdentifierSchema,
    title: z.string().trim().min(1).max(120),
    category: ExpenseCategorySchema,
    amountPaise: PositiveMoneyPaiseSchema,
    incurredOn: DateOnlySchema,
    paymentMethod: PaymentMethodSchema,
    note: z.string().trim().max(500).optional(),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export const CreateExpenseResponseSchema = z
  .object({
    expenseId: IdentifierSchema,
    incurredAt: UtcTimestampSchema,
    idempotent: z.boolean(),
  })
  .strict();

export const AttachExpenseReceiptInputSchema = z
  .object({
    shopId: IdentifierSchema,
    expenseId: IdentifierSchema,
  })
  .strict();

export const FinancialReportResponseSchema = z
  .object({
    filters: z
      .object({
        startDate: DateOnlySchema,
        endDateExclusive: DateOnlySchema,
      })
      .strict(),
    generatedAt: UtcTimestampSchema,
    timezone: z.literal('Asia/Kolkata'),
    totals: z
      .object({
        orderCount: z.number().int().nonnegative().safe(),
        salesRevenuePaise: MoneyPaiseSchema,
        cashCollectedPaise: MoneyPaiseSchema,
        cashPaise: MoneyPaiseSchema,
        upiPaise: MoneyPaiseSchema,
        otherPaise: MoneyPaiseSchema,
        refundedPaise: MoneyPaiseSchema,
        netSalesPaise: z.number().int().safe(),
        outstandingPaise: MoneyPaiseSchema,
        stockPurchasesPaise: MoneyPaiseSchema,
        operatingExpensesPaise: MoneyPaiseSchema,
        estimatedCogsPaise: MoneyPaiseSchema.nullable(),
        estimatedGrossProfitPaise: z.number().int().safe().nullable(),
        estimatedNetProfitPaise: z.number().int().safe().nullable(),
        costCoverage: z.enum(['recorded', 'incomplete']),
        profitMethod: z.literal('weighted_average_received_purchase_cost_estimate'),
      })
      .strict(),
    products: z
      .array(
        z
          .object({
            productId: IdentifierSchema,
            productName: z.string().trim().min(1).max(120),
            baseUnit: CanonicalBaseUnitSchema,
            quantityBaseUnits: NonNegativeQuantitySchema,
            salesPaise: MoneyPaiseSchema,
            estimatedCogsPaise: MoneyPaiseSchema.nullable(),
          })
          .strict(),
      )
      .max(1000),
  })
  .strict();

const SendTextMessageInputSchema = z
  .object({
    conversationId: IdentifierSchema,
    type: z.literal('text'),
    originalLanguage: LanguageCodeSchema,
    originalText: z.string().trim().min(1).max(10000),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

const SendVoiceMessageInputSchema = z
  .object({
    conversationId: IdentifierSchema,
    type: z.literal('voice'),
    originalLanguage: LanguageCodeSchema,
    mediaObjectPath: z.string().trim().min(1).max(512),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export const SendMessageInputSchema = z.discriminatedUnion('type', [
  SendTextMessageInputSchema,
  SendVoiceMessageInputSchema,
]);

export const SendMessageResponseSchema = z
  .object({
    message: MessageSchema,
  })
  .strict();

export const RunReportInputSchema = ReportFiltersSchema;

export const RunReportResponseSchema = z
  .object({
    filters: ReportFiltersSchema,
    generatedAt: UtcTimestampSchema,
    totals: z
      .object({
        orderCount: z.number().int().nonnegative().safe(),
        revenuePaise: MoneyPaiseSchema,
      })
      .strict(),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof CreateOrderInputSchema>;
export type CreateOrderResponse = z.infer<typeof CreateOrderResponseSchema>;
export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusInputSchema>;
export type UpdateOrderStatusResponse = z.infer<typeof UpdateOrderStatusResponseSchema>;
export type OrderReviewQueueInput = z.infer<typeof OrderReviewQueueInputSchema>;
export type OrderAvailability = z.infer<typeof OrderAvailabilitySchema>;
export type OrderReview = z.infer<typeof OrderReviewSchema>;
export type OrderReviewQueueResponse = z.infer<typeof OrderReviewQueueResponseSchema>;
export type OrderFulfilmentQueueInput = z.infer<typeof OrderFulfilmentQueueInputSchema>;
export type CustomerOrderTracking = z.infer<typeof CustomerOrderTrackingSchema>;
export type OrderFulfilmentOrder = z.infer<typeof OrderFulfilmentOrderSchema>;
export type OrderFulfilmentQueueResponse = z.infer<typeof OrderFulfilmentQueueResponseSchema>;
export type RecordPaymentStatus = z.infer<typeof RecordPaymentStatusSchema>;
export type RecordPaymentInput = z.infer<typeof RecordPaymentInputSchema>;
export type RecordPaymentResponse = z.infer<typeof RecordPaymentResponseSchema>;
export type CreatePaymentAdjustmentInput = z.infer<typeof CreatePaymentAdjustmentInputSchema>;
export type CreatePaymentAdjustmentResponse = z.infer<typeof CreatePaymentAdjustmentResponseSchema>;
export type PaymentReconciliationInput = z.infer<typeof PaymentReconciliationInputSchema>;
export type PaymentReconciliationResponse = z.infer<typeof PaymentReconciliationResponseSchema>;
export type CustomerOrderHistoryInput = z.infer<typeof CustomerOrderHistoryInputSchema>;
export type CustomerOrderHistoryEntry = z.infer<typeof CustomerOrderHistoryEntrySchema>;
export type SaveCustomerAddressInput = z.infer<typeof SaveCustomerAddressInputSchema>;
export type DeleteCustomerAddressInput = z.infer<typeof DeleteCustomerAddressInputSchema>;
export type SearchShopCustomersInput = z.infer<typeof SearchShopCustomersInputSchema>;
export type CustomerInternalNoteInput = z.infer<typeof CustomerInternalNoteInputSchema>;
export type ShopCustomerHistoryResponse = z.infer<typeof ShopCustomerHistoryResponseSchema>;
export type CustomerShopContact = z.infer<typeof CustomerShopContactSchema>;
export type SaveCatalogProductInput = z.infer<typeof SaveCatalogProductInputSchema>;
export type RecordInventoryMovementInput = z.infer<typeof RecordInventoryMovementInputSchema>;
export type RecordInventoryMovementResponse = z.infer<typeof RecordInventoryMovementResponseSchema>;
export type ReceiveStockPurchaseInput = z.infer<typeof ReceiveStockPurchaseInputSchema>;
export type ReceiveStockPurchaseResponse = z.infer<typeof ReceiveStockPurchaseResponseSchema>;
export type CreateStockPurchaseInput = z.infer<typeof CreateStockPurchaseInputSchema>;
export type PurchaseIdInput = z.infer<typeof PurchaseIdInputSchema>;
export type PurchaseOperationResponse = z.infer<typeof PurchaseOperationResponseSchema>;
export type CreateExpenseInput = z.infer<typeof CreateExpenseInputSchema>;
export type CreateExpenseResponse = z.infer<typeof CreateExpenseResponseSchema>;
export type AttachExpenseReceiptInput = z.infer<typeof AttachExpenseReceiptInputSchema>;
export type FinancialReportResponse = z.infer<typeof FinancialReportResponseSchema>;
export type FinancialReportInput = z.infer<typeof FinancialReportFiltersSchema>;
export type SendMessageInput = z.infer<typeof SendMessageInputSchema>;
export type SendMessageResponse = z.infer<typeof SendMessageResponseSchema>;
export type RunReportInput = ReportFilters;
export type RunReportResponse = z.infer<typeof RunReportResponseSchema>;
