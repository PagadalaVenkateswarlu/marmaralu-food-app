'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  EmailPasswordSignInSchema,
  PhoneOtpRequestSchema,
  PhoneOtpVerificationSchema,
} from '@maramaralu/domain';

import { LanguageSelector } from '../../components/language-selector';
import { Button, TextInput } from '../../components/ui';
import { useAuth } from '../../auth/auth-provider';

type SignInMode = 'phone' | 'email';

export default function AuthPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, error: configurationError, profile, refresh, role, status, user } = useAuth();
  const [mode, setMode] = useState<SignInMode>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    const parsed = PhoneOtpRequestSchema.safeParse({ phoneNumber });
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
      phoneNumber,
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
      router.replace('/onboarding');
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
      router.replace('/onboarding');
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : t('validation.generic'));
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

  return (
    <main className="ds-page">
      <section className="ds-section ds-stack" aria-labelledby="auth-heading">
        <p className="ds-eyebrow">{t('app.welcome')}</p>
        <h1 id="auth-heading">{t('auth.title')}</h1>
        <p className="ds-muted">{t('auth.inviteOnly')}</p>
        <LanguageSelector />

        <div className="ds-row" role="group" aria-label={t('auth.title')}>
          <Button
            type="button"
            variant={mode === 'phone' ? 'primary' : 'secondary'}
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
            variant={mode === 'email' ? 'primary' : 'secondary'}
            onClick={() => {
              setMode('email');
              setError(null);
              setMessage(null);
            }}
          >
            {t('auth.staffSignIn')}
          </Button>
        </div>

        {mode === 'phone' ? (
          <div className="ds-stack">
            <TextInput
              id="auth-phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              required
              value={phoneNumber}
              onChange={(event) => setPhoneNumber(event.currentTarget.value)}
              label={t('fields.phoneNumber')}
              helperText="+91…"
            />
            {codeSent ? (
              <TextInput
                id="auth-verification-code"
                type="text"
                autoComplete="one-time-code"
                inputMode="numeric"
                required
                value={verificationCode}
                onChange={(event) => setVerificationCode(event.currentTarget.value)}
                label={t('auth.verificationCode')}
              />
            ) : null}
            <Button
              type="button"
              disabled={busy}
              onClick={() => void (codeSent ? verifyPhoneCode() : sendPhoneCode())}
            >
              {codeSent ? t('auth.verifyCode') : t('auth.sendCode')}
            </Button>
          </div>
        ) : (
          <div className="ds-stack">
            <TextInput
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              label={t('auth.email')}
            />
            {!recoverySent ? (
              <TextInput
                id="auth-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.currentTarget.value)}
                label={t('auth.password')}
              />
            ) : null}
            <div className="ds-row">
              {!recoverySent ? (
                <Button type="button" disabled={busy} onClick={() => void signInWithEmail()}>
                  {t('auth.signIn')}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => void recoverPassword()}
              >
                {t('auth.recoverPassword')}
              </Button>
            </div>
          </div>
        )}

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
    </main>
  );
}
