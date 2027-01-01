'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  CustomerAddressInputSchema,
  createOrderDraft,
  SaveMyProfileInputSchema,
} from '@maramaralu/domain';
import type { CustomerOrderHistoryEntry } from '@maramaralu/domain';
import {
  acceptShopStaffInvitation,
  deleteMyCustomerAddress,
  getCustomerOrderHistory,
  getCustomerShopContact,
  getMyCustomerAddresses,
  saveMyCustomerAddress,
  saveMyProfile,
} from '@maramaralu/supabase';
import { formatLocaleCurrency, localeMetadata } from '@maramaralu/i18n';

import { Button, ErrorState, LoadingState } from '../../components/ui';
import { LanguageSelector } from '../../components/language-selector';
import { useAuth } from '../../auth/auth-provider';
import { getWebOrderDraft, replaceWebOrderDraft } from '../../features/orders/order-draft-storage';
import type { CustomerAddress } from '@maramaralu/domain';
import { useLanguage } from '../../i18n/language-provider';
import { useShopSelection } from '../../shop/shop-selection-provider';

interface AddressFormState {
  label: string;
  addressLine1: string;
  addressLine2: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  deliveryNotes: string;
  isDefault: boolean;
}

const EMPTY_ADDRESS: AddressFormState = {
  label: '',
  addressLine1: '',
  addressLine2: '',
  locality: '',
  city: '',
  state: '',
  postalCode: '',
  deliveryNotes: '',
  isDefault: false,
};

function toAddressForm(address: CustomerAddress): AddressFormState {
  return {
    label: address.label ?? '',
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 ?? '',
    locality: address.locality,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode ?? '',
    deliveryNotes: address.deliveryNotes ?? '',
    isDefault: address.isDefault,
  };
}

