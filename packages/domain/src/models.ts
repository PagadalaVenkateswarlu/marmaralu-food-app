import { z } from 'zod';

import {
  CanonicalBaseUnitSchema,
  CurrencySchema,
  DateOnlySchema,
  EmailAddressSchema,
  IdentifierSchema,
  LanguageCodeSchema,
  MoneyPaiseSchema,
  NonNegativeQuantitySchema,
  PhoneNumberSchema,
  PositiveMoneyPaiseSchema,
  PositiveQuantitySchema,
  TimeOfDaySchema,
  UnitConversionSchema,
  UtcTimestampSchema,
  UserRoleSchema,
} from './common.ts';

export const LanguagePreferencesSchema = z
  .object({
    preferredLanguage: LanguageCodeSchema,
    fallbackLanguages: z.array(LanguageCodeSchema).max(5),
  })
  .strict()
  .superRefine((preferences, context) => {
    const allLanguages = [preferences.preferredLanguage, ...preferences.fallbackLanguages];
    if (new Set(allLanguages).size !== allLanguages.length) {
      context.addIssue({
        code: 'custom',
        message: 'Preferred and fallback languages must be unique.',
        path: ['fallbackLanguages'],
      });
    }
  });

export const PickupSchedulingSettingsSchema = z
  .object({
    openingTime: TimeOfDaySchema,
    closingTime: TimeOfDaySchema,
    openWeekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    pickupWindowMinutes: z.number().int().positive().max(360),
    minimumAdvanceNoticeMinutes: z.number().int().nonnegative(),
  })
  .strict()
  .superRefine((settings, context) => {
    if (settings.openingTime >= settings.closingTime) {
      context.addIssue({
        code: 'custom',
        message: 'Shop pickup closing time must be after its opening time.',
        path: ['closingTime'],
      });
    }
    if (new Set(settings.openWeekdays).size !== settings.openWeekdays.length) {
      context.addIssue({
        code: 'custom',
        message: 'Shop pickup weekdays must be unique.',
        path: ['openWeekdays'],
      });
    }
  });

export const ShopSettingsSchema = z
  .object({
    id: IdentifierSchema,
    storeName: z.string().trim().min(1).max(120),
    storeCity: z.string().trim().max(100).optional(),
    defaultLanguage: LanguageCodeSchema,
    supportedLanguages: z.array(LanguageCodeSchema).min(1).max(6),
    currency: CurrencySchema,
    timezone: z.literal('Asia/Kolkata'),
    supportPhone: PhoneNumberSchema.nullable().optional(),
    pickup: PickupSchedulingSettingsSchema.nullable().optional(),
    updatedAt: UtcTimestampSchema,
  })
  .strict()
  .superRefine((settings, context) => {
    if (!settings.supportedLanguages.includes(settings.defaultLanguage)) {
      context.addIssue({
        code: 'custom',
        message: 'The default language must be in the supported languages list.',
        path: ['defaultLanguage'],
      });
    }
    if (new Set(settings.supportedLanguages).size !== settings.supportedLanguages.length) {
      context.addIssue({
        code: 'custom',
        message: 'Supported languages must be unique.',
        path: ['supportedLanguages'],
      });
    }
  });

export const ShopConfigurationInputSchema = z
  .object({
    shopId: IdentifierSchema,
    storeName: z.string().trim().min(1).max(120),
    storeCity: z.string().trim().max(100),
    defaultLanguage: LanguageCodeSchema,
    supportedLanguages: z.array(LanguageCodeSchema).min(1).max(6),
    supportPhone: PhoneNumberSchema.nullable(),
    pickup: PickupSchedulingSettingsSchema.nullable(),
  })
  .strict()
  .superRefine((settings, context) => {
    if (!settings.supportedLanguages.includes(settings.defaultLanguage)) {
      context.addIssue({
        code: 'custom',
        message: 'The default language must be in the supported languages list.',
        path: ['defaultLanguage'],
      });
    }
    if (new Set(settings.supportedLanguages).size !== settings.supportedLanguages.length) {
      context.addIssue({
        code: 'custom',
        message: 'Supported languages must be unique.',
        path: ['supportedLanguages'],
      });
    }
  });

