import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const KEY = 'sk_test_x';
Object.assign(process.env, {
  DEMO: '', JWT_SECRET: 'test', PAYSTACK_SECRET_KEY: KEY, ADMIN_EMAILS: 'boss@example.com', GOOGLE_CLIENT_ID: 'x',
});

let mongo, server, base, models, alice, bob;
const realFetch = globalThis.fetch;
let paystackTx;
const sent = [];

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri('test');
  // Stand in for Paystack; everything else goes through.
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith('https://api.paystack.co')) return realFetch(url, init);
    sent.push({ url, body: init.body && JSON.parse(init.body) });
    const data = url.includes('/verify/') ? paystackTx
      : url.endsWith('/plan') ? { plan_code: 'PLN_1' } : { authorization_url: 'https://checkout.test/x' };
    return Response.json({ status: true, data });
  };
  const { default: app } = await import('../src/app.js');
  models = await import('../src/models.js');
  await (await import('../src/db.js')).connect();
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => {
  server?.close();
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  for (const m of [models.User, models.Booking, models.Subscription, models.PaystackPlan]) await m.deleteMany({});
  alice = await models.User.create({ googleId: 'a', email: 'alice@example.com', name: 'Alice' });
  bob = await models.User.create({ googleId: 'b', email: 'bob@example.com', name: 'Bob' });
  sent.length = 0;
  paystackTx = { status: 'failed' };
});

async function api(method, path, body, user) {
  const cookie = user && { Cookie: `session=${jwt.sign({}, 'test', { subject: user.id })}` };
  const res = await realFetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', ...cookie }, body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
}

async function webhook(event, data, key = KEY) {
  const body = JSON.stringify({ event, data });
  const signature = createHmac('sha512', key).update(body).digest('hex');
  return (await realFetch(`${base}/payments/webhook`, {
    method: 'POST', body, headers: { 'Content-Type': 'application/json', 'x-paystack-signature': signature },
  })).status;
}

// A date a few days ahead that is not a Sunday.
const ahead = new Date(Date.now() + 3 * 864e5);
if (ahead.getUTCDay() === 0) ahead.setUTCDate(ahead.getUTCDate() + 1);
const DATE = ahead.toISOString().slice(0, 10);
const order = (extra) => ({
  packageId: 'express-wash', size: 'car', vehicle: 'VW Golf', phone: '082 000 0000',
  locationType: 'workshop', date: DATE, time: '10:30', ...extra,
});

test('booking is held, then confirmed by a signed webhook', async () => {
  const made = await api('POST', '/bookings', order({ amount: 1 }), alice);
  assert.equal(made.url, 'https://checkout.test/x');
  assert.equal(sent[0].body.amount, 18000); // server price, in cents
  const status = async () => (await models.Booking.findOne()).status;
  const { reference } = await models.Booking.findOne();
  const tx = { status: 'success', currency: 'ZAR', amount: 18000, reference };

  assert.equal(await webhook('charge.success', tx, 'wrong-key'), 401);
  assert.equal(await webhook('charge.success', { ...tx, amount: 100 }), 200);
  assert.equal(await status(), 'pending');
  assert.equal(await webhook('charge.success', tx), 200);
  assert.equal(await webhook('charge.success', tx), 200);
  assert.equal(await status(), 'confirmed');
  const { slots } = await api('GET', `/bookings/availability?date=${DATE}`);
  assert.deepEqual(slots, ['08:00', '13:00', '15:30']);
});

test('only one of two simultaneous bookings gets the slot', async () => {
  const results = await Promise.all([alice, bob].map((u) => api('POST', '/bookings', order(), u)));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
});

