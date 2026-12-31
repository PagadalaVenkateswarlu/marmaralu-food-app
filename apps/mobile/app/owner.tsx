import { useTranslation } from 'react-i18next';

import { AccountEntry } from '../src/auth/account-entry';

export default function OwnerScreen() {
  const { t } = useTranslation();
  return <AccountEntry roleName={t('auth.ownerDashboard')} />;
}
