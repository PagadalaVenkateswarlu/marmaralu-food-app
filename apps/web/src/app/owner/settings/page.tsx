import { ShopConfigurationWorkspace } from '../../../features/shop/shop-configuration-workspace';
import { requireProtectedArea } from '../../../auth/server-access';

export default async function OwnerShopSettingsPage() {
  await requireProtectedArea('owner');
  return <ShopConfigurationWorkspace />;
}