export const UserProfileSchema = z
  .object({
    id: IdentifierSchema,
    role: UserRoleSchema,
    fullName: z.string().trim().min(1).max(120),
    phoneNumber: PhoneNumberSchema,
    email: EmailAddressSchema.optional(),
    languagePreferences: LanguagePreferencesSchema,
    createdAt: UtcTimestampSchema,
    updatedAt: UtcTimestampSchema,
  })
  .strict();

export const ProductCategorySchema = z
  .object({
    id: IdentifierSchema,
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).optional(),
    localizedContent: z
      .partialRecord(
        LanguageCodeSchema,
        z
          .object({
            name: z.string().trim().min(1).max(80).optional(),
            description: z.string().trim().max(500).optional(),
          })
          .strict(),
      )
      .optional(),
    isActive: z.boolean(),
  })
  .strict();

export const ProductLocalizedContentSchema = z.partialRecord(
  LanguageCodeSchema,
  z
    .object({
      name: z.string().trim().min(1).max(120).optional(),
      description: z.string().trim().max(2000).optional(),
    })
    .strict(),
);

export const CategoryLocalizedContentSchema = z.partialRecord(
  LanguageCodeSchema,
  z
    .object({
      name: z.string().trim().min(1).max(80).optional(),
      description: z.string().trim().max(500).optional(),
    })
    .strict(),
);

export const LocalizedSellingNamesSchema = z.partialRecord(
  LanguageCodeSchema,
  z.string().trim().min(1).max(60),
);

export const ProductAvailabilitySchema = z.enum([
  'available',
  'low_stock',
  'out_of_stock',
  'untracked',
  'unknown',
]);

export const ProductSellingUnitSchema = UnitConversionSchema.extend({
  id: IdentifierSchema,
  name: z.string().trim().min(1).max(60),
  localizedNames: z.partialRecord(LanguageCodeSchema, z.string().trim().min(1).max(60)).optional(),
  pricePaise: MoneyPaiseSchema,
  isActive: z.boolean().optional(),
}).strict();

export const ProductSchema = z
  .object({
    id: IdentifierSchema,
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
    minOrderQuantityBase: PositiveQuantitySchema.optional(),
    maxOrderQuantityBase: PositiveQuantitySchema.optional(),
    lowStockThresholdBase: PositiveQuantitySchema.optional(),
    baseUnit: CanonicalBaseUnitSchema,
    sellingUnits: z.array(ProductSellingUnitSchema).min(1),
    isAvailable: z.boolean(),
    stockTracked: z.boolean(),
    createdAt: UtcTimestampSchema,
    updatedAt: UtcTimestampSchema,
  })
  .strict()
  .superRefine((product, context) => {
    const sellingUnitIds = product.sellingUnits.map((unit) => unit.id);
    const sellingUnitCodes = product.sellingUnits.map((unit) => unit.code);

    if (product.sellingUnits.some((unit) => unit.baseUnit !== product.baseUnit)) {
      context.addIssue({
        code: 'custom',
        message: "Selling units must use the product's canonical base unit.",
        path: ['sellingUnits'],
      });
    }
    if (new Set(sellingUnitIds).size !== sellingUnitIds.length) {
      context.addIssue({
        code: 'custom',
        message: 'Selling unit IDs must be unique within a product.',
        path: ['sellingUnits'],
      });
    }
    if (new Set(sellingUnitCodes).size !== sellingUnitCodes.length) {
      context.addIssue({
        code: 'custom',
        message: 'Selling unit codes must be unique within a product.',
        path: ['sellingUnits'],
      });
    }
    if (
      product.maxOrderQuantityBase !== undefined &&
      product.minOrderQuantityBase !== undefined &&
      product.maxOrderQuantityBase < product.minOrderQuantityBase
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Maximum order quantity must be at least the minimum order quantity.',
        path: ['maxOrderQuantityBase'],
      });
    }
    if (
      product.maxOrderQuantityBase !== undefined &&
      product.sellingUnits.every((unit) => {
        const minimum = Math.ceil(
          (product.minOrderQuantityBase ?? unit.baseQuantityPerUnit) / unit.baseQuantityPerUnit,
        );
        const maximum = Math.floor(product.maxOrderQuantityBase! / unit.baseQuantityPerUnit);
        return maximum < Math.max(1, minimum);
      })
    ) {
      context.addIssue({
        code: 'custom',
        message: 'At least one selling unit must fit within the product order quantity limits.',
        path: ['sellingUnits'],
      });
    }
  });

