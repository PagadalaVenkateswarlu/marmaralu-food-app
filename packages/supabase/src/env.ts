import { z } from 'zod';

import { IdentifierSchema } from '@maramaralu/domain';

const supabaseUrlSchema = z
  .string()
  .url()
  .refine(
    (value) => {
      const url = new URL(value);
      return (
        url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
      );
    },
    {
      message: 'must use HTTPS (HTTP is allowed only for localhost)',
    },
  );

const publishableKeySchema = z
  .string()
  .trim()
  .refine((value) => value.startsWith('sb_publishable_'), {
    message: 'must be a Supabase publishable key',
  });

const optionalShopIdSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  IdentifierSchema.optional(),
);

const webSupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKeySchema,
  NEXT_PUBLIC_DEFAULT_SHOP_ID: optionalShopIdSchema,
});

const nativeSupabaseEnvSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: supabaseUrlSchema,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKeySchema,
  EXPO_PUBLIC_DEFAULT_SHOP_ID: optionalShopIdSchema,
});

export type SupabasePublicConfig = {
  url: string;
  publishableKey: string;
  defaultShopId?: string;
};

function formatValidationError(error: z.ZodError): Error {
  const issues = error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  return new Error(`Invalid Supabase public environment: ${issues}`);
}

export function parseWebSupabaseEnv(input: unknown): SupabasePublicConfig {
  const result = webSupabaseEnvSchema.safeParse(input);
  if (!result.success) {
    throw formatValidationError(result.error);
  }

  return {
    url: result.data.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: result.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ...(result.data.NEXT_PUBLIC_DEFAULT_SHOP_ID
      ? { defaultShopId: result.data.NEXT_PUBLIC_DEFAULT_SHOP_ID }
      : {}),
  };
}

export function parseNativeSupabaseEnv(input: unknown): SupabasePublicConfig {
  const result = nativeSupabaseEnvSchema.safeParse(input);
  if (!result.success) {
    throw formatValidationError(result.error);
  }

  return {
    url: result.data.EXPO_PUBLIC_SUPABASE_URL,
    publishableKey: result.data.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ...(result.data.EXPO_PUBLIC_DEFAULT_SHOP_ID
      ? { defaultShopId: result.data.EXPO_PUBLIC_DEFAULT_SHOP_ID }
      : {}),
  };
}
