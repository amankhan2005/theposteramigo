import { Router } from 'express';
import * as admin from '../controllers/admin.js';
import * as catalogue from '../controllers/adminCatalogue.js';
import { requireAdmin } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { schemas as s } from '../utils/schemas.js';

const router = Router();
router.use(requireAdmin);

const id = validate({ params: s.id });

router.get('/stats', admin.stats);
router.post('/upload', uploadImage('products'), admin.adminUpload);

router.get('/products', validate({ query: s.adminListQuery }), admin.adminProducts);
router.post('/products', validate({ body: s.adminProduct }), admin.createProduct);
router.get('/products/:id', id, admin.adminProduct);
router.put('/products/:id', validate({ params: s.id, body: s.adminProduct }), admin.updateProduct);
router.delete('/products/:id', id, admin.deleteProduct);

router.get('/collections', catalogue.tree);
router.post('/collections', validate({ body: s.adminCollection }), catalogue.createCollection);
router.put('/collections/order', validate({ body: s.adminOrderOf }), catalogue.reorderCollections);
router.put('/collections/:id', validate({ params: s.id, body: s.adminCollection }), catalogue.updateCollection);
router.post('/collections/:id/merge', validate({ params: s.id, body: s.adminMerge }), catalogue.mergeCollection);
router.delete('/collections/:id', id, catalogue.deleteCollection);

router.post('/categories', validate({ body: s.adminCategory }), catalogue.createCategory);
router.put('/categories/order', validate({ body: s.adminCategoryOrder }), catalogue.reorderCategories);
router.put('/categories/:id', validate({ params: s.id, body: s.adminCategory }), catalogue.updateCategory);
router.post('/categories/:id/merge', validate({ params: s.id, body: s.adminMerge }), catalogue.mergeCategory);
router.delete('/categories/:id', id, catalogue.deleteCategory);

router.get('/imports', catalogue.listImports);
router.post('/imports/publish', validate({ body: s.adminIds }), catalogue.publishImports);
router.post('/imports/reject', validate({ body: s.adminIds }), catalogue.rejectImports);
router.post('/imports/restore', catalogue.restoreImports);
router.put('/imports/:id', validate({ params: s.id, body: s.adminImport }), catalogue.updateImport);

router.get('/orders', validate({ query: s.adminListQuery }), admin.adminOrders);
router.get('/orders/:id', id, admin.adminOrder);
router.patch('/orders/:id', validate({ params: s.id, body: s.adminOrder }), admin.updateOrder);

router.get('/settings', admin.getSettings);
router.put('/settings', validate({ body: s.adminSettings }), admin.updateSettings);
router.put('/pages/:slug', validate({ params: s.slug, body: s.adminPage }), admin.updatePage);

router.get('/reviews', validate({ query: s.adminListQuery }), admin.adminReviews);
router.patch('/reviews/:id', validate({ params: s.id, body: s.adminReview }), admin.moderateReview);
router.delete('/reviews/:id', id, admin.deleteReview);

export default router;