export const StockBalanceSchema = z
  .object({
    productId: IdentifierSchema,
    baseUnit: CanonicalBaseUnitSchema,
    onHandQuantity: NonNegativeQuantitySchema,
    reservedQuantity: NonNegativeQuantitySchema,
    availableToSell: NonNegativeQuantitySchema,
    updatedAt: UtcTimestampSchema,
  })
  .strict()
  .superRefine((balance, context) => {
    if (balance.reservedQuantity > balance.onHandQuantity) {
      context.addIssue({
        code: 'custom',
        message: 'Reserved quantity cannot exceed on-hand quantity.',
        path: ['reservedQuantity'],
      });
    }
    if (balance.availableToSell !== balance.onHandQuantity - balance.reservedQuantity) {
      context.addIssue({
        code: 'custom',
        message: 'Available quantity must match on-hand quantity minus reserved quantity.',
        path: ['availableToSell'],
      });
    }
  });

export const CustomerProfileSchema = z
  .object({
    id: IdentifierSchema,
    fullName: z.string().trim().min(1).max(120),
    phoneNumber: PhoneNumberSchema,
    email: EmailAddressSchema.optional(),
    preferredLanguage: LanguageCodeSchema,
    phoneVerifiedAt: UtcTimestampSchema.nullable().optional(),
    createdAt: UtcTimestampSchema,
    updatedAt: UtcTimestampSchema,
  })
  .strict();

export const CustomerAddressSchema = z
  .object({
    id: IdentifierSchema,
    label: z.string().trim().min(1).max(80).optional(),
    addressLine1: z.string().trim().min(1).max(240),
    addressLine2: z.string().trim().max(240).optional(),
    locality: z.string().trim().min(1).max(120),
    city: z.string().trim().min(1).max(120),
    state: z.string().trim().min(1).max(120),
    postalCode: z
      .string()
      .regex(/^[1-9]\d{5}$/)
      .optional(),
    deliveryNotes: z.string().trim().max(500).optional(),
    isDefault: z.boolean(),
  })
  .strict();

export const CustomerDirectoryEntrySchema = z
  .object({
    id: IdentifierSchema,
    fullName: z.string().trim().min(1).max(120),
    phoneNumber: PhoneNumberSchema,
    email: EmailAddressSchema.nullable(),
    preferredLanguage: LanguageCodeSchema,
    phoneVerifiedAt: UtcTimestampSchema.nullable(),
  })
  .strict();

export const CustomerInternalNoteSchema = z
  .object({
    id: IdentifierSchema,
    shopId: IdentifierSchema,
    customerId: IdentifierSchema,
    authorName: z.string().trim().min(1).max(120),
    note: z.string().trim().min(1).max(2000),
    createdAt: UtcTimestampSchema,
  })
  .strict();

export const PickupWindowSchema = z
  .object({
    pickupDate: DateOnlySchema,
    startTime: TimeOfDaySchema,
    endTime: TimeOfDaySchema,
  })
  .strict()
  .refine((window) => window.startTime < window.endTime, {
    message: 'Pickup window start time must be earlier than its end time.',
    path: ['endTime'],
  });

export const OrderStatusSchema = z.enum([
  'requested',
  'accepted',
  'preparing',
  'ready',
  'collected',
  'rejected',
  'cancelled',
]);
export const OrderTransitionTargetSchema = z.enum([
  'accepted',
  'preparing',
  'ready',
  'collected',
  'rejected',
  'cancelled',
]);

export const MAX_ORDER_SELLING_UNIT_QUANTITY = 999_999_999_999;
export const OrderSellingUnitQuantitySchema = z
  .number()
  .int()
  .positive()
  .max(MAX_ORDER_SELLING_UNIT_QUANTITY);

