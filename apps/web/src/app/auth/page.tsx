'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CountryCode } from 'libphonenumber-js';

import {
  EmailPasswordSignInSchema,
  PhoneOtpRequestSchema,
  PhoneOtpVerificationSchema,
} from '@maramaralu/domain';

import { LanguageSelector } from '../../components/language-selector';
import { BrandIcon } from '../../components/brand-icon';
import type { BrandIconName } from '../../components/brand-icon';
import { Button, TextInput } from '../../components/ui';
import { useAuth } from '../../auth/auth-provider';
import {
  getCountryOptions,
  parseValidPhoneNumber,
  type CountryOption,
} from '../../auth/phone-number';

type SignInMode = 'phone' | 'email';
type EmailAuthIntent = 'signIn' | 'signUp';
type SocialProvider = {
  id: 'facebook' | 'google' | 'twitter';
  icon: BrandIconName;
  label: string;
};

const socialProviders = [
  { id: 'facebook', icon: 'facebook', label: 'Facebook' },
  { id: 'google', icon: 'google', label: 'Google' },
  { id: 'twitter', icon: 'x', label: 'X (Twitter)' },
] as const satisfies readonly SocialProvider[];

export default function AuthPage() {
  const { i18n, t } = useTranslation();
  const passwordToggleLabels = {
    show: t('auth.showPassword'),
    hide: t('auth.hidePassword'),
  };
  const router = useRouter();
  const { client, error: configurationError, profile, refresh, role, status, user } = useAuth();
  const [country, setCountry] = useState<CountryCode>('IN');
  const [countries, setCountries] = useState<CountryOption[]>([
    { code: 'IN', name: 'India', callingCode: '91' },
  ]);

  useEffect(() => {
    setCountries(getCountryOptions(i18n.resolvedLanguage ?? 'en'));
  }, [i18n.resolvedLanguage]);
  const [mode, setMode] = useState<SignInMode>('phone');
  const [emailIntent, setEmailIntent] = useState<EmailAuthIntent>('signIn');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [callbackFailed, setCallbackFailed] = useState(false);

  useEffect(() => {
    setCallbackFailed(new URLSearchParams(window.location.search).get('error') === 'callback');
  }, []);

  useEffect(() => {
    if (!user || status === 'loading' || status === 'error') return;
    router.replace(
      profile
        ? role === 'owner'
          ? '/owner'
          : role === 'staff'
            ? '/staff'
            : '/account'
        : '/onboarding',
    );
  }, [profile, role, router, status, user]);

  async function sendPhoneCode() {
    setError(null);
    setMessage(null);
    const parsed = PhoneOtpRequestSchema.safeParse({
      phoneNumber: parseValidPhoneNumber(phoneNumber, country),
    });
    if (!parsed.success) {
      setError(t('validation.phoneNumber'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: requestError } = await client.auth.signInWithOtp({
        phone: parsed.data.phoneNumber,
        options: { shouldCreateUser: true },
      });
      if (requestError) throw requestError;
      setCodeSent(true);
      setMessage(t('auth.codeSent'));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function verifyPhoneCode() {
    setError(null);
    const parsed = PhoneOtpVerificationSchema.safeParse({
      phoneNumber: parseValidPhoneNumber(phoneNumber, country),
      token: verificationCode,
    });
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: verifyError } = await client.auth.verifyOtp({
        phone: parsed.data.phoneNumber,
        token: parsed.data.token,
        type: 'sms',
      });
      if (verifyError) throw verifyError;
      await refresh();
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithEmail() {
    setError(null);
    const parsed = EmailPasswordSignInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: signInError } = await client.auth.signInWithPassword(parsed.data);
      if (signInError) throw signInError;
      await refresh();
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function createStaffAccount() {
    setError(null);
    setMessage(null);
    if (password !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    if (password.length < 8) {
      setError(t('auth.passwordTooShort'));
      return;
    }

    const parsed = EmailPasswordSignInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const emailRedirectTo = new URL(
        '/auth/callback?next=/auth',
        window.location.origin,
      ).toString();
      const { error: signUpError } = await client.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: { emailRedirectTo },
      });
      if (signUpError) throw signUpError;
      setMessage(t('auth.accountCreated'));
    } catch (signUpError) {
      setError(signUpError instanceof Error ? signUpError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function recoverPassword() {
    setError(null);
    const parsedEmail = EmailPasswordSignInSchema.shape.email.safeParse(email);
    if (!parsedEmail.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const redirectTo = new URL(
        '/auth/callback?next=/auth/update-password',
        window.location.origin,
      );
      const { error: recoveryError } = await client.auth.resetPasswordForEmail(parsedEmail.data, {
        redirectTo: redirectTo.toString(),
      });
      if (recoveryError) throw recoveryError;
      setRecoverySent(true);
      setMessage(t('auth.recoverySent'));
    } catch (recoveryError) {
      setError(recoveryError instanceof Error ? recoveryError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithSocialProvider(provider: SocialProvider['id']) {
    setError(null);
    setMessage(null);
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const redirectTo = new URL('/auth/callback?next=/auth', window.location.origin);
      const { error: oauthError } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: redirectTo.toString() },
      });
      if (oauthError) throw oauthError;
    } catch (oauthError) {
      setError(oauthError instanceof Error ? oauthError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <aside className="auth-story">
          <Link className="auth-story__brand" href="/auth" aria-label={t('app.welcome')}>
            <span className="auth-story__mark" aria-hidden="true">
              M
            </span>
            <span>
              <strong>Maramaralu</strong>
              <small>Business Suite</small>
            </span>
          </Link>
          <div className="auth-story__copy">
            <p className="auth-story__eyebrow">{t('app.customerOrdering')}</p>
            <h2>Maramaralu Business Suite</h2>
            <p>{t('app.storefrontDescription')}</p>
          </div>
          <div className="auth-story__gallery" aria-hidden="true">
            <div className="auth-story__photo auth-story__photo--main">
              <Image
                src="/images/storefront/muri-serving.webp"
                alt=""
                fill
                loading="eager"
                sizes="(max-width: 52rem) 40vw, 24rem"
              />
            </div>
            <div className="auth-story__photo auth-story__photo--detail">
              <Image
                src="/images/storefront/puffed-rice-detail.webp"
                alt=""
                fill
                sizes="(max-width: 52rem) 30vw, 11rem"
              />
            </div>
            <div className="auth-story__photo auth-story__photo--snack">
              <Image
                src="/images/storefront/jhal-muri-serving.webp"
                alt=""
                fill
                sizes="(max-width: 52rem) 30vw, 11rem"
              />
            </div>
          </div>
          <p className="auth-story__caption">{t('app.imageUseNote')}</p>
        </aside>

        <section className="auth-card ds-stack" aria-labelledby="auth-heading">
          <div className="auth-card__header">
            <p className="ds-eyebrow">{t('app.welcome')}</p>
            <LanguageSelector compact />
          </div>
          <h1 id="auth-heading">
            {mode === 'email' && emailIntent === 'signUp'
              ? t('auth.createAccount')
              : t('auth.title')}
          </h1>

          <div className="auth-mode-switch" role="group" aria-label={t('auth.title')}>
            <Button
              type="button"
              disabled={busy}
              variant={mode === 'phone' ? 'primary' : 'secondary'}
              aria-pressed={mode === 'phone'}
              onClick={() => {
                setMode('phone');
                setError(null);
                setMessage(null);
              }}
            >
              {t('auth.customerSignIn')}
            </Button>
            <Button
              type="button"
              disabled={busy}
              variant={mode === 'email' ? 'primary' : 'secondary'}
              aria-pressed={mode === 'email'}
              onClick={() => {
                setMode('email');
                setEmailIntent('signIn');
                setError(null);
                setMessage(null);
                setConfirmPassword('');
              }}
            >
              {t('auth.staffSignIn')}
            </Button>
          </div>

          {mode === 'phone' ? (
            <form
              className="auth-form ds-stack"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void (codeSent ? verifyPhoneCode() : sendPhoneCode());
              }}
            >
              <div className="auth-phone-field">
                <label className="ds-label" htmlFor="auth-phone">
                  {t('fields.phoneNumber')}
                  <span aria-hidden="true"> *</span>
                </label>
                <div className="auth-phone-control">
                  <select
                    className="auth-country-code-select"
                    aria-label={t('accessibility.countryCodeSelector')}
                    value={country}
                    onChange={(event) => {
                      const selectedCountry = countries.find(
                        ({ code }) => code === event.currentTarget.value,
                      );
                      if (!selectedCountry) return;
                      setCountry(selectedCountry.code);
                      setCodeSent(false);
                      setVerificationCode('');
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
                    id="auth-phone"
                    className="ds-input"
                    name="phone"
                    type="tel"
                    autoComplete="tel-national"
                    inputMode="tel"
                    placeholder="98765 43210"
                    required
                    value={phoneNumber}
                    onChange={(event) => {
                      setPhoneNumber(event.currentTarget.value);
                      setCodeSent(false);
                      setVerificationCode('');
                      setMessage(null);
                    }}
                    aria-describedby="auth-phone-help"
                  />
                </div>
                <p className="ds-help" id="auth-phone-help">
                  {t('help.phoneNumber')}
                </p>
              </div>
              {codeSent ? (
                <TextInput
                  id="auth-verification-code"
                  name="one-time-code"
                  type="text"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  required
                  value={verificationCode}
                  onChange={(event) => setVerificationCode(event.currentTarget.value)}
                  label={t('auth.verificationCode')}
                />
              ) : null}
              <Button type="submit" disabled={busy}>
                {codeSent ? t('auth.verifyCode') : t('auth.sendCode')}
              </Button>
            </form>
          ) : (
            <form
              className="auth-form ds-stack"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                if (emailIntent === 'signUp') {
                  void createStaffAccount();
                } else {
                  void (recoverySent ? recoverPassword() : signInWithEmail());
                }
              }}
            >
              <TextInput
                id="auth-email"
                name={emailIntent === 'signUp' ? 'email' : 'username'}
                type="email"
                autoComplete={emailIntent === 'signUp' ? 'email' : 'username'}
                required
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
                label={t('auth.email')}
              />
              {emailIntent === 'signUp' ? (
                <div className="auth-signup-passwords">
                  <TextInput
                    id="auth-password"
                    name="new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.currentTarget.value)}
                    label={t('auth.password')}
                    passwordToggleLabels={passwordToggleLabels}
                  />
                  <TextInput
                    id="auth-confirm-password"
                    name="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.currentTarget.value)}
                    label={t('auth.confirmPassword')}
                    passwordToggleLabels={passwordToggleLabels}
                  />
                </div>
              ) : !recoverySent ? (
                <TextInput
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                  label={t('auth.password')}
                  passwordToggleLabels={passwordToggleLabels}
                />
              ) : null}
              <div
                className={`ds-row${emailIntent === 'signUp' ? ' auth-submit-row--signup' : ''}`}
              >
                {emailIntent === 'signUp' ? (
                  <Button type="submit" disabled={busy}>
                    {t('auth.createAccount')}
                  </Button>
                ) : !recoverySent ? (
                  <Button type="submit" disabled={busy}>
                    {t('auth.signIn')}
                  </Button>
                ) : null}
                {emailIntent === 'signIn' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void recoverPassword()}
                  >
                    {t('auth.recoverPassword')}
                  </Button>
                ) : null}
              </div>
            </form>
          )}

          {mode === 'email' ? (
            <div className="auth-signup-prompt">
              <span>
                {emailIntent === 'signUp'
                  ? t('auth.alreadyHaveAccount')
                  : t('auth.dontHaveAccount')}
              </span>
              <button
                className="auth-text-button"
                type="button"
                disabled={busy}
                onClick={() => {
                  const nextIntent = emailIntent === 'signUp' ? 'signIn' : 'signUp';
                  setEmailIntent(nextIntent);
                  setRecoverySent(false);
                  setError(null);
                  setMessage(null);
                  if (nextIntent === 'signIn') setConfirmPassword('');
                }}
              >
                {emailIntent === 'signUp' ? t('auth.signIn') : t('auth.createAccount')}
              </button>
            </div>
          ) : null}
          {mode === 'email' ? (
            <>
              <div className="auth-social-divider" aria-hidden="true">
                <span>{t('auth.or')}</span>
              </div>
              <div className="auth-social">
                <p>{t('auth.socialSignInOrSignUp')}</p>
                <p className="auth-social-note">{t('auth.signupAccessNote')}</p>
                <div
                  className="auth-social-buttons"
                  role="group"
                  aria-label={t('auth.socialSignInOrSignUp')}
                >
                  {socialProviders.map(({ id, icon, label }) => (
                    <button
                      key={id}
                      className="auth-social-button"
                      type="button"
                      data-provider={id}
                      aria-label={t('auth.continueWithProvider', { provider: label })}
                      title={label}
                      disabled={busy || !client}
                      onClick={() => void signInWithSocialProvider(id)}
                    >
                      <BrandIcon name={icon} size={20} />
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {busy ? <p role="status">{t('auth.loading')}</p> : null}
          {callbackFailed ? (
            <p className="ds-error" role="alert">
              {t('validation.generic')}
            </p>
          ) : null}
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
          {configurationError && !client ? (
            <p className="ds-error" role="alert">
              {configurationError}
            </p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
