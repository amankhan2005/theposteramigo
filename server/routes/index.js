import { Router } from 'express';
import { env } from '../config/env.js';
import { mailProvider } from '../utils/mail.js';
import Settings from '../models/Settings.js';
import { ApiError } from '../utils/ApiError.js';
import * as auth from '../controllers/auth.js';
import * as cart from '../controllers/cart.js';
import * as catalogue from '../controllers/catalogue.js';
import { apply } from '../controllers/creators.js';
import { listFaqs } from '../controllers/faqs.js';
import * as orders from '../controllers/orders.js';
import * as requests from '../controllers/requests.js';
import { findPincode } from '../controllers/pincodes.js';
import { listSamples } from '../controllers/polaroids.js';
import * as reviews from '../controllers/reviews.js';
import { listReels, listWalls } from '../controllers/walls.js';
import { polaroidFolder, saveUpload } from '../controllers/uploads.js';
import { requireUser } from '../middleware/auth.js';
import { adminLoginLimiter, authLimiter, creatorLimiter, orderLimiter, packLimiter, reviewLimiter, trackLimiter, uploadLimiter } from '../middleware/security.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { schemas as s } from '../utils/schemas.js';
import adminRoutes from './admin.js';

const router = Router();

/** Polaroid photos are only taken while polaroids are switched on in Admin > Settings. */
async function polaroidsOn(_req, _res, next) {
  if (!(await Settings.get()).polaroidsEnabled) throw new ApiError(403, 'Custom polaroids are not available right now.');
  next();
}

// Public: says only whether email sending is set up (resend, none or outbox), never addresses or keys.
router.get('/health', (_req, res) => res.json({ ok: true, email: mailProvider, adminEmail: env.adminEmails.length > 0 }));

router.post('/auth/register', authLimiter, validate({ body: s.register }), auth.register);
router.post('/auth/login', authLimiter, validate({ body: s.login }), auth.login);
router.post('/auth/admin/login', adminLoginLimiter, validate({ body: s.login }), auth.adminLogin);
router.post('/auth/google', authLimiter, validate({ body: s.google }), auth.google);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', auth.me);
router.put('/auth/me', requireUser, validate({ body: s.updateMe }), auth.updateMe);
// Change (or, for a Google account, set) the password. Limited like a login, since it checks the current password.
router.post('/auth/password', authLimiter, requireUser, validate({ body: s.changePassword }), auth.changePassword);

router.get('/settings', catalogue.publicSettings);
router.get('/pages/:slug', validate({ params: s.slug }), catalogue.getPage);
router.get('/faqs', listFaqs);
router.get('/polaroid-samples', listSamples);
router.post('/creators', creatorLimiter, validate({ body: s.creator }), apply);
router.get('/pincodes/:pincode', validate({ params: s.pincode }), findPincode);
router.get('/collections', catalogue.listCollections);
router.get('/home', catalogue.home);
router.get('/walls', listWalls);
router.get('/reels', listReels);
router.get('/products', validate({ query: s.productQuery }), catalogue.listProducts);
router.get('/products/:slug/picks', validate({ params: s.slug }), catalogue.comboPicks);
router.get('/products/:slug', validate({ params: s.slug }), catalogue.getProduct);

router.post('/upload/custom', uploadLimiter, uploadImage('custom-prints', { isPrivate: true }), saveUpload('custom'));
router.post('/upload/polaroid', polaroidsOn, packLimiter, uploadImage(polaroidFolder, { isPrivate: true, small: true }), saveUpload('polaroid'));

router.post('/cart/price', validate({ body: s.cart }), orders.cartPrice);
// The cart of a logged-in customer, the same on every device
router.get('/cart', requireUser, cart.getCart);
router.put('/cart', requireUser, validate({ body: s.cartSync }), cart.putCart);
router.post('/cart/merge', requireUser, validate({ body: s.cartSync }), cart.mergeCart);
router.post('/orders', orders.ordersOn, orderLimiter, validate({ body: s.createOrder }), orders.createOrder);
router.post('/requests', orderLimiter, validate({ body: s.orderRequest }), requests.createRequest);
router.post('/orders/verify', orders.ordersOn, validate({ body: s.verifyPayment }), orders.verifyPayment);
router.get('/orders/mine', requireUser, orders.myOrders);
router.get('/orders/:orderNumber/invoice.pdf', requireUser, validate({ params: s.myInvoice }), orders.myInvoice);
router.post('/orders/track', trackLimiter, validate({ body: s.track }), orders.trackOrder);
// The order page every email links to (a signed link, no login)
router.get('/orders/view', trackLimiter, validate({ query: s.token }), orders.viewOrder);
router.post('/orders/:orderNumber/review-link', requireUser, validate({ params: s.orderNumberParams }), reviews.myReviewLink);

router.get('/reviews', validate({ query: s.reviewQuery }), reviews.listReviews);
router.get('/reviews/home', reviews.homeReviews);
// The review page, from the signed link in the review email: only buyers of a delivered order review
router.get('/reviews/order', trackLimiter, validate({ query: s.token }), reviews.reviewPage);
router.post('/reviews/upload', uploadLimiter, reviews.checkUploadToken, uploadImage('reviews', { isPrivate: true }), saveUpload('review'));
router.post('/reviews', reviewLimiter, validate({ body: s.submitReviews }), reviews.submitReviews);
router.post('/emails/unsubscribe', trackLimiter, validate({ body: s.token }), reviews.unsubscribe);

router.use('/admin', adminRoutes);

export default router;
