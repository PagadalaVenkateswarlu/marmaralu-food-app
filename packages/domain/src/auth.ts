import { z } from 'zod';

import {
  EmailAddressSchema,
  IdentifierSchema,
  LanguageCodeSchema,
  PhoneNumberSchema,
  UserRoleSchema,
} from './common.ts';

export const PhoneOtpRequestSchema = z.object({ phoneNumber: PhoneNumberSchema }).strict();

export const PhoneOtpVerificationSchema = z
  .object({
    phoneNumber: PhoneNumberSchema,
    token: z.string().trim().min(1).max(10),
  })
  .strict();

export const EmailPasswordSignInSchema = z
  .object({
    email: EmailAddressSchema,
    password: z.string().min(1).max(256),
  })
  .strict();

export const CustomerAddressInputSchema = z
  .object({
    label: z.string().trim().max(80).optional(),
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
  })
  .strict();

export const SaveMyProfileInputSchema = z
  .object({
    fullName: z.string().trim().min(1).max(120),
    phoneNumber: PhoneNumberSchema,
    email: EmailAddressSchema.nullable().optional(),
    preferredLanguage: LanguageCodeSchema,
    fallbackLanguages: z.array(LanguageCodeSchema).max(5).default([]),
    shopId: IdentifierSchema.nullable().optional(),
    address: CustomerAddressInputSchema.optional(),
  })
  .strict()
  .superRefine((input, context) => {
    if (input.address && !input.shopId) {
      context.addIssue({
        code: 'custom',
        message: 'A shop must be selected to save a customer address.',
        path: ['shopId'],
      });
    }

    const languages = [input.preferredLanguage, ...input.fallbackLanguages];
    if (new Set(languages).size !== languages.length) {
      context.addIssue({
        code: 'custom',
        message: 'Preferred and fallback languages must be unique.',
        path: ['fallbackLanguages'],
      });
    }
  });

export const ShopRoleSchema = UserRoleSchema.extract(['staff', 'owner']);
export const ShopMembershipAccessSchema = z
  .object({
    shopId: IdentifierSchema,
    role: ShopRoleSchema,
  })
  .strict();

export type CustomerAddressInput = z.infer<typeof CustomerAddressInputSchema>;
export type SaveMyProfileInput = z.infer<typeof SaveMyProfileInputSchema>;
export type ShopMembershipAccess = z.infer<typeof ShopMembershipAccessSchema>;

export type ProtectedArea = 'account' | 'orders' | 'staff' | 'owner';

export function resolveUserRole(activeMembershipRoles: readonly ('staff' | 'owner')[]) {
  if (activeMembershipRoles.includes('owner')) return 'owner' as const;
  if (activeMembershipRoles.includes('staff')) return 'staff' as const;
  return 'customer' as const;
}

export function canAccessProtectedArea(
  role: z.infer<typeof UserRoleSchema> | null,
  area: ProtectedArea,
): boolean {
  if (!role) return false;
  if (area === 'account') return role === 'customer';
  if (area === 'orders') return role === 'customer';
  if (area === 'staff') return role === 'staff' || role === 'owner';
  return role === 'owner';
}
