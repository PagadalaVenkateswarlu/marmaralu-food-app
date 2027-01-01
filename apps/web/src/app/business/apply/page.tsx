'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { ShopOwnerApplicationInputSchema } from '@maramaralu/domain';
import type { ShopOwnerApplication } from '@maramaralu/domain';
import { getMyShopOwnerApplications, submitShopOwnerApplication } from '@maramaralu/supabase';

import { useAuth } from '../../../auth/auth-provider';
import { Button, ErrorState, LoadingState } from '../../../components/ui';

export default function BusinessApplicationPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, profile, status } = useAuth();
  const [storeName, setStoreName] = useState('');
  const [storeCity, setStoreCity] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [applications, setApplications] = useState<ShopOwnerApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    if (!client || !profile) return;
    setIsLoading(true);
    setError(null);
    try {
      setApplications(await getMyShopOwnerApplications(client));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
    } finally {
      setIsLoading(false);
    }
  }, [client, profile, t]);

  useEffect(() => {
    if (status === 'anonymous') router.replace('/auth');
    else if (status === 'authenticated' && !profile) router.replace('/onboarding');
  }, [profile, router, status]);

  useEffect(() => {
    if (status === 'authenticated' && profile) void loadApplications();
    else if (status !== 'loading') setIsLoading(false);
  }, [loadApplications, profile, status]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = ShopOwnerApplicationInputSchema.safeParse({
      storeName,
      storeCity,
      supportPhone: supportPhone.trim() || undefined,
    });
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(t('validation.generic'));
      return;
    }

    setIsSaving(true);
    try {
      await submitShopOwnerApplication(client, parsed.data);
      setNotice(t('tenant.applicationSubmitted'));
      setStoreName('');
      setStoreCity('');
      setSupportPhone('');
      await loadApplications();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t('validation.generic'));
    } finally {
      setIsSaving(false);
    }
  }

  if (status === 'loading' || isLoading) {
    return <LoadingState label={t('auth.loading')} />;
  }

  return (
    <main className="ds-page ds-stack">
      <header className="ds-page-header">
        <p className="ds-eyebrow">{t('auth.ownerDashboard')}</p>
        <h1>{t('tenant.applyForOwnership')}</h1>
      </header>
      <p className="ds-muted">{t('auth.signupAccessNote')}</p>
      {error ? (
        <ErrorState
          title={t('tenant.applyForOwnership')}
          message={error}
          retryLabel={t('actions.retry')}
          onRetry={() => void loadApplications()}
        />
      ) : null}
      {notice ? (
        <p className="ds-success" role="status">
          {notice}
        </p>
      ) : null}

      <section className="ds-section ds-stack" aria-labelledby="business-application-form">
        <h2 id="business-application-form">{t('tenant.submitApplication')}</h2>
        <form className="ds-stack" onSubmit={(event) => void submit(event)}>
          <label className="ds-field">
            <span className="ds-label">{t('tenant.storeName')}</span>
            <input
              className="ds-input"
              required
              maxLength={120}
              autoComplete="organization"
              value={storeName}
              onChange={(event) => setStoreName(event.currentTarget.value)}
            />
          </label>
          <label className="ds-field">
            <span className="ds-label">{t('tenant.storeCity')}</span>
            <input
              className="ds-input"
              required
              maxLength={100}
              autoComplete="address-level2"
              value={storeCity}
              onChange={(event) => setStoreCity(event.currentTarget.value)}
            />
          </label>
          <label className="ds-field">
            <span className="ds-label">{t('tenant.supportPhone')}</span>
            <input
              className="ds-input"
              type="tel"
              autoComplete="tel"
              placeholder="+919876543210"
              value={supportPhone}
              onChange={(event) => setSupportPhone(event.currentTarget.value)}
            />
          </label>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? t('auth.loading') : t('tenant.submitApplication')}
          </Button>
        </form>
      </section>

      {applications.length > 0 ? (
        <section className="ds-section ds-stack" aria-labelledby="business-application-status">
          <h2 id="business-application-status">{t('tenant.applyForOwnership')}</h2>
          {applications.map((application) => (
            <article className="ds-row" key={application.id}>
              <span>
                {application.storeName} · {application.storeCity}
              </span>
              <strong role="status">
                {application.status === 'pending'
                  ? t('tenant.applicationPending')
                  : application.status === 'approved'
                    ? t('tenant.applicationApproved')
                    : t('tenant.applicationRejected')}
              </strong>
              {application.shopId ? <Link href="/owner">{t('auth.ownerDashboard')}</Link> : null}
            </article>
          ))}
        </section>
      ) : null}
      <Link href="/account">{t('auth.customerAccount')}</Link>
    </main>
  );
}
