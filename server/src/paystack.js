import { createHmac, timingSafeEqual } from 'node:crypto';
import { config, demo } from './config.js';
import { HttpError } from './http.js';
import { PaystackPlan } from './models.js';

async function call(method, path, body) {
  const key = config.paystackKey();
  let res, json;
  try {
    res = await fetch(`https://api.paystack.co${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    json = await res.json();
  } catch (err) {
    console.error('Paystack unreachable', path, err.message);
    throw new HttpError(502, 'We could not reach the payment provider. Please try again.');
  }
  if (!res.ok || !json.status) {
    console.error('Paystack error', path, res.status, json.message);
    throw new HttpError(502, 'The payment provider rejected the request. Please try again.');
  }
  return json.data;
}

// Paystack works in cents.
const cents = (rand) => Math.round(rand * 100);

/** Starts a hosted checkout and returns the address to send the customer to. */
export async function startCheckout({ email, amount, reference, planCode }) {
  const callback = `${config.clientUrl}/account`;
  if (demo) return `${callback}?reference=${reference}`;
  const data = await call('POST', '/transaction/initialize', {
    email, amount: cents(amount), currency: 'ZAR', reference, callback_url: callback, plan: planCode,
  });
  return data.authorization_url;
}

export async function verifyTransaction(reference) {
  if (demo) return { status: 'success', demo: true };
  return call('GET', `/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Finds or creates the Paystack plan for this price. A new price makes a new plan. */
export async function planCodeFor(plan) {
  const key = `${plan.id}:${plan.price}`;
  const saved = await PaystackPlan.findOne({ key });
  if (saved) return saved.code;
  const code = demo
    ? `PLN_demo_${plan.id}`
    : (await call('POST', '/plan', {
      name: `PolaPimp ${plan.name}`, interval: 'monthly', amount: cents(plan.price), currency: 'ZAR',
    })).plan_code;
  await PaystackPlan.updateOne({ key }, { code }, { upsert: true });
  return code;
}

export async function disableSubscription(sub) {
  if (demo) return;
  await call('POST', '/subscription/disable', { code: sub.subscriptionCode, token: sub.emailToken });
}

export function validSignature(rawBody, signature) {
  if (!rawBody || typeof signature !== 'string') return false;
  const expected = Buffer.from(createHmac('sha512', config.paystackKey()).update(rawBody).digest('hex'));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export const paidInFull = (tx, rand) =>
  (demo && tx.demo === true) || (tx.currency === 'ZAR' && Number(tx.amount) >= cents(rand));
