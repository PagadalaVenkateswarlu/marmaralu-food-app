'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from './ui';
import { useAuth } from '../auth/auth-provider';

export function OwnerDashboardEntry() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, profile } = useAuth();
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setError(null);
    if (!client) {
      setError(t('validation.generic'));
      return;
    }
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      return;
    }
    router.replace('/auth');
  }

  return (
    <main className="ds-page">
      <section className="ds-section ds-stack">
        <h1>{profile?.fullName ?? t('auth.staffSignIn')}</h1>
        <p className="ds-muted">{t('auth.ownerDashboard')}</p>
        <nav className="home-navigation" aria-label={t('accessibility.navigation')}>
          <Link className="ds-button ds-button--secondary ds-button--large" href="/owner/orders">
            {t('orderManagement.title')}
          </Link>
          <Link className="ds-button ds-button--secondary ds-button--large" href="/staff/orders">
            {t('fulfilment.title')}
          </Link>
          <Link className="ds-button ds-button--secondary ds-button--large" href="/owner/inventory">
            {t('inventory.title')}
          </Link>
          <Link className="ds-button ds-button--secondary ds-button--large" href="/owner/payments">
            {t('payments.title')}
          </Link>
          <Link className="ds-button ds-button--secondary ds-button--large" href="/owner/finances">
            {t('finances.title')}
          </Link>
          <Link className="ds-button ds-button--secondary ds-button--large" href="/staff/customers">
            {t('customerProfile.customerSearch')}
          </Link>
        </nav>
        {error ? (
          <p className="ds-error" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="button" onClick={() => void signOut()}>
          {t('auth.signOut')}
        </Button>
      </section>
    </main>
  );
}
