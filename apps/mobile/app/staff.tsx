import { AccountEntry } from '../src/auth/account-entry';
import { useTranslation } from 'react-i18next';

export default function StaffScreen() {
  const { t } = useTranslation();
  return <AccountEntry roleName={t('auth.staffDashboard')} />;
}
