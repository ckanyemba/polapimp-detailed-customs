import Unavailable from '@/components/Unavailable';
import { getCatalog } from '@/lib/catalog';
import BookingForm from './BookingForm';

export const metadata = { title: 'Book a detail' };

export default async function BookPage({ searchParams }) {
  const [catalog, params] = await Promise.all([getCatalog(), searchParams]);
  return (
    <div className="wrap section">
      <h1 className="page-title">Book a detail</h1>
      {catalog ? <BookingForm catalog={catalog} initialPackage={params.package} /> : <Unavailable />}
    </div>
  );
}
