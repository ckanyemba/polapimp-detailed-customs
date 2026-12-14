import Unavailable from '@/components/Unavailable';
import { getCatalog } from '@/lib/catalog';
import Account from './Account';

export const metadata = { title: 'My bookings' };

export default async function AccountPage({ searchParams }) {
  const [catalog, params] = await Promise.all([getCatalog(), searchParams]);
  return (
    <div className="wrap section">
      {catalog
        ? <Account catalog={catalog} reference={params.reference} booked={params.booked === '1'} planId={params.plan} />
        : <Unavailable />}
    </div>
  );
}
