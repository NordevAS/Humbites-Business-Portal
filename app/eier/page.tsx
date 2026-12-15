import { headers } from 'next/headers';
import { appleLoginAvailable } from '@/lib/booking/apple-login';
import { OwnerDashboard } from '@/features/owner/OwnerDashboard';
export const metadata = {
  title: 'For truckeiere',
  robots: { index: false, follow: false },
};
export default async function Page() {
  const appleEnabled = appleLoginAvailable((await headers()).get('user-agent'));
  return <OwnerDashboard appleEnabled={appleEnabled} />;
}
