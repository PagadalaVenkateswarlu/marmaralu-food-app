'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isSupportedLocale } from '@maramaralu/i18n';

import { SaveMyProfileInputSchema } from '@maramaralu/domain';
import { saveMyProfile } from '@maramaralu/supabase';

import { useAuth } from '../../auth/auth-provider';
import { Button, TextInput } from '../../components/ui';
import { useLanguage } from '../../i18n/language-provider';
import { getWebSupabaseEnv } from '../../lib/supabase/public-env';

export default function OnboardingPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, error: authError, profile, role, status, user, refresh } = useAuth();
  const { locale, selectLocale } = useLanguage();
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
    if (status === 'anonymous') router.replace('/auth');
    if (profile) {
      router.replace(role === 'owner' ? '/owner' : role === 'staff' ? '/staff' : '/account');
    }
  }, [profile, role, router, status, user]);

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const hasAddress = addressLine1.trim().length > 0;
    let defaultShopId: string | undefined;
    try {
      defaultShopId = getWebSupabaseEnv().defaultShopId;
    } catch (configurationError) {
      if (hasAddress) {
        setError(
          configurationError instanceof Error
            ? configurationError.message
            : t('validation.generic'),
        );
        return;
      }
    }

    if (hasAddress && !defaultShopId) {
      setError(t('auth.shopAddressUnavailable'));
      return;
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
      <main className="ds-page" aria-live="polite">
        <p>{t('auth.loading')}</p>
      </main>
    );
  }

  if (status === 'error') {
    return (
      <main className="ds-page">
        <section className="ds-section ds-stack">
          <p className="ds-error" role="alert">
            {authError ?? t('validation.generic')}
          </p>
          <Button type="button" onClick={() => void refresh().catch(() => undefined)}>
            {t('actions.retry')}
          </Button>
        </section>
      </main>
    );
  }

  return (
    <main className="ds-page">
      <section className="ds-section ds-stack" aria-labelledby="onboarding-heading">
        <h1 id="onboarding-heading">{t('auth.onboardingTitle')}</h1>
        <p className="ds-muted">{t('auth.addressOptional')}</p>
        <form className="ds-stack" onSubmit={(event) => void submitProfile(event)}>
          <TextInput
            id="profile-name"
            autoComplete="name"
            required
            value={fullName}
            onChange={(event) => setFullName(event.currentTarget.value)}
            label={t('auth.fullName')}
          />
          <TextInput
            id="profile-phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            readOnly={Boolean(user?.phone)}
            required
            value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.currentTarget.value)}
            label={t('fields.phoneNumber')}
          />
          <div className="ds-field">
            <label className="ds-label" htmlFor="profile-language">
              {t('language.label')}
            </label>
            <select
              id="profile-language"
              className="ds-input"
              value={locale}
              onChange={(event) => {
                const nextLocale = event.currentTarget.value;
                if (isSupportedLocale(nextLocale)) void selectLocale(nextLocale);
              }}
            >
              <option value="te">తెలుగు</option>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>
          <fieldset className="ds-stack">
            <legend>{t('auth.addressOptional')}</legend>
            <TextInput
              id="profile-address-line-1"
              autoComplete="address-line1"
              value={addressLine1}
              onChange={(event) => setAddressLine1(event.currentTarget.value)}
              label={t('auth.addressLine1')}
            />
            <TextInput
              id="profile-address-line-2"
              autoComplete="address-line2"
              value={addressLine2}
              onChange={(event) => setAddressLine2(event.currentTarget.value)}
              label={t('auth.addressLine2')}
            />
            <TextInput
              id="profile-locality"
              autoComplete="address-level3"
              value={locality}
              onChange={(event) => setLocality(event.currentTarget.value)}
              label={t('auth.locality')}
            />
            <TextInput
              id="profile-city"
              autoComplete="address-level2"
              value={city}
              onChange={(event) => setCity(event.currentTarget.value)}
              label={t('auth.city')}
            />
            <TextInput
              id="profile-state"
              autoComplete="address-level1"
              value={state}
              onChange={(event) => setState(event.currentTarget.value)}
              label={t('auth.state')}
            />
            <TextInput
              id="profile-postal-code"
              autoComplete="postal-code"
              inputMode="numeric"
              value={postalCode}
              onChange={(event) => setPostalCode(event.currentTarget.value)}
              label={t('auth.postalCode')}
            />
            <TextInput
              id="profile-delivery-notes"
              value={deliveryNotes}
              onChange={(event) => setDeliveryNotes(event.currentTarget.value)}
              label={t('auth.deliveryNotes')}
            />
          </fieldset>
          <Button type="submit" disabled={busy}>
            {busy ? t('auth.loading') : t('auth.saveProfile')}
          </Button>
          {error ? (
            <p className="ds-error" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      </section>
    </main>
  );
}
