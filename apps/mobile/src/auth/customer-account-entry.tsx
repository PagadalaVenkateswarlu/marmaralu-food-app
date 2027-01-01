import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  CustomerAddressInputSchema,
  createOrderDraft,
  SaveMyProfileInputSchema,
} from '@maramaralu/domain';
import type { CustomerAddress, CustomerOrderHistoryEntry } from '@maramaralu/domain';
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

import { Button, LanguageSelector, LoadingState, TextInputField } from '../components/ui';
import { useAuth } from './auth-provider';
import {
  getMobileOrderDraft,
  replaceMobileOrderDraft,
} from '../features/orders/order-draft-storage';
import { useLanguage } from '../i18n/language-provider';
import { useShopSelection } from '../shop/shop-selection-provider';
import { colors, radii, spacing, typography } from '../theme/tokens';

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

function addressFormFrom(address: CustomerAddress): AddressFormState {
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

export function CustomerAccountEntry() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, pendingMemberships, profile, status, user, refresh } = useAuth();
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
  const [saving, setSaving] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [acceptingShopId, setAcceptingShopId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setEmail(profile.email ?? '');
  }, [profile]);

  const loadAccount = useCallback(async () => {
    if (storesLoading) return;
    if (status === 'loading') return;
    if (status !== 'authenticated' || !client || !profile) {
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

  async function submitProfile() {
    if (!client || !profile || !shopId) return;
    setError(null);
    setNotice(null);
    setSaving(true);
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
      setSaving(false);
    }
  }

  async function submitAddress() {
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
    if (!client || !shopId) return;
    Alert.alert(t('customerProfile.deleteAddress'), '', [
      { text: t('actions.cancel'), style: 'cancel' },
      {
        text: t('customerProfile.deleteAddress'),
        style: 'destructive',
        onPress: () => {
          void deleteMyCustomerAddress(client, { shopId, addressId: id })
            .then(() => {
              setNotice(t('customerProfile.addressDeleted'));
              setReload((value) => value + 1);
            })
            .catch((deleteError: unknown) =>
              setError(
                deleteError instanceof Error ? deleteError.message : t('customerProfile.loadError'),
              ),
            );
        },
      },
    ]);
  }

  async function startReorder(entry: CustomerOrderHistoryEntry) {
    if (!shopId) return;
    try {
      const currentDraft = await getMobileOrderDraft();
      const continueReorder = async () => {
        try {
          const draft = createOrderDraft(
            shopId,
            entry.order.items.map((item) => ({
              productId: item.productId,
              sellingUnitId: item.sellingUnitId,
              sellingUnitQuantity: item.sellingUnitQuantity,
            })),
          );
          await replaceMobileOrderDraft(draft);
          router.push('/orders/new');
        } catch (reorderError) {
          setError(
            reorderError instanceof Error
              ? reorderError.message
              : t('orderRequest.submissionError'),
          );
        }
      };
      if (!currentDraft) {
        await continueReorder();
        return;
      }
      Alert.alert(t('customerProfile.reorder'), t('customerProfile.reorderConfirm'), [
        { text: t('actions.cancel'), style: 'cancel' },
        { text: t('customerProfile.reorder'), onPress: () => void continueReorder() },
      ]);
    } catch (draftError) {
      setError(
        draftError instanceof Error ? draftError.message : t('orderRequest.submissionError'),
      );
    }
  }

  async function contactShop() {
    if (!supportPhone) return;
    try {
      await Linking.openURL(`tel:${supportPhone}`);
    } catch (linkError) {
      setError(
        linkError instanceof Error ? linkError.message : t('customerProfile.supportUnavailable'),
      );
    }
  }

  async function signOut() {
    if (!client) {
      setError(t('validation.generic'));
      return;
    }
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      return;
    }
    router.replace('/sign-in');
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

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('customerProfile.title')}
        </Text>
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        {error ? (
          <Button
            label={t('customerProfile.retry')}
            variant="secondary"
            onPress={() => setReload((value) => value + 1)}
          />
        ) : null}
        {notice ? (
          <Text accessibilityLiveRegion="polite" style={styles.notice}>
            {notice}
          </Text>
        ) : null}
        {pendingMemberships.length > 0 ? (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              {t('auth.invitePending')}
            </Text>
            {pendingMemberships.map((membership) => {
              const shop = shops.find(({ id }) => id === membership.shopId);
              return (
                <View key={membership.shopId} style={styles.row}>
                  <Text style={styles.muted}>
                    {shop?.name ?? t('tenant.shopLabel')}
                    {shop?.city ? ` · ${shop.city}` : ''}
                  </Text>
                  <Button
                    label={
                      acceptingShopId === membership.shopId
                        ? t('auth.loading')
                        : t('tenant.acceptInvitation')
                    }
                    variant="secondary"
                    disabled={acceptingShopId !== null || membership.role !== 'staff'}
                    onPress={() => void acceptInvitation(membership.shopId)}
                  />
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {t('customerProfile.profile')}
          </Text>
          <TextInputField
            label={t('auth.fullName')}
            value={fullName}
            onChangeText={setFullName}
            autoComplete="name"
            textContentType="name"
          />
          <TextInputField
            label={t('fields.phoneNumber')}
            value={profile?.phoneNumber ?? ''}
            editable={false}
          />
          <Text style={styles.muted}>
            {user?.phone_confirmed_at
              ? t('customerProfile.phoneVerified')
              : t('customerProfile.phoneUnverified')}
          </Text>
          <TextInputField
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoComplete="email"
          />
          <LanguageSelector />
          <Button
            label={saving ? t('customerProfile.saving') : t('customerProfile.saveProfile')}
            disabled={saving}
            onPress={() => void submitProfile()}
          />
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {t('customerProfile.addresses')}
          </Text>
          {addresses.length === 0 ? (
            <Text style={styles.muted}>{t('customerProfile.noAddresses')}</Text>
          ) : null}
          {addresses.map((address) => (
            <View key={address.id} style={styles.addressCard}>
              <Text style={styles.cardTitle}>{address.label || address.addressLine1}</Text>
              {address.isDefault ? (
                <Text style={styles.muted}>{t('customerProfile.defaultAddress')}</Text>
              ) : null}
              <Text style={styles.body}>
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
              </Text>
              <Button
                label={t('customerProfile.editAddress')}
                variant="secondary"
                onPress={() => {
                  setAddressId(address.id);
                  setAddressForm(addressFormFrom(address));
                }}
              />
              <Button
                label={t('customerProfile.deleteAddress')}
                variant="secondary"
                onPress={() => void removeAddress(address.id)}
              />
            </View>
          ))}
          <Text accessibilityRole="header" style={styles.cardTitle}>
            {addressId ? t('customerProfile.editAddress') : t('customerProfile.addAddress')}
          </Text>
          <TextInputField
            label={t('customerProfile.addressLabel')}
            value={addressForm.label}
            onChangeText={(label) => setAddressForm((current) => ({ ...current, label }))}
          />
          <TextInputField
            label={t('customerProfile.addressLine1')}
            value={addressForm.addressLine1}
            onChangeText={(addressLine1) =>
              setAddressForm((current) => ({ ...current, addressLine1 }))
            }
            autoComplete="street-address"
          />
          <TextInputField
            label={t('customerProfile.addressLine2')}
            value={addressForm.addressLine2}
            onChangeText={(addressLine2) =>
              setAddressForm((current) => ({ ...current, addressLine2 }))
            }
          />
          <TextInputField
            label={t('customerProfile.locality')}
            value={addressForm.locality}
            onChangeText={(locality) => setAddressForm((current) => ({ ...current, locality }))}
          />
          <TextInputField
            label={t('customerProfile.city')}
            value={addressForm.city}
            onChangeText={(city) => setAddressForm((current) => ({ ...current, city }))}
          />
          <TextInputField
            label={t('customerProfile.state')}
            value={addressForm.state}
            onChangeText={(state) => setAddressForm((current) => ({ ...current, state }))}
          />
          <TextInputField
            label={t('customerProfile.postalCode')}
            value={addressForm.postalCode}
            onChangeText={(postalCode) => setAddressForm((current) => ({ ...current, postalCode }))}
            keyboardType="number-pad"
            autoComplete="postal-code"
          />
          <TextInputField
            label={t('customerProfile.deliveryNotes')}
            value={addressForm.deliveryNotes}
            onChangeText={(deliveryNotes) =>
              setAddressForm((current) => ({ ...current, deliveryNotes }))
            }
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: addressForm.isDefault }}
            onPress={() =>
              setAddressForm((current) => ({ ...current, isDefault: !current.isDefault }))
            }
            style={styles.checkboxRow}
          >
            <Text style={styles.body}>
              {addressForm.isDefault ? '☑' : '□'} {t('customerProfile.makeDefault')}
            </Text>
          </Pressable>
          <Button
            label={savingAddress ? t('customerProfile.saving') : t('customerProfile.saveAddress')}
            disabled={savingAddress}
            onPress={() => void submitAddress()}
          />
          {addressId ? (
            <Button
              label={t('actions.cancel')}
              variant="secondary"
              onPress={() => {
                setAddressId(null);
                setAddressForm(EMPTY_ADDRESS);
              }}
            />
          ) : null}
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {t('customerProfile.orderHistory')}
          </Text>
          {orders.length === 0 ? (
            <Text style={styles.muted}>{t('customerProfile.noOrders')}</Text>
          ) : null}
          {orders.map((entry) => (
            <View key={entry.order.id} style={styles.addressCard}>
              <Text style={styles.cardTitle}>
                {t('orderRequest.orderReference')}: {entry.order.orderNumber}
              </Text>
              <Text style={styles.body}>
                {t(`orderStatus.${entry.order.status}`)} ·{' '}
                {new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
                  dateStyle: 'medium',
                  timeZone: 'UTC',
                }).format(new Date(`${entry.order.pickupWindow.pickupDate}T12:00:00Z`))}
              </Text>
              {entry.order.items.map((item) => (
                <Text style={styles.body} key={item.id}>
                  {item.productNameSnapshot} — {item.sellingUnitQuantity} ×{' '}
                  {item.sellingUnitNameSnapshot}
                </Text>
              ))}
              <Text style={styles.body}>
                {t('customerProfile.paymentSummary')}:{' '}
                {entry.paymentSummary.state
                  ? t(`payments.state.${entry.paymentSummary.state}`)
                  : '—'}{' '}
                ·{' '}
                {entry.paymentSummary.paidPaise === null
                  ? '—'
                  : formatLocaleCurrency(entry.paymentSummary.paidPaise, locale)}{' '}
                · {t('customerProfile.due')}:{' '}
                {entry.paymentSummary.balanceDuePaise === null
                  ? '—'
                  : formatLocaleCurrency(entry.paymentSummary.balanceDuePaise, locale)}
              </Text>
              <Link href={`/orders/${entry.order.id}`} asChild>
                <Pressable accessibilityRole="link" style={styles.linkButton}>
                  <Text style={styles.linkText}>{t('orderRequest.trackOrder')}</Text>
                </Pressable>
              </Link>
              <Button
                label={t('customerProfile.reorder')}
                variant="secondary"
                onPress={() => void startReorder(entry)}
              />
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {t('customerProfile.support')}
          </Text>
          {supportPhone ? (
            <Button
              label={t('customerProfile.contactShop')}
              variant="secondary"
              onPress={() => void contactShop()}
            />
          ) : (
            <Text style={styles.muted}>{t('customerProfile.supportUnavailable')}</Text>
          )}
        </View>

        <Button label={t('auth.signOut')} onPress={() => void signOut()} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: spacing.md, backgroundColor: colors.background },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  heading: { color: colors.text, fontSize: typography.heading, fontWeight: '700' },
  section: {
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.medium,
    backgroundColor: colors.surface,
  },
  sectionTitle: { color: colors.text, fontSize: typography.subheading, fontWeight: '700' },
  row: { gap: spacing.sm },
  cardTitle: { color: colors.text, fontSize: typography.body, fontWeight: '700' },
  body: { color: colors.text, fontSize: typography.body },
  muted: { color: colors.muted, fontSize: typography.body },
  addressCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.medium,
  },
  checkboxRow: { minHeight: 48, justifyContent: 'center' },
  linkButton: { minHeight: 48, justifyContent: 'center', borderRadius: radii.medium },
  linkText: { color: colors.primaryStrong, fontSize: typography.body, fontWeight: '700' },
  error: { color: colors.danger, fontSize: typography.body, fontWeight: '700' },
  notice: { color: colors.primaryStrong, fontSize: typography.body, fontWeight: '700' },
});
