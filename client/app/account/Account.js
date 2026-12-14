'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import JoinButton from '@/components/JoinButton';
import { useSession } from '@/components/Session';
import SignIn from '@/components/SignIn';
import { api } from '@/lib/api';
import { longDate, rand } from '@/lib/format';

const STATUS = {
  pending: 'Waiting for payment', confirmed: 'Confirmed', completed: 'Done', cancelled: 'Cancelled',
  reschedule: 'Paid. We’ll call you to set a new time',
  active: 'Active', past_due: 'Last payment failed', cancelling: 'Ends after this billing period',
};

export default function Account({ catalog, reference, booked, planId }) {
  const { user, loading, signOut } = useSession();
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState(booked ? 'You’re booked in. See you then.' : '');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [b, s] = await Promise.all([api('/bookings'), api('/subscriptions')]);
    setData({ bookings: b.bookings, subscription: s.subscription });
  }, []);

  useEffect(() => {
    if (!user) return setData(null);
    (async () => {
      try {
        if (reference) {
          const { paid } = await api(`/payments/verify/${encodeURIComponent(reference)}`, { method: 'POST' });
          setNotice(paid ? 'Payment received. Thank you.' : 'We haven’t received your payment yet. If you have paid, refresh in a minute.');
        }
      } catch (e) {
        setError(e.message);
      }
      await load().catch((e) => setError(e.message));
    })();
  }, [user, reference, load]);

  async function cancel(path, question) {
    if (!window.confirm(question)) return;
    setError('');
    setNotice('');
    try {
      await api(path, { method: 'POST' });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  if (loading) return <p>Loading…</p>;
  const wanted = catalog.plans.find((p) => p.id === planId);
  if (!user) {
    return (
      <>
        <h1 className="page-title">Sign in</h1>
        <p className="lead">{wanted ? `Sign in to join the ${wanted.name} membership.` : 'See your bookings and manage your membership.'}</p>
        <SignIn catalog={catalog} />
      </>
    );
  }

  const sub = data?.subscription;
  const plan = sub && catalog.plans.find((p) => p.id === sub.planId);
  return (
    <>
      <div className="section-head">
        <h1 className="page-title">My bookings</h1>
        <p>{user.email} <button type="button" className="link" onClick={() => signOut().catch((e) => setError(e.message))}>Sign out</button></p>
      </div>
      {notice && <p className="panel" role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!data ? !error && <p>Loading…</p> : (
        <>
          {data.bookings.length === 0 ? <p>Nothing booked yet. <Link href="/book">Book a detail</Link></p> : (
            <ul className="records">
              {data.bookings.map((b) => (
                <li key={b._id}>
                  <div><b>{longDate(b.date)}, {b.time}</b><br />{b.packageName}, {b.vehicle}</div>
                  <div>{b.locationType === 'mobile' ? b.address : 'At the workshop'}<br />{b.amount ? rand(b.amount) : 'Membership credit'}</div>
                  <div className={`status ${b.status}`}>{STATUS[b.status]}</div>
                  <div>{!b.paidAt && ['pending', 'confirmed'].includes(b.status) && (
                    <button type="button" className="link" onClick={() => cancel(`/bookings/${b._id}/cancel`, 'Cancel this booking?')}>Cancel</button>
                  )}</div>
                </li>
              ))}
            </ul>
          )}
          <p className="meta">To change a booking you’ve paid for, message us on Instagram.</p>

          <h2>Membership</h2>
          {sub ? (
            <div className="panel">
              <p><b>{plan?.name ?? sub.planId}</b>, {rand(sub.amount)} a month. {STATUS[sub.status]}.
                {sub.nextPaymentDate && sub.status === 'active' && ` Next payment ${longDate(sub.nextPaymentDate)}.`}</p>
              {sub.status !== 'cancelling' && (
                <button type="button" className="link" onClick={() => cancel('/subscriptions/cancel',
                  'Cancel your membership? You keep it until the end of this billing period.')}>Cancel membership</button>
              )}
            </div>
          ) : wanted ? (
            <div className="panel"><p><b>{wanted.name}</b>, {rand(wanted.price)} a month.</p><JoinButton planId={wanted.id} name={wanted.name} /></div>
          ) : <p>You don’t have a membership. <Link href="/#memberships">See the options</Link></p>}
        </>
      )}
    </>
  );
}
