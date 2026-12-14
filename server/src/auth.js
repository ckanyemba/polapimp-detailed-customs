import { Router } from 'express';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { config, demo } from './config.js';
import { HttpError, text } from './http.js';
import { User } from './models.js';

const COOKIE = 'session';
const WEEK = 7 * 24 * 60 * 60;
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.production, path: '/' };
const google = new OAuth2Client();

const isAdmin = (user) => demo || config.adminEmails.includes(user.email);
const publicUser = (user) => ({ name: user.name, email: user.email, picture: user.picture, isAdmin: isAdmin(user) });

async function readUser(req) {
  const match = /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie || '');
  if (!match) return null;
  let id;
  try {
    id = jwt.verify(match[1], config.jwtSecret(), { algorithms: ['HS256'] }).sub;
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return null;
    throw err;
  }
  return User.findById(id);
}

export async function requireUser(req, _res, next) {
  req.user = await readUser(req);
  if (!req.user) throw new HttpError(401, 'Please sign in first.');
  next();
}

export function requireAdmin(req, _res, next) {
  if (!isAdmin(req.user)) throw new HttpError(403, 'This page is for the workshop team.');
  next();
}

async function signIn(res, { googleId, ...profile }) {
  const user = await User.findOneAndUpdate({ googleId }, profile, { upsert: true, returnDocument: 'after' });
  const token = jwt.sign({}, config.jwtSecret(), { subject: user.id, expiresIn: WEEK });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: WEEK * 1000 });
  res.json({ user: publicUser(user) });
}

export const authRoutes = Router();

authRoutes.get('/me', async (req, res) => {
  const user = await readUser(req);
  res.json({ user: user && publicUser(user) });
});

authRoutes.post('/google', async (req, res) => {
  if (!config.googleClientId) throw new HttpError(503, 'Google sign-in is not set up yet.');
  const credential = text(req.body?.credential, 'Credential', { max: 5000 });
  let payload;
  try {
    const ticket = await google.verifyIdToken({ idToken: credential, audience: config.googleClientId });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'Google sign-in failed. Please try again.');
  }
  if (!payload.email_verified) throw new HttpError(401, 'Your Google email address is not verified.');
  await signIn(res, {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name,
    picture: payload.picture,
  });
});

if (demo) {
  authRoutes.post('/demo', (_req, res) =>
    signIn(res, { googleId: 'demo', email: 'demo@example.com', name: 'Demo Customer' }));
}

authRoutes.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE, cookieOptions);
  res.json({ ok: true });
});
