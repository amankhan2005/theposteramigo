import { Router } from 'express';
import * as auth from '../controllers/auth.js';
import * as catalogue from '../controllers/catalogue.js';
import * as orders from '../controllers/orders.js';
import { findPincode } from '../controllers/pincodes.js';
import * as reviews from '../controllers/reviews.js';
import { saveUpload } from '../controllers/uploads.js';
import { requireUser } from '../middleware/auth.js';
import { authLimiter, orderLimiter, reviewLimiter, trackLimiter, uploadLimiter } from '../middleware/security.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { schemas as s } from '../utils/schemas.js';
import adminRoutes from './admin.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true }));

router.post('/auth/register', authLimiter, validate({ body: s.register }), auth.register);
router.post('/auth/login', authLimiter, validate({ body: s.login }), auth.login);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', auth.me);
router.put('/auth/me', requireUser, validate({ body: s.updateMe }), auth.updateMe);

router.get('/settings', catalogue.publicSettings);
router.get('/pages/:slug', validate({ params: s.slug }), catalogue.getPage);
router.get('/pincodes/:pincode', validate({ params: s.pincode }), findPincode);
router.get('/collections', catalogue.listCollections);
router.get('/home', catalogue.home);
router.get('/products', validate({ query: s.productQuery }), catalogue.listProducts);
router.get('/products/:slug/picks', validate({ params: s.slug }), catalogue.comboPicks);
router.get('/products/:slug', validate({ params: s.slug }), catalogue.getProduct);

router.post('/upload/custom', uploadLimiter, uploadImage('custom-prints', { isPrivate: true }), saveUpload('custom'));
router.post('/upload/review', uploadLimiter, uploadImage('reviews'), saveUpload('review'));

router.post('/cart/price', validate({ body: s.cart }), orders.cartPrice);
router.post('/orders', orderLimiter, validate({ body: s.createOrder }), orders.createOrder);
router.post('/orders/verify', validate({ body: s.verifyPayment }), orders.verifyPayment);
router.get('/orders/mine', requireUser, orders.myOrders);
router.post('/orders/track', trackLimiter, validate({ body: s.track }), orders.trackOrder);

router.get('/reviews', validate({ query: s.reviewQuery }), reviews.listReviews);
router.post('/reviews', reviewLimiter, validate({ body: s.createReview }), reviews.createReview);

router.use('/admin', adminRoutes);

export default router;