export const OrderItemSchema = z
  .object({
    id: IdentifierSchema,
    productId: IdentifierSchema,
    productNameSnapshot: z.string().trim().min(1).max(120),
    quantityBaseUnits: PositiveQuantitySchema,
    baseUnit: CanonicalBaseUnitSchema,
    sellingUnitId: IdentifierSchema,
    sellingUnitCode: z.string().regex(/^[a-z][a-z0-9_-]{0,19}$/),
    sellingUnitNameSnapshot: z.string().trim().min(1).max(60),
    sellingUnitQuantity: OrderSellingUnitQuantitySchema,
    sellingUnitBaseQuantity: PositiveQuantitySchema,
    unitPricePaise: MoneyPaiseSchema,
    lineTotalPaise: MoneyPaiseSchema,
  })
  .strict();

export const OrderSchema = z
  .object({
    id: IdentifierSchema,
    orderNumber: z.string().trim().min(1).max(32),
    customerId: IdentifierSchema,
    status: OrderStatusSchema,
    items: z.array(OrderItemSchema).min(1),
    pickupWindow: PickupWindowSchema,
    subtotalPaise: MoneyPaiseSchema,
    totalPaise: MoneyPaiseSchema,
    customerNote: z.string().trim().max(1000).optional(),
    createdAt: UtcTimestampSchema,
    updatedAt: UtcTimestampSchema,
  })
  .strict();

export const OrderStatusTimelineEventSchema = z
  .object({
    status: OrderStatusSchema,
    occurredAt: UtcTimestampSchema,
    actorId: IdentifierSchema.nullable().optional(),
  })
  .strict();

export const OrderDraftItemSchema = z
  .object({
    productId: IdentifierSchema,
    sellingUnitId: IdentifierSchema,
    sellingUnitQuantity: OrderSellingUnitQuantitySchema,
  })
  .strict();

export const OrderDraftSchema = z
  .object({
    shopId: IdentifierSchema,
    idempotencyKey: IdentifierSchema,
    items: z.array(OrderDraftItemSchema).min(1).max(50),
    pickupWindow: PickupWindowSchema.optional(),
    customerNote: z.string().trim().max(1000).optional(),
  })
  .strict();

export const ORDER_DRAFT_STORAGE_KEY = 'maramaralu.order-draft.v1';

export const PaymentStatusSchema = z.enum([
  'pending',
  'completed',
  'failed',
  'refunded',
  'partially_refunded',
]);
export const PaymentMethodSchema = z.enum(['cash', 'upi', 'other']);
export const PaymentAdjustmentTypeSchema = z.enum(['refund', 'correction']);
export const PaymentAdjustmentDirectionSchema = z.enum(['debit', 'credit']);

export const PaymentSchema = z
  .object({
    id: IdentifierSchema,
    orderId: IdentifierSchema,
    amountPaise: PositiveMoneyPaiseSchema,
    status: PaymentStatusSchema,
    method: PaymentMethodSchema,
    reference: z.string().trim().max(120).optional(),
    note: z.string().trim().max(500).optional(),
    recordedBy: IdentifierSchema.nullable(),
    paidAt: UtcTimestampSchema.nullable(),
    createdAt: UtcTimestampSchema,
  })
  .strict()
  .superRefine((payment, context) => {
    const paidStatuses = ['completed', 'refunded', 'partially_refunded'];
    if (paidStatuses.includes(payment.status) && payment.paidAt === null) {
      context.addIssue({
        code: 'custom',
        message: 'Completed or refunded payments must include the paid timestamp.',
        path: ['paidAt'],
      });
    }
    if ((payment.status === 'pending' || payment.status === 'failed') && payment.paidAt !== null) {
      context.addIssue({
        code: 'custom',
        message: 'Pending or failed payments cannot include a paid timestamp.',
        path: ['paidAt'],
      });
    }
  });

export const PaymentAdjustmentSchema = z
  .object({
    id: IdentifierSchema,
    paymentId: IdentifierSchema,
    orderId: IdentifierSchema,
    type: PaymentAdjustmentTypeSchema,
    direction: PaymentAdjustmentDirectionSchema,
    amountPaise: PositiveMoneyPaiseSchema,
    method: PaymentMethodSchema,
    reference: z.string().trim().max(120).optional(),
    note: z.string().trim().min(1).max(500),
    recordedBy: IdentifierSchema.nullable(),
    createdAt: UtcTimestampSchema,
  })
  .strict()
  .superRefine((adjustment, context) => {
    if (adjustment.type === 'refund' && adjustment.direction !== 'debit') {
      context.addIssue({
        code: 'custom',
        message: 'A refund must reduce the order payment balance.',
        path: ['direction'],
      });
    }
  });

