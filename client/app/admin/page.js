import Unavailable from '@/components/Unavailable';
import { getCatalog } from '@/lib/catalog';
import Admin from './Admin';

export const metadata = { title: 'Workshop', robots: { index: false } };

export default async function AdminPage() {
  const catalog = await getCatalog();
  return (
    <div className="wrap section">
      <h1 className="page-title">Workshop</h1>
      {catalog ? <Admin catalog={catalog} /> : <Unavailable />}
    </div>
  );
}