test('late payment: slot is recovered if free, otherwise flagged', async () => {
  await api('POST', '/bookings', order(), alice);
  const first = await models.Booking.findOne({ user: alice._id });
  await models.Booking.updateOne({ _id: first._id }, { holdExpiresAt: new Date(0) });
  assert.equal((await api('POST', '/bookings', order(), bob)).status, 201);
  paystackTx = { status: 'success', currency: 'ZAR', amount: 18000 };
  assert.equal((await api('POST', `/payments/verify/${first.reference}`, {}, bob)).status, 404);
  assert.equal((await api('POST', `/payments/verify/${first.reference}`, {}, alice)).paid, true);
  assert.equal((await models.Booking.findById(first._id)).status, 'reschedule');

  await api('POST', '/bookings', order({ time: '08:00' }), alice);
  const second = await models.Booking.findOne({ time: '08:00' });
  await models.Booking.updateOne({ _id: second._id }, { $set: { status: 'expired' }, $unset: { slotKey: 1 } });
  await api('POST', `/payments/verify/${second.reference}`, {}, alice);
  const saved = await models.Booking.findById(second._id);
  assert.equal(saved.status, 'confirmed');
  assert.ok(saved.slotKey);
});

test('rejects bad bookings', async () => {
  const sunday = new Date();
  sunday.setUTCDate(sunday.getUTCDate() + 14 - sunday.getUTCDay());
  for (const bad of [
    { packageId: 'nope' }, { size: 'tank' }, { date: '2020-01-06' }, { date: '2026-02-31' }, { date: { $gt: '' } },
    { date: sunday.toISOString().slice(0, 10) }, { time: '03:00' }, { phone: 'abc' },
    { locationType: 'mobile' }, { locationType: 'mobile', address: 'x', packageId: 'ceramic-coating' },
  ]) assert.equal((await api('POST', '/bookings', order(bad), alice)).status, 400, JSON.stringify(bad));
  assert.equal((await api('POST', '/bookings', order())).status, 401);
});

test('membership: subscribe, use credits, cancel', async () => {
  await api('POST', '/subscriptions', { planId: 'street' }, alice);
  const sub = await models.Subscription.findOne();
  assert.equal(sent.at(-1).body.plan, 'PLN_1');
  // Events can arrive in either order.
  await webhook('subscription.create', {
    subscription_code: 'SUB_1', email_token: 't', customer: { email: 'alice@example.com' }, plan: { plan_code: 'PLN_1' },
  });
  await webhook('charge.success', { status: 'success', currency: 'ZAR', amount: 32900, reference: sub.reference });
  assert.equal((await api('POST', '/subscriptions', { planId: 'show' }, alice)).status, 409);

  const book = async (time, user) => (await api('POST', '/bookings', order({ time, useCredit: true }), user)).status;
  assert.equal(await book('08:00', alice), 201);
  assert.equal(await book('10:30', alice), 201);
  assert.equal(await book('13:00', alice), 409);
  assert.equal(await book('13:00', bob), 400);

  const one = await models.Booking.findOne({ time: '08:00' });
  assert.equal((await api('POST', `/bookings/${one.id}/cancel`, {}, bob)).status, 404);
  assert.equal((await api('POST', `/bookings/${one.id}/cancel`, {}, alice)).status, 200);
  assert.equal(await book('13:00', alice), 201);

  assert.equal((await api('POST', '/subscriptions/cancel', {}, alice)).status, 200);
  assert.deepEqual(sent.at(-1).body, { code: 'SUB_1', token: 't' });
  await webhook('subscription.disable', { subscription_code: 'SUB_1' });
  assert.equal((await models.Subscription.findOne()).status, 'cancelled');
});

test('admin is closed to customers, and demo login does not exist', async () => {
  const boss = await models.User.create({ googleId: 'c', email: 'boss@example.com' });
  assert.equal((await api('GET', '/admin')).status, 401);
  assert.equal((await api('GET', '/admin', undefined, alice)).status, 403);
  assert.equal((await api('GET', '/admin', undefined, boss)).status, 200);
  assert.equal((await api('POST', '/auth/demo', {})).status, 404);
  assert.equal((await api('POST', '/auth/google', { credential: 'fake' })).status, 401);
});
