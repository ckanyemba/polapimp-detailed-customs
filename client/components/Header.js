'use client';

import Link from 'next/link';
import { useSession } from '@/components/Session';

export default function Header() {
  const { user } = useSession();
  return (
    <header className="header">
      <div className="wrap header-row">
        <Link href="/" className="wordmark">PolaPimp <span>Customs</span></Link>
        <nav aria-label="Main">
          <Link href="/#packages" className="wide-only">Packages</Link>
          <Link href="/#memberships" className="wide-only">Memberships</Link>
          {user?.isAdmin && <Link href="/admin" className="wide-only">Workshop</Link>}
          <Link href="/account">{user ? 'My bookings' : 'Sign in'}</Link>
          <Link href="/book" className="btn small">Book</Link>
        </nav>
      </div>
    </header>
  );
}
