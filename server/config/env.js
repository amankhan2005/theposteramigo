import 'dotenv/config';

const isProd = process.env.NODE_ENV === 'production';
const list = (v) => (v || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
/** A site on https://www.example.com is also reached as https://example.com (and the other way round): allow both. */
const withTwins = (urls) => [...new Set(urls.flatMap((u) => {
  const m = /^https:\/\/(www\.)?([^/:]+)$/.exec(u);
  if (!m || m[2] === 'localhost' || /^[\d.]+$/.test(m[2])) return [u];
  return [u, `https://${m[1] ? '' : 'www.'}${m[2]}`];
}))];

export const env = {
  isProd,
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  // Comma-separated so both the apex and www domains can be allowed.
  clientUrls: withTwins(list(process.env.CLIENT_URL)),
  cloudinary: {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM,
  },
  // Public: the same ID is used by the sign-in button in the browser. No client secret is needed.
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  whatsappNumber: (process.env.WHATSAPP_NUMBER || '').replace(/\D/g, ''),
};

env.siteUrl = env.clientUrls[0];
env.cloudinaryReady = Object.values(env.cloudinary).every(Boolean);
env.razorpayReady = Boolean(env.razorpay.keyId && env.razorpay.keySecret);

export function assertEnv() {
  const missing = [];
  if (!env.mongoUri) missing.push('MONGO_URI');
  if (!env.jwtSecret) missing.push('JWT_SECRET');
  if (!env.clientUrls.length) missing.push('CLIENT_URL');
  // Render's disk is wiped on every deploy, so local uploads are only OK in development.
  if (isProd && !env.cloudinaryReady) missing.push('CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET');
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}. Run "npm run setup" in the server folder, or see .env.example`);
  if (isProd && env.jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters in production');
}
