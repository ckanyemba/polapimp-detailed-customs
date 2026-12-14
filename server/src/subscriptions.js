import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { requireUser } from './auth.js';
import { findPlan } from './catalog.js';
import { demo } from './config.js';
import { HttpError } from './http.js';
import { Subscription } from './models.js';
import { disableSubscription, planCodeFor, startCheckout } from './paystack.js';

const CURRENT = ['active', 'past_due', 'cancelling'];

export const subscriptionRoutes = Router();
subscriptionRoutes.use(requireUser);

subscriptionRoutes.get('/', async (req, res) => {
  const subscription = await Subscription.findOne({ user: req.user._id, status: { $in: CURRENT } })
    .select('planId amount status nextPaymentDate');
  res.json({ subscription });
});

subscriptionRoutes.post('/', async (req, res) => {
  const plan = findPlan(req.body?.planId);
  if (!plan) throw new HttpError(400, 'Please choose a plan.');
  if (await Subscription.exists({ user: req.user._id, status: { $in: CURRENT } })) {
    throw new HttpError(409, 'You already have a membership. It has to end before you can choose another.');
  }
  const planCode = await planCodeFor(plan);
  const reference = `sub-${randomUUID()}`;
  await Subscription.create({
    user: req.user._id, email: req.user.email, planId: plan.id, planCode, amount: plan.price, reference,
  });
  const url = await startCheckout({ email: req.user.email, amount: plan.price, reference, planCode });
  res.status(201).json({ url });
});

subscriptionRoutes.post('/cancel', async (req, res) => {
  const sub = await Subscription.findOne({ user: req.user._id, status: { $in: ['active', 'past_due'] } });
  if (!sub) throw new HttpError(404, 'You have no membership to cancel.');
  if (!sub.subscriptionCode && !demo) {
    throw new HttpError(409, 'Your membership is still being set up. Please try again in a few minutes.');
  }
  await disableSubscription(sub);
  await Subscription.updateOne({ _id: sub._id, status: { $ne: 'cancelled' } }, { status: 'cancelling' });
  res.json({ ok: true });
});
