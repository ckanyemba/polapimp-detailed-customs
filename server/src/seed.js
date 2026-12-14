// Fills the database with sample customers, bookings and memberships.
//   npm run seed            add the sample data (running it again replaces it)
//   npm run seed -- --clear remove it
// Only sample records are ever changed. They belong to users whose googleId starts with "seed-".
import mongoose from 'mongoose';
import { catalog, findPackage, findPlan } from './catalog.js';
import { connect } from './db.js';
import { isDuplicate } from './http.js';
import { Booking, Subscription, User } from './models.js';

const DAY = 24 * 60 * 60 * 1000;

const customers = [
  { key: 'thabo', name: 'Thabo (sample)', vehicle: 'White VW Golf GTI', size: 'car', plan: 'cruise' },
  { key: 'lerato', name: 'Lerato (sample)', vehicle: 'Black Toyota Fortuner', size: 'large', plan: 'street' },
  { key: 'sipho', name: 'Sipho (sample)', vehicle: 'Silver BMW 325i', size: 'car' },
  { key: 'anele', name: 'Anele (sample)', vehicle: 'Blue Ford Ranger', size: 'large' },
];

// Days are counted in open days from today, so nothing lands on a Sunday.
const bookings = [
  { customer: 'sipho', day: -6, slot: 0, packageId: 'paint-correction', status: 'completed' },
  { customer: 'lerato', day: -3, slot: 1, packageId: 'express-wash', status: 'completed', credit: true },
  { customer: 'anele', day: -2, slot: 2, packageId: 'full-valet', status: 'cancelled' },
  { customer: 'thabo', day: 1, slot: 0, packageId: 'full-valet', status: 'confirmed', credit: true },
  { customer: 'anele', day: 1, slot: 2, packageId: 'express-wash', status: 'confirmed', mobile: true },
  { customer: 'sipho', day: 2, slot: 1, packageId: 'ceramic-coating', status: 'confirmed', notes: 'Small scratch on the left door.' },
  { customer: 'lerato', day: 4, slot: 3, packageId: 'engine-interior', status: 'reschedule' },
];

function openDay(offset) {
  const date = new Date(Date.now() + 2 * 60 * 60 * 1000); // South African time
  for (let left = Math.abs(offset); left > 0;) {
    date.setTime(date.getTime() + Math.sign(offset) * DAY);
    if (!catalog.booking.closedDays.includes(date.getUTCDay())) left--;
  }
  return date.toISOString().slice(0, 10);
}

async function clear() {
  const ids = await User.find({ googleId: /^seed-/ }).distinct('_id');
  await Booking.deleteMany({ user: { $in: ids } });
  await Subscription.deleteMany({ user: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });
  return ids.length;
}

async function seed() {
  const people = {};
  for (const c of customers) {
    const email = `${c.key}@example.com`;
    const user = await User.create({ googleId: `seed-${c.key}`, email, name: c.name });
    const plan = findPlan(c.plan);
    const sub = plan && await Subscription.create({
      user: user._id, email, planId: plan.id, planCode: 'seed', amount: plan.price, status: 'active',
      reference: `seed-sub-${c.key}`, nextPaymentDate: new Date(Date.now() + 20 * DAY),
    });
    people[c.key] = { ...c, user, sub };
  }

  let added = 0;
  for (const [i, b] of bookings.entries()) {
    const c = people[b.customer];
    const pkg = findPackage(b.packageId);
    const time = catalog.booking.slots[b.slot];
    if (!pkg || !time) continue; // the catalog has changed since this was written
    const date = openDay(b.day);
    const holdsSlot = ['confirmed', 'completed'].includes(b.status);
    try {
      await Booking.create({
        user: c.user._id, packageId: pkg.id, packageName: pkg.name, size: c.size, vehicle: c.vehicle,
        phone: '000 000 0000', locationType: b.mobile ? 'mobile' : 'workshop',
        address: b.mobile ? '1 Sample Street, Johannesburg' : undefined, notes: b.notes,
        date, time, status: b.status,
        amount: b.credit ? 0 : pkg.price[c.size] + (b.mobile ? catalog.location.mobileFee : 0),
        ...(b.credit
          ? { creditKey: `${c.sub.id}:${date.slice(0, 7)}:${pkg.id}:1` }
          : { paidAt: new Date(), reference: `seed-bk-${i}` }),
        ...(holdsSlot && { slotKey: `${date} ${time}` }),
      });
      added++;
    } catch (err) {
      if (!isDuplicate(err)) throw err;
      console.log(`Skipped ${date} ${time}: a real booking already has that time.`);
    }
  }
  console.log(`Added ${customers.length} sample customers and ${added} bookings.`);
}

try {
  await connect();
  console.log(`Database: ${mongoose.connection.name} on ${mongoose.connection.host}`);
  const removed = await clear();
  if (process.argv.includes('--clear')) console.log(`Removed ${removed} sample customers and their records.`);
  else await seed();
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