export const StockMovementDirectionSchema = z.enum(['in', 'out']);
export const StockMovementReasonSchema = z.enum([
  'purchase',
  'order_reservation',
  'order_release',
  'sale',
  'adjustment',
  'waste',
  'damage',
  'correction',
  'return',
]);

export const StockMovementSchema = z
  .object({
    id: IdentifierSchema,
    shopId: IdentifierSchema,
    productId: IdentifierSchema,
    actorId: IdentifierSchema.nullable(),
    direction: StockMovementDirectionSchema,
    reason: StockMovementReasonSchema,
    quantityBaseUnits: PositiveQuantitySchema,
    baseUnit: CanonicalBaseUnitSchema,
    entryUnitId: IdentifierSchema.nullable().optional(),
    entryUnitQuantity: PositiveQuantitySchema.nullable().optional(),
    sourcePurchaseId: IdentifierSchema.nullable().optional(),
    idempotencyKey: IdentifierSchema,
    note: z.string().trim().max(500).optional(),
    createdAt: UtcTimestampSchema,
  })
  .strict();

export const PurchaseStatusSchema = z.enum(['draft', 'received', 'cancelled']);

export const PurchaseItemSchema = z
  .object({
    productId: IdentifierSchema,
    quantityBaseUnits: PositiveQuantitySchema,
    baseUnit: CanonicalBaseUnitSchema,
    unitCostPaise: MoneyPaiseSchema,
    lineTotalPaise: MoneyPaiseSchema,
    entryUnitId: IdentifierSchema.nullable().optional(),
    entryUnitQuantity: PositiveQuantitySchema.nullable().optional(),
  })
  .strict();

export const PurchaseSchema = z
  .object({
    id: IdentifierSchema,
    shopId: IdentifierSchema,
    supplierName: z.string().trim().max(120).optional(),
    invoiceReference: z.string().trim().max(120).optional(),
    note: z.string().trim().max(500).optional(),
    status: PurchaseStatusSchema,
    items: z.array(PurchaseItemSchema).min(1),
    totalPaise: MoneyPaiseSchema,
    purchasedAt: UtcTimestampSchema,
    receivedAt: UtcTimestampSchema.nullable(),
    createdBy: IdentifierSchema.nullable(),
    createdAt: UtcTimestampSchema,
  })
  .strict();

export const ExpenseCategorySchema = z.enum([
  'rent',
  'utilities',
  'transport',
  'supplies',
  'wages',
  'other',
]);

export const ExpenseSchema = z
  .object({
    id: IdentifierSchema,
    shopId: IdentifierSchema,
    title: z.string().trim().min(1).max(120),
    category: ExpenseCategorySchema,
    amountPaise: PositiveMoneyPaiseSchema,
    paymentMethod: PaymentMethodSchema,
    incurredAt: UtcTimestampSchema,
    receiptPath: z.string().trim().min(1).max(512).nullable().optional(),
    note: z.string().trim().max(500).optional(),
    createdBy: IdentifierSchema.nullable(),
    createdAt: UtcTimestampSchema,
  })
  .strict();

export const ReportTypeSchema = z.enum(['sales', 'inventory', 'orders', 'expenses']);

export const ShopPermissionSchema = z.enum([
  'manage_catalog',
  'view_inventory',
  'manage_inventory',
  'view_orders',
  'manage_orders',
  'view_customers',
  'manage_customers',
  'view_payments',
  'manage_payments',
  'view_finances',
  'manage_finances',
]);

