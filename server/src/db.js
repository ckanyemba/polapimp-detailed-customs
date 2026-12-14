import mongoose from 'mongoose';
import { config } from './config.js';
import { Booking, PaystackPlan, Subscription, User } from './models.js';

// Cached across warm serverless invocations.
let ready;

export function connect() {
  ready ??= (async () => {
    await mongoose.connect(config.mongoUri(), { serverSelectionTimeoutMS: 8000 });
    // Double bookings are prevented by unique indexes, so they must exist first.
    await Promise.all([User, Booking, Subscription, PaystackPlan].map((m) => m.init()));
  })().catch((err) => {
    ready = undefined;
    throw err;
  });
  return ready;
}
