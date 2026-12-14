'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/components/Session';
import SignIn from '@/components/SignIn';
import { api } from '@/lib/api';
import { longDate, rand } from '@/lib/format';

// Dates are South African (UTC+2), whatever the visitor's own clock says.
const dateFromToday = (days) => new Date(Date.now() + 2 * 36e5 + days * 864e5).toISOString().slice(0, 10);

function Choice({ name, value, current, onChange, disabled, children }) {
  return (
    <label className="choice">
      <input type="radio" name={name} value={value} checked={current === value} disabled={disabled}
        onChange={() => onChange(value)} required />
      <span>{children}</span>
    </label>
  );
}

export default function BookingForm({ catalog, initialPackage }) {
  const { packages, sizes, location, booking } = catalog;
  const { user, loading } = useSession();
  const [form, setForm] = useState({
    packageId: packages.some((p) => p.id === initialPackage) ? initialPackage : packages[0].id,
    size: sizes[0].id, locationType: 'workshop', date: '', time: '',
    vehicle: '', phone: '', address: '', notes: '', useCredit: false,
  });
  const [slots, setSlots] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const field = (name) => ({ name, value: form[name], onChange: (e) => set({ [name]: e.target.value }) });

  useEffect(() => {
    if (!form.date) return;
    let stale = false;
    setSlots(null);
    api(`/bookings/availability?date=${form.date}`).then(
      (r) => { if (!stale) setSlots(r.slots); },
      (e) => { if (!stale) { setSlots([]); setError(e.message); } },
    );
    return () => { stale = true; };
  }, [form.date, refresh]);

  useEffect(() => {
    if (!user) return setPlan(null);
    api('/subscriptions').then(({ subscription: s }) => {
      if (s && s.status !== 'past_due') setPlan(catalog.plans.find((p) => p.id === s.planId) ?? null);
    }, () => {});
  }, [user, catalog.plans]);

  const pkg = packages.find((p) => p.id === form.packageId);
  const mobile = form.locationType === 'mobile';
  const credits = plan?.credits[pkg.id] ?? 0;
  const useCredit = form.useCredit && credits > 0;
  const total = useCredit ? 0 : pkg.price[form.size] + (mobile ? location.mobileFee : 0);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      window.location.assign((await api('/bookings', { method: 'POST', body: { ...form, useCredit } })).url);
    } catch (err) {
      setError(err.message);
      setBusy(false);
      set({ time: '' });
      setRefresh((n) => n + 1);
    }
  }

  return (
    <form className="booking" onSubmit={submit}>
      <div>
        <fieldset>
          <legend>Package</legend>
          <div className="choices">
            {packages.map((p) => (
              <Choice key={p.id} name="package" value={p.id} current={form.packageId}
                onChange={(packageId) => set({ packageId, ...(!p.mobile && { locationType: 'workshop' }) })}>
                <b>{p.name}</b> {rand(p.price[form.size])} · {p.duration}
              </Choice>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Your vehicle</legend>
          <div className="choices row">
            {sizes.map((s) => (
              <Choice key={s.id} name="size" value={s.id} current={form.size} onChange={(size) => set({ size })}><b>{s.name}</b></Choice>
            ))}
          </div>
          <label className="field">Make, model and colour
            <input {...field('vehicle')} required maxLength={80} placeholder="Red VW Golf" />
          </label>
        </fieldset>

        <fieldset>
          <legend>Where</legend>
          <div className="choices row">
            <Choice name="location" value="workshop" current={form.locationType} onChange={(locationType) => set({ locationType })}>
              <b>At the workshop</b> {location.address}
            </Choice>
            <Choice name="location" value="mobile" current={form.locationType} disabled={!pkg.mobile} onChange={(locationType) => set({ locationType })}>
              <b>Come to me</b> {pkg.mobile ? `${location.mobileArea}, +${rand(location.mobileFee)}` : 'Not available for this package'}
            </Choice>
          </div>
          {mobile && (
            <label className="field">Address
              <input {...field('address')} required maxLength={200} autoComplete="street-address" />
            </label>
          )}
        </fieldset>

        <fieldset>
          <legend>When</legend>
          <label className="field">Date
            <input type="date" name="date" value={form.date} required min={dateFromToday(0)} max={dateFromToday(booking.daysAhead)}
              onChange={(e) => { setError(''); set({ date: e.target.value, time: '' }); }} suppressHydrationWarning />
          </label>
          {form.date && (
            <div className="choices slots" aria-live="polite">
              {slots === null ? <p>Checking times…</p>
                : slots.length === 0 ? <p>No open times on this day. Please try another date.</p>
                : slots.map((t) => <Choice key={t} name="time" value={t} current={form.time} onChange={(time) => set({ time })}><b>{t}</b></Choice>)}
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend>Contact</legend>
          <label className="field">Phone number
            <input type="tel" {...field('phone')} required maxLength={20} autoComplete="tel" />
          </label>
          <label className="field">Anything we should know? (optional)
            <textarea {...field('notes')} rows={3} maxLength={500} />
          </label>
        </fieldset>
      </div>

      <aside className="summary">
        <h2>Your booking</h2>
        <p><b>{pkg.name}</b><br />{sizes.find((s) => s.id === form.size).name}<br />{mobile ? 'We come to you' : 'At the workshop'}</p>
        <p>{form.date ? longDate(form.date) : 'No date chosen'}{form.time && `, ${form.time}`}</p>
        {credits > 0 && (
          <label className="check">
            <input type="checkbox" checked={form.useCredit} onChange={(e) => set({ useCredit: e.target.checked })} />
            Use a {plan.name} membership credit
          </label>
        )}
        <p className="price">{rand(total)}</p>
        {catalog.isExample && <p className="notice">Example price</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {loading ? <p>Loading…</p> : user ? (
          <button className="btn" disabled={busy || !form.time}>
            {busy ? 'One moment…' : useCredit ? 'Confirm booking' : `Pay ${rand(total)}`}
          </button>
        ) : (
          <><p>Sign in to confirm. Your choices stay as they are.</p><SignIn catalog={catalog} /></>
        )}
        {user && !form.time && <p className="meta">Choose a date and time to continue.</p>}
        {user && form.time && !useCredit && <p className="meta">We hold your time for {booking.holdMinutes} minutes while you pay.</p>}
      </aside>
    </form>
  );
}
