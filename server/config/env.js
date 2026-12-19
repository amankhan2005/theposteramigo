import 'dotenv/config';

const isProd = process.env.NODE_ENV === 'production';
const list = (v) => (v || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
/**
 * A site on https://www.example.com is also reached as https://example.com (and the other way round): allow both,
 * and https://admin.example.com for the admin panel. Other subdomains are taken as they are.
 */
const withTwins = (urls) => [...new Set(urls.flatMap((u) => {
  if (/^http:\/\/localhost(:\d+)?$/.test(u)) return [u, u.replace('localhost', 'admin.localhost')]; // the admin panel in development
  const m = /^https:\/\/(www\.)?([^/:]+)$/.exec(u);
  if (!m || m[2] === 'localhost' || /^[\d.]+$/.test(m[2])) return [u];
  if (!m[1] && m[2].split('.').length > 2) return [u]; // admin.example.com
  // and the admin panel, on its own subdomain of the same site (the auth cookie works there because it is the same site)
  return [u, `https://${m[1] ? '' : 'www.'}${m[2]}`, `https://admin.${m[2]}`];
}))];
const emailList = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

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
  // Emails are sent with Resend (resend.com). Without a key: saved in server/outbox in development, not sent in production.
  mail: {
    resendKey: (process.env.RESEND_API_KEY || '').trim(),
    webhookSecret: (process.env.RESEND_WEBHOOK_SECRET || '').trim(),
    from: (process.env.MAIL_FROM || '').trim(),
    replyTo: (process.env.MAIL_REPLY_TO || '').trim(),
  },
  adminEmails: emailList(process.env.ADMIN_EMAIL), // who gets the new order alerts; several can be separated with commas
  // Public: the same ID is used by the sign-in button in the browser. No client secret is needed.
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  whatsappNumber: (process.env.WHATSAPP_NUMBER || '').replace(/\D/g, ''),
};

// The shop is the first address that is not the admin panel. The admin panel is on admin.<shop domain>, or /admin locally.
env.siteUrl = env.clientUrls.find((u) => !/^https?:\/\/admin\./.test(u)) || env.clientUrls[0];
env.adminUrl = (process.env.ADMIN_URL || '').replace(/\/$/, '') || env.clientUrls.find((u) => /^https?:\/\/admin\./.test(u)) || `${env.siteUrl}/admin`;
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
