import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { connectDB } from './config/db.js';
import { assertEnv, env } from './config/env.js';
import { startRepeats } from './controllers/finance.js';
import { razorpayWebhook } from './controllers/orders.js';
import { resendWebhook } from './controllers/webhooks.js';
import { shareProduct, sitemap } from './controllers/seo.js';
import { loadUser } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import { apiLimiter, sameOriginOnly } from './middleware/security.js';
import routes from './routes/index.js';
import { UPLOAD_DIR } from './utils/storage.js';
import { startCleanup } from './utils/cleanup.js';
import { startEmailRetries } from './utils/emailService.js';
import { startRequestExpiry } from './controllers/requests.js';
import { mailProvider } from './utils/mail.js';
import { upgradeStore } from './utils/upgrade.js';
import { startScheduler } from './utils/scheduler.js';

assertEnv();

const app = express();
app.set('trust proxy', 1); // Render puts one proxy in front of the app
app.disable('x-powered-by');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());

app.get('/sitemap.xml', sitemap);
app.get('/share/product/:slug', shareProduct);

// The webhook signature covers the raw bytes, so this must run before express.json().
app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json', limit: '1mb' }), razorpayWebhook);
app.post('/api/webhooks/resend', express.raw({ type: 'application/json', limit: '1mb' }), resendWebhook);

app.use(cors({ origin: env.clientUrls, credentials: true }));
app.use('/api', apiLimiter, sameOriginOnly, express.json({ limit: '800kb' }), cookieParser(), loadUser, routes);

// Without Cloudinary keys (development only) images are stored on disk.
if (!env.cloudinaryReady) app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1h' }));

app.use(notFound);
app.use(errorHandler);

await connectDB();
await upgradeStore();
const server = app.listen(env.port, () => {
  console.log(`API running on http://localhost:${env.port}`);
  if (!env.cloudinaryReady) console.warn('Cloudinary keys are not set: saving images to server/uploads (development only)');
  if (mailProvider !== 'resend') console.warn(`Email is not set up (RESEND_API_KEY, MAIL_FROM): ${env.isProd ? 'no emails are sent' : 'emails are saved in server/outbox (development only)'}`);
  if (!env.adminEmails.length) console.warn('ADMIN_EMAIL is not set: nobody gets the new order emails');
  if (!env.razorpayReady) console.warn('Razorpay keys are not set: only Cash on Delivery is available');
});
startCleanup();
startEmailRetries();
startRequestExpiry();
startScheduler();
startRepeats();
server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${env.port} is already in use. Set PORT in .env.` : err);
  process.exit(1);
});
