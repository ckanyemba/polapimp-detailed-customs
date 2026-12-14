import { Router } from 'express';
import { requireAdmin, requireUser } from './auth.js';
import { HttpError } from './http.js';
import { Booking, Subscription } from './models.js';

export const adminRoutes = Router();
adminRoutes.use(requireUser, requireAdmin);

adminRoutes.get('/', async (_req, res) => {
  const [bookings, members] = await Promise.all([
    Booking.find({ status: { $in: ['confirmed', 'reschedule', 'completed', 'cancelled'] } })
      .sort({ date: -1, time: -1 }).limit(200).populate('user', 'name email').select('-slotKey -creditKey'),
    Subscription.find({ status: { $in: ['active', 'past_due', 'cancelling'] } })
      .sort({ createdAt: -1 }).populate('user', 'name email').select('planId amount status nextPaymentDate user'),
  ]);
  res.json({ bookings, members });
});

adminRoutes.patch('/bookings/:id', async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new HttpError(404, 'Booking not found.');
  const { status } = req.body ?? {};
  if (!['completed', 'cancelled'].includes(status)) throw new HttpError(400, 'Choose completed or cancelled.');
  const update = { $set: { status } };
  if (status === 'cancelled') update.$unset = { slotKey: 1, creditKey: 1 };
  const result = await Booking.updateOne(
    { _id: req.params.id, status: { $in: ['confirmed', 'reschedule'] } }, update);
  if (!result.matchedCount) throw new HttpError(409, 'This booking can no longer be changed.');
  res.json({ ok: true });
});
