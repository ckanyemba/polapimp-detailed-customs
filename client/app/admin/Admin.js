'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/components/Session';
import SignIn from '@/components/SignIn';
import { api } from '@/lib/api';
import { longDate, rand } from '@/lib/format';

const STATUS = {
  confirmed: 'Confirmed', reschedule: 'Paid, needs a new time', completed: 'Done', cancelled: 'Cancelled',
  active: 'Active', past_due: 'Payment failed', cancelling: 'Ending',
};

export default function Admin({ catalog }) {
  const { user, loading } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api('/admin').then(setData, (e) => setError(e.message)), []);

  useEffect(() => { if (user?.isAdmin) load(); }, [user, load]);

  async function change(b, status) {
    if (status === 'cancelled' && !window.confirm(b.paidAt
      ? `Cancel this booking? You still need to refund ${rand(b.amount)} in your Paystack dashboard.`
      : 'Cancel this booking?')) return;
    setError('');
    try {
      await api(`/admin/bookings/${b._id}`, { method: 'PATCH', body: { status } });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  if (loading) return <p>Loading…</p>;
  if (!user) return <SignIn catalog={catalog} />;
  if (!user.isAdmin) return <p>This page is for the workshop team.</p>;
  if (!data) return error ? <p className="error" role="alert">{error}</p> : <p>Loading…</p>;

  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      <h2>Bookings</h2>
      {data.bookings.length === 0 && <p>No bookings yet.</p>}
      <ul className="records">
        {data.bookings.map((b) => (
          <li key={b._id}>
            <div><b>{longDate(b.date)}, {b.time}</b><br />{b.packageName}<br />{b.vehicle}, {catalog.sizes.find((s) => s.id === b.size)?.name}</div>
            <div>{b.user?.name}<br /><a href={`tel:${b.phone.replace(/[^\d+]/g, '')}`}>{b.phone}</a><br />
              {b.locationType === 'mobile' ? b.address : 'At the workshop'}{b.notes && <><br />“{b.notes}”</>}</div>
            <div className={`status ${b.status}`}>{STATUS[b.status]}<br /><span>{b.amount ? `${rand(b.amount)}${b.paidAt ? ' paid' : ''}` : 'Membership'}</span></div>
            <div>{['confirmed', 'reschedule'].includes(b.status) && (
              <>
                <button type="button" className="link" onClick={() => change(b, 'completed')}>Mark done</button><br />
                <button type="button" className="link" onClick={() => change(b, 'cancelled')}>Cancel</button>
              </>
            )}</div>
          </li>
        ))}
      </ul>
      <h2>Members</h2>
      {data.members.length === 0 && <p>No members yet.</p>}
      <ul className="records">
        {data.members.map((m) => (
          <li key={m._id}>
            <div><b>{m.user?.name}</b><br />{m.user?.email}</div>
            <div>{catalog.plans.find((p) => p.id === m.planId)?.name ?? m.planId}<br />{rand(m.amount)} a month</div>
            <div className={`status ${m.status}`}>{STATUS[m.status]}</div>
            <div>{m.nextPaymentDate && `Next payment ${longDate(m.nextPaymentDate)}`}</div>
          </li>
        ))}
      </ul>
    </>
  );
}
