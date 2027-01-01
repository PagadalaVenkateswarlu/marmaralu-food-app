import { StaffDashboardEntry } from '../../components/staff-dashboard-entry';

export default async function StaffPage({ searchParams }: PageProps<'/staff'>) {
  const params = await searchParams;
  return <StaffDashboardEntry accessDenied={params.access === 'denied'} />;
}
