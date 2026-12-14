import { Router } from 'express';
import { requireUser } from './auth.js';
import { settleBooking } from './bookings.js';
import { HttpError } from './http.js';
import { Booking, Subscription } from './models.js';
import { paidInFull, validSignature, verifyTransaction } from './paystack.js';

const findByReference = (reference) =>
  (reference.startsWith('sub-') ? Subscription : Booking).findOne({ reference });

/** Safe to run more than once: the webhook and the return page both call it. */
async function settle(record, tx) {
  if (tx.status !== 'success') return false;
  if (!paidInFull(tx, record.amount)) {
    console.error('Payment does not match the amount due', record.reference);
    return false;
  }
  if (record instanceof Subscription) {
    await Subscription.updateOne({ _id: record._id, status: 'pending' }, { status: 'active' });
  } else {
    await settleBooking(record);
  }
  return true;
}

async function handleEvent(event, data) {
  const code = data.subscription_code ?? data.subscription?.subscription_code;
  const setStatus = (from, status) =>
    code && Subscription.updateOne({ subscriptionCode: code, status: { $in: from } }, { status });

  switch (event) {
    case 'charge.success': {
      // Monthly renewals carry a reference we did not create, and are handled by invoice.update.
      const record = await findByReference(String(data.reference));
      if (record) await settle(record, data);
      break;
    }
    case 'subscription.create':
      if (await Subscription.exists({ subscriptionCode: code })) break;
      await Subscription.findOneAndUpdate(
        {
          email: String(data.customer.email).toLowerCase(),
          planCode: String(data.plan.plan_code),
          status: { $in: ['pending', 'active'] },
          subscriptionCode: { $exists: false },
        },
        { subscriptionCode: code, emailToken: data.email_token, nextPaymentDate: data.next_payment_date },
        // "active" sorts before "pending", so abandoned checkouts are matched last.
        { sort: { status: 1, createdAt: -1 } },
      );
      break;
    case 'invoice.update':
      if (data.paid) {
        await setStatus(['past_due'], 'active');
        const next = data.subscription?.next_payment_date;
        if (code && next) await Subscription.updateOne({ subscriptionCode: code }, { nextPaymentDate: next });
      }
      break;
    case 'invoice.payment_failed':
      await setStatus(['active'], 'past_due');
      break;
    case 'subscription.not_renew':
      await setStatus(['active', 'past_due'], 'cancelling');
      break;
    case 'subscription.disable':
      await setStatus(['pending', 'active', 'past_due', 'cancelling'], 'cancelled');
      break;
  }
}

export const paymentRoutes = Router();

paymentRoutes.post('/webhook', async (req, res) => {
  if (!validSignature(req.rawBody, req.headers['x-paystack-signature'])) throw new HttpError(401, 'Bad signature.');
  await handleEvent(req.body.event, req.body.data ?? {});
  res.sendStatus(200);
});

// Called when the customer lands back on the site, in case the webhook is slower.
paymentRoutes.post('/verify/:reference', requireUser, async (req, res) => {
  const record = await findByReference(req.params.reference);
  if (!record || !record.user.equals(req.user._id)) throw new HttpError(404, 'Payment not found.');
  res.json({ paid: await settle(record, await verifyTransaction(record.reference)) });
});
