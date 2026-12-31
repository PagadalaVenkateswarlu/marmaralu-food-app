import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { SaveMyProfileInputSchema } from '@maramaralu/domain';
import { saveMyProfile } from '@maramaralu/supabase';

import { Button, TextInputField } from '../src/components/ui';
import { useAuth } from '../src/auth/auth-provider';
import { useLanguage } from '../src/i18n/language-provider';
import { getNativeSupabaseEnv } from '../src/lib/supabase/public-env';
import { colors, spacing, typography } from '../src/theme/tokens';

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, profile, role, status, user, refresh } = useAuth();
  const { locale } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.phone) setPhoneNumber(user.phone);
    if (status === 'anonymous') router.replace('/sign-in');
    if (profile) {
      router.replace(role === 'owner' ? '/owner' : role === 'staff' ? '/staff' : '/account');
    }
  }, [profile, role, router, status, user]);

  async function submitProfile() {
    setError(null);
    const hasAddress = addressLine1.trim().length > 0;
    let defaultShopId: string | undefined;
    if (hasAddress) {
      try {
        defaultShopId = getNativeSupabaseEnv().defaultShopId;
      } catch (configurationError) {
        setError(
          configurationError instanceof Error
            ? configurationError.message
            : t('validation.generic'),
        );
        return;
      }
      if (!defaultShopId) {
        setError(t('auth.shopAddressUnavailable'));
        return;
      }
    }

    if (!client || !user) {
      setError(t('validation.generic'));
      return;
    }

    const candidate = {
      fullName,
      phoneNumber,
      email: user.email ?? null,
      preferredLanguage: locale,
      fallbackLanguages: [],
      ...(hasAddress
        ? {
            address: {
              addressLine1,
              ...(addressLine2 ? { addressLine2 } : {}),
              locality,
              city,
              state,
              ...(postalCode ? { postalCode } : {}),
              ...(deliveryNotes ? { deliveryNotes } : {}),
            },
          }
        : {}),
    };
    const parsed = SaveMyProfileInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }

    setBusy(true);
    try {
      await saveMyProfile(client, parsed.data, defaultShopId);
      await refresh();
      router.replace('/account');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  if (status === 'loading' || status === 'anonymous' || profile) {
    return (
      <View style={styles.center}>
        <Text>{t('auth.loading')}</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('auth.onboardingTitle')}
        </Text>
        <Text style={styles.description}>{t('auth.addressOptional')}</Text>
        <TextInputField
          label={t('auth.fullName')}
          value={fullName}
          onChangeText={setFullName}
          autoComplete="name"
          textContentType="name"
        />
        <TextInputField
          label={t('fields.phoneNumber')}
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          editable={!user?.phone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
        />
        <Text style={styles.section}>{t('auth.addressOptional')}</Text>
        <TextInputField
          label={t('auth.addressLine1')}
          value={addressLine1}
          onChangeText={setAddressLine1}
          autoComplete="street-address"
        />
        <TextInputField
          label={t('auth.addressLine2')}
          value={addressLine2}
          onChangeText={setAddressLine2}
        />
        <TextInputField
          label={t('auth.locality')}
          value={locality}
          onChangeText={setLocality}
          autoComplete="address-line1"
        />
        <TextInputField label={t('auth.city')} value={city} onChangeText={setCity} />
        <TextInputField label={t('auth.state')} value={state} onChangeText={setState} />
        <TextInputField
          label={t('auth.postalCode')}
          value={postalCode}
          onChangeText={setPostalCode}
          keyboardType="number-pad"
          autoComplete="postal-code"
        />
        <TextInputField
          label={t('auth.deliveryNotes')}
          value={deliveryNotes}
          onChangeText={setDeliveryNotes}
        />
        <Button
          label={busy ? t('auth.loading') : t('auth.saveProfile')}
          disabled={busy}
          onPress={() => void submitProfile()}
        />
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
  },
  section: {
    marginTop: spacing.sm,
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
  error: {
    color: colors.danger,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
