import { z } from 'zod';

import { IdentifierSchema, PhoneNumberSchema } from './common.ts';

export const ShopOwnerApplicationInputSchema = z
  .object({
    storeName: z.string().trim().min(1).max(120),
    storeCity: z.string().trim().min(1).max(100),
    supportPhone: PhoneNumberSchema.nullable().optional(),
  })
  .strict();

export const ShopOwnerApplicationSchema = z
  .object({
    id: IdentifierSchema,
    storeName: z.string().trim().min(1).max(120),
    storeCity: z.string().trim().min(1).max(100),
    supportPhone: PhoneNumberSchema.nullable(),
    status: z.enum(['pending', 'approved', 'rejected']),
    shopId: IdentifierSchema.nullable(),
    createdAt: z.iso.datetime(),
  })
  .strict();

export type ShopOwnerApplicationInput = z.infer<typeof ShopOwnerApplicationInputSchema>;
export type ShopOwnerApplication = z.infer<typeof ShopOwnerApplicationSchema>;