export default function AccountPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, pendingMemberships, profile, role, status, user, refresh } = useAuth();
  const { locale } = useLanguage();
  const { shops, selectedShopId, isLoading: storesLoading } = useShopSelection();
  const [shopId, setShopId] = useState<string | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [orders, setOrders] = useState<CustomerOrderHistoryEntry[]>([]);
  const [supportPhone, setSupportPhone] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [addressId, setAddressId] = useState<string | null>(null);
  const [addressForm, setAddressForm] = useState<AddressFormState>(EMPTY_ADDRESS);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [acceptingShopId, setAcceptingShopId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (role === 'owner') router.replace('/owner');
    else if (role === 'staff') router.replace('/staff');
    else if (status === 'anonymous') router.replace('/auth');
    else if (status === 'authenticated' && !profile) router.replace('/onboarding');
  }, [profile, role, router, status]);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setEmail(profile.email ?? '');
  }, [profile]);

  const loadAccount = useCallback(async () => {
    if (storesLoading) return;
    if (status === 'loading') return;
    if (status !== 'authenticated' || !profile || !client) {
      setLoading(false);
      setError(status === 'error' ? t('customerProfile.loadError') : null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (!selectedShopId) throw new Error(t('catalog.shopNotConfigured'));
      const [addressRows, history, contact] = await Promise.all([
        getMyCustomerAddresses(client, selectedShopId),
        getCustomerOrderHistory(client, { shopId: selectedShopId, limit: 50 }),
        getCustomerShopContact(client, selectedShopId),
      ]);
      setShopId(selectedShopId);
      setAddresses(addressRows);
      setOrders(history.orders);
      setSupportPhone(contact?.supportPhone ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t('customerProfile.loadError'));
    } finally {
      setLoading(false);
    }
  }, [client, profile, selectedShopId, status, storesLoading, t]);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount, reload]);

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !profile || !shopId) return;
    setError(null);
    setNotice(null);
    setSavingProfile(true);
    try {
      const input = SaveMyProfileInputSchema.parse({
        fullName,
        phoneNumber: profile.phoneNumber,
        email: email.trim() || null,
        preferredLanguage: locale,
        fallbackLanguages: profile.languagePreferences.fallbackLanguages,
        shopId,
      });
      await saveMyProfile(client, input);
      await refresh();
      setNotice(t('customerProfile.profileSaved'));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('customerProfile.profileFailed'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function submitAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !shopId) return;
    setError(null);
    setNotice(null);
    setSavingAddress(true);
    try {
      const address = CustomerAddressInputSchema.parse({
        ...(addressForm.label.trim() ? { label: addressForm.label } : {}),
        addressLine1: addressForm.addressLine1,
        ...(addressForm.addressLine2.trim() ? { addressLine2: addressForm.addressLine2 } : {}),
        locality: addressForm.locality,
        city: addressForm.city,
        state: addressForm.state,
        ...(addressForm.postalCode.trim() ? { postalCode: addressForm.postalCode } : {}),
        ...(addressForm.deliveryNotes.trim() ? { deliveryNotes: addressForm.deliveryNotes } : {}),
      });
      await saveMyCustomerAddress(client, {
        shopId,
        ...(addressId ? { addressId } : {}),
        address,
        isDefault: addressForm.isDefault || addresses.length === 0,
      });
      setAddressForm(EMPTY_ADDRESS);
      setAddressId(null);
      setNotice(t('customerProfile.addressSaved'));
      setReload((value) => value + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('customerProfile.profileFailed'));
    } finally {
      setSavingAddress(false);
    }
  }

  async function removeAddress(id: string) {
    if (!client || !shopId || !window.confirm(t('customerProfile.deleteAddress'))) return;
    setError(null);
    setNotice(null);
    try {
      await deleteMyCustomerAddress(client, { shopId, addressId: id });
      setNotice(t('customerProfile.addressDeleted'));
      setReload((value) => value + 1);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : t('customerProfile.loadError'));
    }
  }

  async function reorder(entry: CustomerOrderHistoryEntry) {
    if (!shopId) return;
    try {
      if (getWebOrderDraft() && !window.confirm(t('customerProfile.reorderConfirm'))) return;
      const nextDraft = createOrderDraft(
        shopId,
        entry.order.items.map((item) => ({
          productId: item.productId,
          sellingUnitId: item.sellingUnitId,
          sellingUnitQuantity: item.sellingUnitQuantity,
        })),
      );
      replaceWebOrderDraft(nextDraft);
      router.push('/orders/new');
    } catch (reorderError) {
      setError(
        reorderError instanceof Error ? reorderError.message : t('orderRequest.submissionError'),
      );
    }
  }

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

  async function acceptInvitation(invitedShopId: string) {
    if (!client) return;
    setAcceptingShopId(invitedShopId);
    setError(null);
    try {
      await acceptShopStaffInvitation(client, invitedShopId);
      await refresh();
      router.replace('/staff');
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : t('validation.generic'));
    } finally {
      setAcceptingShopId(null);
    }
  }

  if (loading) return <LoadingState label={t('customerProfile.loading')} />;
  if (error && !profile) {
    return (
      <main className="ds-page">
        <ErrorState
          title={t('customerProfile.loadError')}
          message={error}
          retryLabel={t('customerProfile.retry')}
          onRetry={() => setReload((value) => value + 1)}
        />
      </main>
    );
  }

  return (
    <main className="ds-page ds-stack">
      <header className="ds-page-header">
        <h1>{t('customerProfile.title')}</h1>
      </header>
      {pendingMemberships.length ? (
        <section className="ds-section ds-stack" aria-labelledby="pending-invitations-heading">
          <h2 id="pending-invitations-heading">{t('auth.invitePending')}</h2>
          {pendingMemberships.map((membership) => {
            const shop = shops.find(({ id }) => id === membership.shopId);
            return (
              <div className="ds-row" key={membership.shopId}>
                <span>{shop?.name ?? t('tenant.shopLabel')}</span>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={acceptingShopId !== null || membership.role !== 'staff'}
                  onClick={() => void acceptInvitation(membership.shopId)}
                >
                  {acceptingShopId === membership.shopId
                    ? t('auth.loading')
                    : t('tenant.acceptInvitation')}
                </Button>
              </div>
            );
          })}
        </section>
      ) : null}
      <Link className="ds-home-link" href="/business/apply">
        {t('tenant.applyForOwnership')}
      </Link>
      {error ? (
        <p className="ds-error" role="alert">
          {error}
        </p>
      ) : null}
      {error ? (
        <Button type="button" variant="secondary" onClick={() => setReload((value) => value + 1)}>
          {t('customerProfile.retry')}
        </Button>
      ) : null}
      {notice ? (
        <p className="ds-success" role="status">
          {notice}
        </p>
      ) : null}

      <section className="ds-section ds-stack" aria-labelledby="account-profile-heading">
        <h2 id="account-profile-heading">{t('customerProfile.profile')}</h2>
        <form className="ds-stack" onSubmit={(event) => void submitProfile(event)}>
          <label className="ds-field">
            <span className="ds-label">{t('auth.fullName')}</span>
            <input
              className="ds-input"
              autoComplete="name"
              required
              maxLength={120}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </label>
          <label className="ds-field">
            <span className="ds-label">{t('fields.phoneNumber')}</span>
            <input
              className="ds-input"
              value={profile?.phoneNumber ?? ''}
              readOnly
              aria-describedby="account-phone-state"
            />
          </label>
          <p id="account-phone-state" className="ds-muted">
            {user?.phone_confirmed_at
              ? t('customerProfile.phoneVerified')
              : t('customerProfile.phoneUnverified')}
          </p>
          <label className="ds-field">
            <span className="ds-label">{t('auth.email')}</span>
            <input
              className="ds-input"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <LanguageSelector />
          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? t('customerProfile.saving') : t('customerProfile.saveProfile')}
          </Button>
        </form>
      </section>

      <section className="ds-section ds-stack" aria-labelledby="account-addresses-heading">
        <h2 id="account-addresses-heading">{t('customerProfile.addresses')}</h2>
        {addresses.length === 0 ? (
          <p className="ds-muted">{t('customerProfile.noAddresses')}</p>
        ) : null}
        {addresses.map((address) => (
          <article className="ds-feedback ds-stack" key={address.id}>
            <h3>{address.label || address.addressLine1}</h3>
            {address.isDefault ? (
              <p className="ds-muted">{t('customerProfile.defaultAddress')}</p>
            ) : null}
            <p>
              {[
                address.addressLine1,
                address.addressLine2,
                address.locality,
                address.city,
                address.state,
                address.postalCode,
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            <div className="ds-row">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setAddressId(address.id);
                  setAddressForm(toAddressForm(address));
                }}
              >
                {t('customerProfile.editAddress')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void removeAddress(address.id)}
              >
                {t('customerProfile.deleteAddress')}
              </Button>
            </div>
          </article>
        ))}
        <form className="ds-stack" onSubmit={(event) => void submitAddress(event)}>
          <h3>{addressId ? t('customerProfile.editAddress') : t('customerProfile.addAddress')}</h3>
          {(
            [
              ['label', 'addressLabel'],
              ['addressLine1', 'addressLine1'],
              ['addressLine2', 'addressLine2'],
              ['locality', 'locality'],
              ['city', 'city'],
              ['state', 'state'],
              ['postalCode', 'postalCode'],
              ['deliveryNotes', 'deliveryNotes'],
            ] as const
          ).map(([field, labelKey]) => (
            <label className="ds-field" key={field}>
              <span className="ds-label">{t(`customerProfile.${labelKey}`)}</span>
              <input
                className="ds-input"
                required={['addressLine1', 'locality', 'city', 'state'].includes(field)}
                maxLength={
                  field === 'addressLine1' || field === 'addressLine2'
                    ? 240
                    : field === 'deliveryNotes'
                      ? 500
                      : 120
                }
                value={addressForm[field]}
                onChange={(event) =>
                  setAddressForm((current) => ({ ...current, [field]: event.target.value }))
                }
              />
            </label>
          ))}
          <label className="ds-row">
            <input
              type="checkbox"
              checked={addressForm.isDefault}
              onChange={(event) =>
                setAddressForm((current) => ({ ...current, isDefault: event.target.checked }))
              }
            />
            <span>{t('customerProfile.makeDefault')}</span>
          </label>
          <div className="ds-row">
            <Button type="submit" disabled={savingAddress}>
              {savingAddress ? t('customerProfile.saving') : t('customerProfile.saveAddress')}
            </Button>
            {addressId ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setAddressId(null);
                  setAddressForm(EMPTY_ADDRESS);
                }}
              >
                {t('actions.cancel')}
              </Button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="ds-section ds-stack" aria-labelledby="account-history-heading">
        <h2 id="account-history-heading">{t('customerProfile.orderHistory')}</h2>
        {orders.length === 0 ? <p className="ds-muted">{t('customerProfile.noOrders')}</p> : null}
        {orders.map((entry) => (
          <article className="ds-feedback ds-stack" key={entry.order.id}>
            <h3>
              {t('orderRequest.orderReference')}: {entry.order.orderNumber}
            </h3>
            <p>
              {t(`orderStatus.${entry.order.status}`)} ·{' '}
              {new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
                dateStyle: 'medium',
                timeZone: 'UTC',
              }).format(new Date(`${entry.order.pickupWindow.pickupDate}T12:00:00Z`))}
            </p>
            <ul>
              {entry.order.items.map((item) => (
                <li key={item.id}>
                  {item.productNameSnapshot} — {item.sellingUnitQuantity} ×{' '}
                  {item.sellingUnitNameSnapshot}
                </li>
              ))}
            </ul>
            <p>
              {t('customerProfile.paymentSummary')}:{' '}
              {entry.paymentSummary.state ? t(`payments.state.${entry.paymentSummary.state}`) : '—'}{' '}
              ·{' '}
              {entry.paymentSummary.paidPaise === null
                ? '—'
                : formatLocaleCurrency(entry.paymentSummary.paidPaise, locale)}{' '}
              · {t('customerProfile.due')}:{' '}
              {entry.paymentSummary.balanceDuePaise === null
                ? '—'
                : formatLocaleCurrency(entry.paymentSummary.balanceDuePaise, locale)}
            </p>
            <div className="ds-row">
              <Link
                className="ds-button ds-button--secondary ds-button--large"
                href={`/orders/${entry.order.id}`}
              >
                {t('orderRequest.trackOrder')}
              </Link>
              <Button type="button" variant="secondary" onClick={() => void reorder(entry)}>
                {t('customerProfile.reorder')}
              </Button>
            </div>
          </article>
        ))}
      </section>

      <section className="ds-section ds-stack" aria-labelledby="account-support-heading">
        <h2 id="account-support-heading">{t('customerProfile.support')}</h2>
        {supportPhone ? (
          <a
            className="ds-button ds-button--secondary ds-button--large"
            href={`tel:${supportPhone}`}
          >
            {t('customerProfile.contactShop')}
          </a>
        ) : (
          <p className="ds-muted">{t('customerProfile.supportUnavailable')}</p>
        )}
      </section>

      <Button type="button" variant="secondary" onClick={() => void signOut()}>
        {t('auth.signOut')}
      </Button>
    </main>
  );
}