export const OwnerDashboardResponseSchema = z
  .object({
    timezone: z.literal('Asia/Kolkata'),
    businessDate: DateOnlySchema,
    generatedAt: UtcTimestampSchema,
    cards: z
      .object({
        paidSalesTodayPaise: MoneyPaiseSchema.nullable(),
        requestedOrders: z.number().int().nonnegative().nullable(),
        activeOrders: z.number().int().nonnegative().nullable(),
        readyOrders: z.number().int().nonnegative().nullable(),
        lowStockProducts: z.number().int().nonnegative().nullable(),
        unpaidOrPartiallyPaidOrders: z.number().int().nonnegative().nullable(),
      })
      .strict(),
    recentOrders: z
      .array(
        z
          .object({
            id: IdentifierSchema,
            orderNumber: z.string().trim().min(1).max(32),
            status: OrderStatusSchema,
            totalPaise: MoneyPaiseSchema,
            pickupDate: DateOnlySchema,
            pickupStartTime: TimeOfDaySchema,
            pickupEndTime: TimeOfDaySchema,
            createdAt: UtcTimestampSchema,
          })
          .strict(),
      )
      .max(10),
    todaysPickupSchedule: z
      .array(
        z
          .object({
            id: IdentifierSchema,
            orderNumber: z.string().trim().min(1).max(32),
            status: OrderStatusSchema,
            pickupStartTime: TimeOfDaySchema,
            pickupEndTime: TimeOfDaySchema,
          })
          .strict(),
      )
      .max(100),
    inventorySummary: z
      .object({
        totalProducts: z.number().int().nonnegative(),
        lowStockProducts: z.number().int().nonnegative(),
        zeroStockProducts: z.number().int().nonnegative(),
      })
      .strict()
      .nullable(),
  })
  .strict();

export const ShopStaffMemberSchema = z
  .object({
    membershipId: IdentifierSchema,
    userId: IdentifierSchema,
    fullName: z.string().trim().min(1).max(120),
    email: EmailAddressSchema.nullable(),
    phoneNumber: PhoneNumberSchema,
    status: z.enum(['invited', 'active', 'suspended']),
    permissions: z.array(ShopPermissionSchema).max(11),
  })
  .strict();

export const FinancialReportFiltersSchema = z
  .object({
    shopId: IdentifierSchema,
    startDate: DateOnlySchema,
    endDateExclusive: DateOnlySchema,
  })
  .strict()
  .refine((filters) => filters.startDate < filters.endDateExclusive, {
    message: 'Report end date must be after its start date.',
    path: ['endDateExclusive'],
  })
  .refine(
    (filters) =>
      new Date(`${filters.endDateExclusive}T00:00:00.000Z`).getTime() -
        new Date(`${filters.startDate}T00:00:00.000Z`).getTime() <=
      367 * 24 * 60 * 60 * 1000,
    {
      message: 'Report date range cannot exceed 367 days.',
      path: ['endDateExclusive'],
    },
  );

export const ReportFiltersSchema = z
  .object({
    type: ReportTypeSchema,
    startDate: DateOnlySchema,
    endDate: DateOnlySchema,
    categoryId: IdentifierSchema.optional(),
    productId: IdentifierSchema.optional(),
  })
  .strict()
  .refine((filters) => filters.startDate <= filters.endDate, {
    message: 'Report start date must be on or before its end date.',
    path: ['endDate'],
  });

export const ConversationSchema = z
  .object({
    id: IdentifierSchema,
    customerId: IdentifierSchema,
    createdAt: UtcTimestampSchema,
    updatedAt: UtcTimestampSchema,
  })
  .strict();

export const ConversationParticipantSchema = z
  .object({
    conversationId: IdentifierSchema,
    userId: IdentifierSchema,
    role: UserRoleSchema,
    language: LanguageCodeSchema,
    joinedAt: UtcTimestampSchema,
  })
  .strict();

const MessageCommonSchema = z.object({
  id: IdentifierSchema,
  conversationId: IdentifierSchema,
  senderId: IdentifierSchema,
  originalLanguage: LanguageCodeSchema,
  createdAt: UtcTimestampSchema,
});

export const TextMessageSchema = MessageCommonSchema.extend({
  type: z.literal('text'),
  originalText: z.string().trim().min(1).max(10000),
}).strict();

export const VoiceMessageSchema = MessageCommonSchema.extend({
  type: z.literal('voice'),
  originalText: z.string().trim().max(10000).optional(),
  mediaObjectPath: z.string().trim().min(1).max(512),
}).strict();

