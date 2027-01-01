'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, TextInput } from '../../../components/ui';
import { useAuth } from '../../../auth/auth-provider';

export default function UpdatePasswordPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordToggleLabels = {
    show: t('auth.showPassword'),
    hide: t('auth.hidePassword'),
  };

  async function updatePassword() {
    setError(null);
    if (password.length < 8) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await client.auth.updateUser({ password });
      if (updateError) throw updateError;
      router.replace('/onboarding');
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ds-page">
      <section className="ds-section ds-stack" aria-labelledby="password-heading">
        <h1 id="password-heading">{t('auth.updatePassword')}</h1>
        <TextInput
          id="new-password"
          name="new-password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
          label={t('auth.password')}
          passwordToggleLabels={passwordToggleLabels}
        />
        <Button type="button" disabled={busy} onClick={() => void updatePassword()}>
          {busy ? t('auth.loading') : t('auth.updatePassword')}
        </Button>
        {error ? (
          <p className="ds-error" role="alert">
            {error}
          </p>
        ) : null}
      </section>
    </main>
  );
}
