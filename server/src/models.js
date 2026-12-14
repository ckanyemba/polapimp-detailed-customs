import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true, index: true });

export const User = model('User', new Schema({
  googleId: { type: String, required: true, unique: true },
  email: { type: String, required: true, lowercase: true },
  name: String,
  picture: String,
}, { timestamps: true }));

// pending: waiting for payment. expired: payment never came, slot released.
// reschedule: payment came after the slot was released and somebody else took it.
export const BOOKING_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'expired', 'reschedule'];

export const Booking = model('Booking', new Schema({
  user: ref('User'),
  packageId: { type: String, required: true },
  packageName: { type: String, required: true },
  size: { type: String, required: true },
  vehicle: { type: String, required: true },
  phone: { type: String, required: true },
  locationType: { type: String, enum: ['workshop', 'mobile'], required: true },
  address: String,
  notes: String,
  date: { type: String, required: true },
  time: { type: String, required: true },
  amount: { type: Number, required: true }, // rand
  status: { type: String, enum: BOOKING_STATUSES, required: true },
  reference: { type: String, unique: true, sparse: true },
  holdExpiresAt: Date,
  paidAt: Date,
  slotKey: { type: String, unique: true, sparse: true }, // set only while the slot is taken
  creditKey: { type: String, unique: true, sparse: true }, // set only while a membership credit is used
}, { timestamps: true }));

export const Subscription = model('Subscription', new Schema({
  user: ref('User'),
  email: { type: String, required: true, lowercase: true },
  planId: { type: String, required: true },
  planCode: { type: String, required: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'active', 'past_due', 'cancelling', 'cancelled'], default: 'pending' },
  reference: { type: String, required: true, unique: true },
  subscriptionCode: { type: String, unique: true, sparse: true },
  emailToken: String,
  nextPaymentDate: Date,
}, { timestamps: true }));

// Remembers which Paystack plan matches each plan and price.
export const PaystackPlan = model('PaystackPlan', new Schema({
  key: { type: String, required: true, unique: true },
  code: { type: String, required: true },
}));