export const MessageSchema = z.discriminatedUnion('type', [TextMessageSchema, VoiceMessageSchema]);

export const TranslationMetadataSchema = z
  .object({
    id: IdentifierSchema,
    messageId: IdentifierSchema,
    sourceLanguage: LanguageCodeSchema,
    targetLanguage: LanguageCodeSchema,
    translatedText: z.string().trim().min(1).max(10000),
    provider: z.string().trim().min(1).max(80),
    model: z.string().trim().max(120).optional(),
    translatedAt: UtcTimestampSchema,
  })
  .strict()
  .refine((translation) => translation.sourceLanguage !== translation.targetLanguage, {
    message: 'Source and target languages must be different.',
    path: ['targetLanguage'],
  });

export type LanguagePreferences = z.infer<typeof LanguagePreferencesSchema>;
export type ShopSettings = z.infer<typeof ShopSettingsSchema>;
export type ShopConfigurationInput = z.infer<typeof ShopConfigurationInputSchema>;
export type PickupSchedulingSettings = z.infer<typeof PickupSchedulingSettingsSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type ProductCategory = z.infer<typeof ProductCategorySchema>;
export type ProductAvailability = z.infer<typeof ProductAvailabilitySchema>;
export type ProductSellingUnit = z.infer<typeof ProductSellingUnitSchema>;
export type Product = z.infer<typeof ProductSchema>;
export type StockBalance = z.infer<typeof StockBalanceSchema>;
export type CustomerProfile = z.infer<typeof CustomerProfileSchema>;
export type CustomerAddress = z.infer<typeof CustomerAddressSchema>;
export type CustomerDirectoryEntry = z.infer<typeof CustomerDirectoryEntrySchema>;
export type CustomerInternalNote = z.infer<typeof CustomerInternalNoteSchema>;
export type PickupWindow = z.infer<typeof PickupWindowSchema>;
export type OrderStatus = z.infer<typeof OrderStatusSchema>;
export type OrderTransitionTarget = z.infer<typeof OrderTransitionTargetSchema>;
export type OrderStatusTimelineEvent = z.infer<typeof OrderStatusTimelineEventSchema>;
export type OrderDraftItem = z.infer<typeof OrderDraftItemSchema>;
export type OrderDraft = z.infer<typeof OrderDraftSchema>;
export type OrderItem = z.infer<typeof OrderItemSchema>;
export type Order = z.infer<typeof OrderSchema>;
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;
export type Payment = z.infer<typeof PaymentSchema>;
export type PaymentAdjustment = z.infer<typeof PaymentAdjustmentSchema>;
export type StockMovementDirection = z.infer<typeof StockMovementDirectionSchema>;
export type StockMovementReason = z.infer<typeof StockMovementReasonSchema>;
export type StockMovement = z.infer<typeof StockMovementSchema>;
export type PurchaseStatus = z.infer<typeof PurchaseStatusSchema>;
export type PurchaseItem = z.infer<typeof PurchaseItemSchema>;
export type Purchase = z.infer<typeof PurchaseSchema>;
export type ExpenseCategory = z.infer<typeof ExpenseCategorySchema>;
export type Expense = z.infer<typeof ExpenseSchema>;
export type ReportType = z.infer<typeof ReportTypeSchema>;
export type ReportFilters = z.infer<typeof ReportFiltersSchema>;
export type FinancialReportFilters = z.infer<typeof FinancialReportFiltersSchema>;
export type ShopPermission = z.infer<typeof ShopPermissionSchema>;
export type OwnerDashboardResponse = z.infer<typeof OwnerDashboardResponseSchema>;
export type ShopStaffMember = z.infer<typeof ShopStaffMemberSchema>;
export type Conversation = z.infer<typeof ConversationSchema>;
export type ConversationParticipant = z.infer<typeof ConversationParticipantSchema>;
export type TextMessage = z.infer<typeof TextMessageSchema>;
export type VoiceMessage = z.infer<typeof VoiceMessageSchema>;
export type Message = z.infer<typeof MessageSchema>;
export type TranslationMetadata = z.infer<typeof TranslationMetadataSchema>;
