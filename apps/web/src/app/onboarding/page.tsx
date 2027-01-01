'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isSupportedLocale } from '@maramaralu/i18n';
import type { CountryCode } from 'libphonenumber-js';

import {
  PhoneOtpRequestSchema,
  PhoneOtpVerificationSchema,
  SaveMyProfileInputSchema,
} from '@maramaralu/domain';
import { saveMyProfile } from '@maramaralu/supabase';

import { useAuth } from '../../auth/auth-provider';
import {
  getCountryOptions,
  parseValidPhoneNumber,
  type CountryOption,
} from '../../auth/phone-number';
import { Button, TextInput } from '../../components/ui';
import { useLanguage } from '../../i18n/language-provider';
import { useShopSelection } from '../../shop/shop-selection-provider';

export default function OnboardingPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, error: authError, profile, role, status, user, refresh } = useAuth();
  const { locale, selectLocale } = useLanguage();
  const { selectedShopId } = useShopSelection();
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState<CountryCode>('IN');
  const [countries, setCountries] = useState<CountryOption[]>([
    { code: 'IN', name: 'India', callingCode: '91' },
  ]);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phoneVerificationCode, setPhoneVerificationCode] = useState('');
  const [phoneCodeSent, setPhoneCodeSent] = useState(false);
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const normalizedPhoneNumber = parseValidPhoneNumber(phoneNumber, country);
  const phoneVerified = Boolean(user?.phone_confirmed_at && user.phone === normalizedPhoneNumber);

  useEffect(() => {
    if (user?.phone) setPhoneNumber(user.phone);
    if (status === 'anonymous') router.replace('/auth');
    if (profile) {
      router.replace(role === 'owner' ? '/owner' : role === 'staff' ? '/staff' : '/account');
    }
  }, [profile, role, router, status, user]);

  useEffect(() => {
    setCountries(getCountryOptions(locale));
  }, [locale]);

  async function sendPhoneVerificationCode() {
    setError(null);
    setMessage(null);
    const parsed = PhoneOtpRequestSchema.safeParse({ phoneNumber: normalizedPhoneNumber });
    if (!parsed.success) {
      setError(t('validation.phoneNumber'));
      return;
    }
    if (!client) {
      setError(authError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await client.auth.updateUser({
        phone: parsed.data.phoneNumber,
      });
      if (updateError) throw updateError;
      setPhoneNumber(parsed.data.phoneNumber);
      setPhoneVerificationCode('');
      setPhoneCodeSent(true);
      setMessage(t('auth.codeSent'));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function verifyPhoneNumber() {
    setError(null);
    setMessage(null);
    const parsed = PhoneOtpVerificationSchema.safeParse({
      phoneNumber: normalizedPhoneNumber,
      token: phoneVerificationCode,
    });
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(authError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: verifyError } = await client.auth.verifyOtp({
        phone: parsed.data.phoneNumber,
        token: parsed.data.token,
        type: 'phone_change',
      });
      if (verifyError) throw verifyError;
      await refresh();
      setPhoneCodeSent(false);
      setMessage(t('auth.phoneVerified'));
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (!phoneVerified || !normalizedPhoneNumber) {
      setError(t('auth.phoneVerificationRequired'));
      return;
    }
    const hasAddress = addressLine1.trim().length > 0;
    const selectedAddressShopId = selectedShopId ?? undefined;

    if (hasAddress && !selectedAddressShopId) {
      setError(t('auth.shopAddressUnavailable'));
      return;
    }
    if (!client || !user) {
      setError(t('validation.generic'));
      return;
    }

    const candidate = {
      fullName,
      phoneNumber: normalizedPhoneNumber,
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
      await saveMyProfile(client, parsed.data, selectedAddressShopId);
      await refresh();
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
          <div className="auth-phone-field">
            <label className="ds-label" htmlFor="profile-phone">
              {t('fields.phoneNumber')}
              <span aria-hidden="true"> *</span>
            </label>
            <div className="auth-phone-control">
              <select
                className="auth-country-code-select"
                aria-label={t('accessibility.countryCodeSelector')}
                value={country}
                disabled={phoneVerified}
                onChange={(event) => {
                  const selectedCountry = countries.find(
                    ({ code }) => code === event.currentTarget.value,
                  );
                  if (!selectedCountry) return;
                  setCountry(selectedCountry.code);
                  setPhoneCodeSent(false);
                  setPhoneVerificationCode('');
                  setMessage(null);
                }}
              >
                {countries.map(({ code, name, callingCode }) => (
                  <option key={code} value={code}>
                    +{callingCode} {name}
                  </option>
                ))}
              </select>
              <input
                id="profile-phone"
                className="ds-input"
                name="phone"
                type="tel"
                autoComplete="tel-national"
                inputMode="tel"
                readOnly={phoneVerified}
                required
                value={phoneNumber}
                onChange={(event) => {
                  setPhoneNumber(event.currentTarget.value);
                  setPhoneCodeSent(false);
                  setPhoneVerificationCode('');
                  setMessage(null);
                }}
              />
            </div>
            <p className="ds-help">{t('help.phoneNumber')}</p>
          </div>
          {phoneVerified ? (
            <p className="ds-success" role="status">
              {t('auth.phoneVerified')}
            </p>
          ) : (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => void sendPhoneVerificationCode()}
              >
                {t('auth.sendCode')}
              </Button>
              {phoneCodeSent ? (
                <>
                  <TextInput
                    id="profile-phone-verification-code"
                    name="one-time-code"
                    type="text"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    required
                    value={phoneVerificationCode}
                    onChange={(event) => setPhoneVerificationCode(event.currentTarget.value)}
                    label={t('auth.verificationCode')}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void verifyPhoneNumber()}
                  >
                    {t('auth.verifyCode')}
                  </Button>
                </>
              ) : null}
              <p className="ds-help">{t('auth.phoneVerificationRequired')}</p>
            </>
          )}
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
          <Button type="submit" disabled={busy || !phoneVerified}>
            {busy ? t('auth.loading') : t('auth.saveProfile')}
          </Button>
          {message ? (
            <p className="ds-success" role="status">
              {message}
            </p>
          ) : null}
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
