'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { LanguageCodeSchema, ShopConfigurationInputSchema } from '@maramaralu/domain';
import type { LanguageCode, ShopSettings } from '@maramaralu/domain';
import { getShopSettings, updateShopSettings } from '@maramaralu/supabase';

import { useAuth } from '../../auth/auth-provider';
import { Button, ErrorState, LoadingState } from '../../components/ui';
import { useScopedShopSelection, ShopSelector } from '../../shop/shop-selection-provider';

const LANGUAGES: readonly { code: LanguageCode; name: string }[] = [
  { code: 'te', name: 'తెలుగు' },
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'kn', name: 'ಕನ್ನಡ' },
  { code: 'ml', name: 'മലയാളം' },
  { code: 'or', name: 'ଓଡ଼ିଆ' },
  { code: 'bn', name: 'বাংলা' },
];

function pickupDaysLabel(day: number, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2023, 0, day + 1)),
  );
}

export function ShopConfigurationWorkspace() {
  const { t, i18n } = useTranslation();
  const { client, memberships } = useAuth();
  const ownerShopIds = memberships
    .filter((membership) => membership.role === 'owner')
    .map((membership) => membership.shopId);
  const { selectedShopId } = useScopedShopSelection(ownerShopIds);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [storeName, setStoreName] = useState('');
  const [storeCity, setStoreCity] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState<LanguageCode>('te');
  const [supportedLanguages, setSupportedLanguages] = useState<LanguageCode[]>(['te', 'en', 'hi']);
  const [pickupEnabled, setPickupEnabled] = useState(false);
  const [openingTime, setOpeningTime] = useState('09:00');
  const [closingTime, setClosingTime] = useState('18:00');
  const [openWeekdays, setOpenWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [pickupWindowMinutes, setPickupWindowMinutes] = useState('30');
  const [minimumAdvanceNoticeMinutes, setMinimumAdvanceNoticeMinutes] = useState('60');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const load = useCallback(async () => {
    if (!client || !selectedShopId) {
      setIsLoading(false);
      setError(t('dashboard.accessDenied'));
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const result = await getShopSettings(client, selectedShopId);
      setSettings(result);
      setStoreName(result.storeName);
      setStoreCity(result.storeCity ?? '');
      setSupportPhone(result.supportPhone ?? '');
      setDefaultLanguage(result.defaultLanguage);
      setSupportedLanguages(result.supportedLanguages);
      setPickupEnabled(Boolean(result.pickup));
      if (result.pickup) {
        setOpeningTime(result.pickup.openingTime);
        setClosingTime(result.pickup.closingTime);
        setOpenWeekdays(result.pickup.openWeekdays);
        setPickupWindowMinutes(String(result.pickup.pickupWindowMinutes));
        setMinimumAdvanceNoticeMinutes(String(result.pickup.minimumAdvanceNoticeMinutes));
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
    } finally {
      setIsLoading(false);
    }
  }, [client, selectedShopId, t]);

  useEffect(() => {
    void load();
  }, [load, reload]);

  function toggleLanguage(language: LanguageCode) {
    setSupportedLanguages((current) => {
      const next = current.includes(language)
        ? current.filter((value) => value !== language)
        : [...current, language];
      if (current.includes(defaultLanguage) && !next.includes(defaultLanguage)) {
        setDefaultLanguage(next[0] ?? 'te');
      }
      return next;
    });
  }

  function toggleWeekday(day: number) {
    setOpenWeekdays((current) =>
      current.includes(day) ? current.filter((value) => value !== day) : [...current, day],
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !selectedShopId) return;
    setError(null);
    setNotice(null);
    const parsed = ShopConfigurationInputSchema.safeParse({
      shopId: selectedShopId,
      storeName,
      storeCity,
      defaultLanguage,
      supportedLanguages,
      supportPhone: supportPhone.trim() || null,
      pickup: pickupEnabled
        ? {
            openingTime,
            closingTime,
            openWeekdays,
            pickupWindowMinutes: Number(pickupWindowMinutes),
            minimumAdvanceNoticeMinutes: Number(minimumAdvanceNoticeMinutes),
          }
        : null,
    });
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }

    setIsSaving(true);
    try {
      await updateShopSettings(client, parsed.data);
      setNotice(t('auth.profileSaved'));
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('validation.generic'));
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading && !settings) return <LoadingState label={t('auth.loading')} />;

  return (
    <main className="ds-page ds-stack">
      <header className="ds-page-header">
        <div>
          <p className="ds-eyebrow">{t('auth.ownerDashboard')}</p>
          <h1>{t('navigation.settings')}</h1>
        </div>
        <ShopSelector allowedShopIds={ownerShopIds} />
      </header>
      {error ? (
        <ErrorState
          title={t('navigation.settings')}
          message={error}
          retryLabel={t('actions.retry')}
          onRetry={() => setReload((value) => value + 1)}
        />
      ) : null}
      {notice ? (
        <p className="ds-success" role="status">
          {notice}
        </p>
      ) : null}
      {settings ? (
        <form className="ds-section ds-stack" onSubmit={(event) => void save(event)}>
          <label className="ds-field">
            <span className="ds-label">{t('tenant.storeName')}</span>
            <input
              className="ds-input"
              required
              maxLength={120}
              value={storeName}
              onChange={(event) => setStoreName(event.currentTarget.value)}
            />
          </label>
          <label className="ds-field">
            <span className="ds-label">{t('tenant.storeCity')}</span>
            <input
              className="ds-input"
              maxLength={100}
              value={storeCity}
              onChange={(event) => setStoreCity(event.currentTarget.value)}
            />
          </label>
          <label className="ds-field">
            <span className="ds-label">{t('tenant.supportPhone')}</span>
            <input
              className="ds-input"
              type="tel"
              placeholder="+919876543210"
              value={supportPhone}
              onChange={(event) => setSupportPhone(event.currentTarget.value)}
            />
          </label>
          <fieldset className="ds-field">
            <legend className="ds-label">{t('language.choose')}</legend>
            <div className="ds-stack">
              {LANGUAGES.map(({ code, name }) => (
                <label key={code}>
                  <input
                    type="checkbox"
                    checked={supportedLanguages.includes(code)}
                    disabled={
                      supportedLanguages.includes(code)
                        ? supportedLanguages.length === 1
                        : supportedLanguages.length >= 6
                    }
                    onChange={() => toggleLanguage(code)}
                  />{' '}
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="ds-field">
            <span className="ds-label">{t('language.label')}</span>
            <select
              className="ds-input"
              value={defaultLanguage}
              onChange={(event) => setDefaultLanguage(LanguageCodeSchema.parse(event.currentTarget.value))}
            >
              {supportedLanguages.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGES.find((language) => language.code === code)?.name ?? code}
                </option>
              ))}
            </select>
          </label>
          <p className="ds-muted">
            {t('tenant.timezone')}: Asia/Kolkata
          </p>
          <label>
            <input
              type="checkbox"
              checked={pickupEnabled}
              onChange={(event) => setPickupEnabled(event.currentTarget.checked)}
            />{' '}
            {t('tenant.pickupEnabled')}
          </label>
          {pickupEnabled ? (
            <>
              <div className="ds-grid">
                <label className="ds-field">
                  <span className="ds-label">{t('tenant.openingTime')}</span>
                  <input
                    className="ds-input"
                    type="time"
                    required
                    value={openingTime}
                    onChange={(event) => setOpeningTime(event.currentTarget.value)}
                  />
                </label>
                <label className="ds-field">
                  <span className="ds-label">{t('tenant.closingTime')}</span>
                  <input
                    className="ds-input"
                    type="time"
                    required
                    value={closingTime}
                    onChange={(event) => setClosingTime(event.currentTarget.value)}
                  />
                </label>
              </div>
              <fieldset className="ds-field">
                <legend className="ds-label">{t('tenant.pickupDays')}</legend>
                <div className="ds-stack">
                  {Array.from({ length: 7 }, (_, day) => (
                    <label key={day}>
                      <input
                        type="checkbox"
                        checked={openWeekdays.includes(day)}
                        disabled={openWeekdays.includes(day) && openWeekdays.length === 1}
                        onChange={() => toggleWeekday(day)}
                      />{' '}
                      {pickupDaysLabel(day, i18n.resolvedLanguage ?? i18n.language)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="ds-field">
                <span className="ds-label">{t('tenant.pickupWindowMinutes')}</span>
                <input
                  className="ds-input"
                  type="number"
                  min={1}
                  max={360}
                  required
                  value={pickupWindowMinutes}
                  onChange={(event) => setPickupWindowMinutes(event.currentTarget.value)}
                />
              </label>
              <label className="ds-field">
                <span className="ds-label">{t('tenant.minimumAdvanceNotice')}</span>
                <input
                  className="ds-input"
                  type="number"
                  min={0}
                  required
                  value={minimumAdvanceNoticeMinutes}
                  onChange={(event) => setMinimumAdvanceNoticeMinutes(event.currentTarget.value)}
                />
              </label>
            </>
          ) : null}
          <Button type="submit" disabled={isSaving}>
            {isSaving ? t('auth.loading') : t('actions.save')}
          </Button>
        </form>
      ) : null}
    </main>
  );
}
