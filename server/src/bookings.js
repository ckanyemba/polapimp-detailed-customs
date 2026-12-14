import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { requireUser } from './auth.js';
import { catalog, findPackage, findPlan } from './catalog.js';
import { HttpError, isDuplicate, text } from './http.js';
import { Booking, Subscription } from './models.js';
import { startCheckout } from './paystack.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// South Africa is UTC+2 all year.
const localDate = (ms) => new Date(ms + 2 * HOUR).toISOString().slice(0, 10);
const slotTime = (date, time) => Date.parse(`${date}T${time}:00+02:00`);

function checkDate(value) {
  const date = text(value, 'Date', { max: 10 });
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new HttpError(400, 'That is not a valid date.');
  }
  return { date, weekday: parsed.getUTCDay() };
}

function openSlots({ date, weekday }) {
  const { closedDays, slots, daysAhead, leadHours } = catalog.booking;
  if (closedDays.includes(weekday) || date > localDate(Date.now() + daysAhead * DAY)) return [];
  return slots.filter((time) => slotTime(date, time) >= Date.now() + leadHours * HOUR);
}

const RELEASE = { $set: { status: 'expired' }, $unset: { slotKey: 1 } };

const releaseExpired = () =>
  Booking.updateMany({ status: 'pending', holdExpiresAt: { $lt: new Date() } }, RELEASE);

/** Saves a booking that uses one of the member's monthly credits. */
async function createWithCredit(user, details) {
  const sub = await Subscription.findOne({ user: user._id, status: { $in: ['active', 'cancelling'] } });
  const credits = (sub && findPlan(sub.planId)?.credits[details.packageId]) || 0;
  if (!credits) throw new HttpError(400, 'Your membership does not include this package.');
  const prefix = `${sub.id}:${details.date.slice(0, 7)}:${details.packageId}`;
  for (let n = 1; n <= credits; n++) {
    try {
      return await Booking.create({ ...details, amount: 0, status: 'confirmed', creditKey: `${prefix}:${n}` });
    } catch (err) {
      // This credit is used, so try the next one. Any other clash is the slot itself.
      if (!(isDuplicate(err) && err.keyPattern?.creditKey)) throw err;
    }
  }
  throw new HttpError(409, 'You have used all your credits for this package that month.');
}

export async function settleBooking(booking, paidAt = new Date()) {
  const confirmed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending', paidAt: null },
    { status: 'confirmed', paidAt },
  );
  if (confirmed) return;
  // Paid after the hold ran out: take the slot back if it is still free.
  const late = { _id: booking._id, status: { $in: ['expired', 'cancelled'] }, paidAt: null };
  try {
    await Booking.updateOne(late, { status: 'confirmed', paidAt, slotKey: `${booking.date} ${booking.time}` });
  } catch (err) {
    if (!isDuplicate(err)) throw err;
    await Booking.updateOne(late, { status: 'reschedule', paidAt });
  }
}

export const bookingRoutes = Router();

bookingRoutes.get('/availability', async (req, res) => {
  const day = checkDate(req.query.date);
  await releaseExpired();
  const taken = new Set((await Booking.find({ date: day.date, slotKey: { $exists: true } })).map((b) => b.time));
  res.json({ slots: openSlots(day).filter((time) => !taken.has(time)) });
});

bookingRoutes.get('/', requireUser, async (req, res) => {
  await releaseExpired();
  const bookings = await Booking.find({ user: req.user._id, status: { $ne: 'expired' } })
    .sort({ date: -1, time: -1 }).limit(100)
    .select('packageName vehicle date time amount status locationType address paidAt');
  res.json({ bookings });
});

bookingRoutes.post('/', requireUser, async (req, res) => {
  const body = req.body ?? {};
  const pkg = findPackage(body.packageId);
  if (!pkg) throw new HttpError(400, 'Please choose a package.');
  if (!catalog.sizes.some((s) => s.id === body.size)) throw new HttpError(400, 'Please choose a vehicle size.');
  if (!['workshop', 'mobile'].includes(body.locationType)) throw new HttpError(400, 'Please choose a location.');
  const mobile = body.locationType === 'mobile';
  if (mobile && !pkg.mobile) throw new HttpError(400, `${pkg.name} is only done at the workshop.`);

  const day = checkDate(body.date);
  if (!openSlots(day).includes(body.time)) throw new HttpError(400, 'That time is not available.');

  const phone = text(body.phone, 'Phone number', { max: 20 });
  if (!/^\+?[\d\s()-]{9,20}$/.test(phone)) throw new HttpError(400, 'Please enter a valid phone number.');

  const details = {
    user: req.user._id,
    packageId: pkg.id,
    packageName: pkg.name,
    size: body.size,
    vehicle: text(body.vehicle, 'Vehicle', { max: 80 }),
    phone,
    locationType: body.locationType,
    address: mobile ? text(body.address, 'Address') : undefined,
    notes: text(body.notes, 'Notes', { max: 500, optional: true }),
    date: day.date,
    time: body.time,
    slotKey: `${day.date} ${body.time}`,
  };

  await releaseExpired();
  // One unpaid hold per customer, so nobody can block the whole calendar.
  await Booking.updateMany({ user: req.user._id, status: 'pending' }, RELEASE);

  try {
    if (body.useCredit === true) {
      await createWithCredit(req.user, details);
      return res.status(201).json({ url: '/account?booked=1' });
    }
    const booking = await Booking.create({
      ...details,
      amount: pkg.price[body.size] + (mobile ? catalog.location.mobileFee : 0),
      status: 'pending',
      reference: `bk-${randomUUID()}`,
      holdExpiresAt: new Date(Date.now() + catalog.booking.holdMinutes * 60 * 1000),
    });
    try {
      const url = await startCheckout({ email: req.user.email, amount: booking.amount, reference: booking.reference });
      res.status(201).json({ url });
    } catch (err) {
      await Booking.updateOne({ _id: booking._id, status: 'pending' }, RELEASE);
      throw err;
    }
  } catch (err) {
    if (isDuplicate(err)) throw new HttpError(409, 'Somebody just took that time. Please pick another.');
    throw err;
  }
});

// Paid bookings are cancelled by the workshop, because money has to be refunded.
bookingRoutes.post('/:id/cancel', requireUser, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new HttpError(404, 'Booking not found.');
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id });
  if (!booking) throw new HttpError(404, 'Booking not found.');
  if (slotTime(booking.date, booking.time) <= Date.now()) throw new HttpError(409, 'This booking has already started.');
  const result = await Booking.updateOne(
    { _id: booking._id, paidAt: null, status: { $in: ['pending', 'confirmed'] } },
    { $set: { status: 'cancelled' }, $unset: { slotKey: 1, creditKey: 1 } },
  );
  if (!result.modifiedCount) throw new HttpError(409, 'Please contact us to change a paid booking.');
  res.json({ ok: true });
});
