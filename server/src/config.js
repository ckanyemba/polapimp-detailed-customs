try { process.loadEnvFile(); } catch { /* no .env file: use the real environment */ }

const env = process.env;

// Demo mode skips Google and Paystack, so it must never run on a deployment.
export const demo = env.DEMO === '1' && !env.VERCEL && env.NODE_ENV !== 'production';

const required = (name) => () => {
  if (!env[name]) throw new Error(`Missing environment variable ${name}`);
  return env[name];
};

export const config = {
  production: Boolean(env.VERCEL) || env.NODE_ENV === 'production',
  googleClientId: env.GOOGLE_CLIENT_ID || '',
  clientUrl: (env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, ''),
  adminEmails: (env.ADMIN_EMAILS || '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean),
  mongoUri: required('MONGODB_URI'),
  jwtSecret: required('JWT_SECRET'),
  paystackKey: required('PAYSTACK_SECRET_KEY'),
};
