'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ShopPermission, ShopStaffMember } from '@maramaralu/domain';
import {
  inviteShopStaff,
  listShopStaff,
  suspendShopStaff,
  updateShopStaffPermissions,
} from '@maramaralu/supabase';

import { useAuth } from '../../auth/auth-provider';
import { Button } from '../../components/ui/button';
import { TextInput } from '../../components/ui/text-input';
import { ShopSelector, useScopedShopSelection } from '../../shop/shop-selection-provider';
import styles from './staff-admin.module.css';

const PERMISSIONS: ShopPermission[] = [
  'manage_catalog',
  'view_inventory',
  'manage_inventory',
  'view_orders',
  'manage_orders',
  'view_customers',
  'manage_customers',
  'view_payments',
  'manage_payments',
  'view_finances',
  'manage_finances',
];

export function StaffAdminWorkspace() {
  const { t } = useTranslation();
  const { client, memberships } = useAuth();
  const ownerShopIds = memberships
    .filter((membership) => membership.role === 'owner')
    .map((membership) => membership.shopId);
  const { selectedShopId } = useScopedShopSelection(ownerShopIds);
  const inviteKey = useRef<string | null>(null);
  const [shopId, setShopId] = useState('');
  const [staff, setStaff] = useState<ShopStaffMember[]>([]);
  const [email, setEmail] = useState('');
  const [permissions, setPermissions] = useState<ShopPermission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async (targetShopId: string) => {
    if (!client) return;
    setIsLoading(true);
    setError(null);
    try {
      setStaff(await listShopStaff(client, targetShopId));
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsLoading(false);
    }
  }, [client, t]);

  useEffect(() => {
    if (!selectedShopId) {
      setError(t('dashboard.accessDenied'));
      setIsLoading(false);
      return;
    }
    setShopId(selectedShopId);
    void load(selectedShopId);
  }, [load, selectedShopId, t]);

  function togglePermission(permission: ShopPermission) {
    setPermissions((current) =>
      current.includes(permission)
        ? current.filter((value) => value !== permission)
        : [...current, permission],
    );
  }

  async function invite() {
    if (!client || !shopId) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      if (!inviteKey.current) inviteKey.current = crypto.randomUUID();
      await inviteShopStaff(client, {
        shopId,
        email,
        permissions,
        idempotencyKey: inviteKey.current,
      });
      inviteKey.current = null;
      setEmail('');
      setPermissions([]);
      setSuccess(t('auth.inviteOnly'));
      await load(shopId);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsSaving(false);
    }
  }

  async function savePermissions(member: ShopStaffMember, nextPermissions: ShopPermission[]) {
    if (!client) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await updateShopStaffPermissions(client, shopId, member.membershipId, nextPermissions);
      setSuccess(t('auth.profileSaved'));
      await load(shopId);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsSaving(false);
    }
  }

  async function suspend(member: ShopStaffMember) {
    if (!client) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await suspendShopStaff(client, shopId, member.membershipId);
      setSuccess(t('auth.profileSaved'));
      await load(shopId);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="ds-page">
      <section className={styles.workspace}>
        <header className={styles.header}>
          <h1>{t('dashboard.staffAdministration')}</h1>
          <ShopSelector allowedShopIds={ownerShopIds} />
        </header>
        {error ? <p className="ds-error" role="alert">{error}</p> : null}
        {success ? <p className="ds-success" role="status">{success}</p> : null}

        <div className={styles.form}>
          <TextInput
            id="staff-email"
            label={t('auth.email')}
            type="email"
            value={email}
            onChange={(event) => {
              inviteKey.current = null;
              setEmail(event.target.value);
            }}
            required
          />
          <fieldset className={styles.permissions}>
            <legend>{t('dashboard.quickActions')}</legend>
            {PERMISSIONS.map((permission) => (
              <label className={styles.permission} key={permission}>
                <input
                  type="checkbox"
                  checked={permissions.includes(permission)}
                  onChange={() => togglePermission(permission)}
                />
                {permission}
              </label>
            ))}
          </fieldset>
          <Button type="button" onClick={() => void invite()} disabled={isSaving || email.trim() === ''}>
            {isSaving ? t('auth.loading') : t('auth.signIn')}
          </Button>
        </div>

        {isLoading ? <p role="status">{t('auth.loading')}</p> : null}
        {!isLoading && staff.length === 0 ? (
          <p className="ds-muted">{t('auth.invitePending')}</p>
        ) : null}

        <ul className={styles.entries}>
          {staff.map((member) => (
            <StaffMemberCard
              key={member.membershipId}
              member={member}
              isSaving={isSaving}
              onSave={savePermissions}
              onSuspend={suspend}
            />
          ))}
        </ul>
      </section>
    </main>
  );
}

function StaffMemberCard({
  member,
  isSaving,
  onSave,
  onSuspend,
}: {
  member: ShopStaffMember;
  isSaving: boolean;
  onSave: (member: ShopStaffMember, permissions: ShopPermission[]) => Promise<void>;
  onSuspend: (member: ShopStaffMember) => Promise<void>;
}) {
  const [selected, setSelected] = useState<ShopPermission[]>(member.permissions);

  function toggle(permission: ShopPermission) {
    setSelected((current) =>
      current.includes(permission)
        ? current.filter((value) => value !== permission)
        : [...current, permission],
    );
  }

  return (
    <li className={styles.entry}>
      <div className={styles.entryHeader}>
        <div>
          <strong>{member.fullName}</strong>
          <p className="ds-muted">{member.email ?? member.phoneNumber}</p>
        </div>
        <span className="ds-status">{member.status}</span>
      </div>
      <fieldset className={styles.permissions}>
        {PERMISSIONS.map((permission) => (
          <label className={styles.permission} key={permission}>
            <input
              type="checkbox"
              checked={selected.includes(permission)}
              onChange={() => toggle(permission)}
              disabled={member.status === 'suspended'}
            />
            {permission}
          </label>
        ))}
      </fieldset>
      <div className={styles.actions}>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void onSave(member, selected)}
          disabled={isSaving || member.status === 'suspended'}
        >
          Save
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={() => void onSuspend(member)}
          disabled={isSaving || member.status === 'suspended'}
        >
          Suspend
        </Button>
      </div>
    </li>
  );
}
