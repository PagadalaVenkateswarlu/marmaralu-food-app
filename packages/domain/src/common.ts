import { z } from 'zod';

export const IdentifierSchema = z.string().uuid();
export const IdempotencyKeySchema = z.string().uuid();

export const UserRoleSchema = z.enum(['customer', 'staff', 'owner']);
export const LanguageCodeSchema = z.enum(['te', 'en', 'hi', 'ta', 'kn', 'ml', 'or', 'bn']);
export const CanonicalBaseUnitSchema = z.enum(['gram', 'piece']);

export const PhoneNumberSchema = z
  .string()
  .regex(/^\+[1-9]\d{7,14}$/, 'Phone number must be in E.164 format.');
export const EmailAddressSchema = z.email();
export const DateOnlySchema = z.iso.date();
export const UtcTimestampSchema = z.iso.datetime({ offset: false });
export const TimeOfDaySchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

export const MoneyPaiseSchema = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER)
  .brand<'MoneyPaise'>();

export const PositiveMoneyPaiseSchema = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER)
  .brand<'MoneyPaise'>();

export const PositiveQuantitySchema = z.number().finite().positive().max(Number.MAX_SAFE_INTEGER);

export const NonNegativeQuantitySchema = z
  .number()
  .finite()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

export const UnitConversionSchema = z
  .object({
    code: z.string().regex(/^[a-z][a-z0-9_-]{0,19}$/),
    baseUnit: CanonicalBaseUnitSchema,
    baseQuantityPerUnit: PositiveQuantitySchema,
  })
  .strict();

export const CurrencySchema = z.literal('INR');

export type Identifier = z.infer<typeof IdentifierSchema>;
export type IdempotencyKey = z.infer<typeof IdempotencyKeySchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
export type LanguageCode = z.infer<typeof LanguageCodeSchema>;
export type CanonicalBaseUnit = z.infer<typeof CanonicalBaseUnitSchema>;
export type MoneyPaise = z.infer<typeof MoneyPaiseSchema>;
export type PositiveMoneyPaise = z.infer<typeof PositiveMoneyPaiseSchema>;
export type UnitConversion = z.infer<typeof UnitConversionSchema>;
