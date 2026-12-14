import express from 'express';
import helmet from 'helmet';
import { adminRoutes } from './admin.js';
import { authRoutes } from './auth.js';
import { bookingRoutes } from './bookings.js';
import { catalog } from './catalog.js';
import { config, demo } from './config.js';
import { connect } from './db.js';
import { HttpError } from './http.js';
import { paymentRoutes } from './payments.js';
import { subscriptionRoutes } from './subscriptions.js';

const app = express();
app.use(helmet());
// The raw body is kept because Paystack signs the exact bytes it sends.
app.use(express.json({ limit: '200kb', verify: (req, _res, buf) => { req.rawBody = buf; } }));

app.get('/api/catalog', (_req, res) =>
  res.json({ ...catalog, googleClientId: config.googleClientId, demo }));

app.use('/api', async (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  await connect();
  next();
});
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((err, _req, res, _next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  const message = err instanceof HttpError ? err.message
    : status < 500 ? 'Bad request.' : 'Something went wrong on our side. Please try again.';
  res.status(status).json({ error: message });
});

export default app;
