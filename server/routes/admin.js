import { Router } from 'express';
import * as admin from '../controllers/admin.js';
import * as catalogue from '../controllers/adminCatalogue.js';
import * as creators from '../controllers/creators.js';
import * as faqs from '../controllers/faqs.js';
import * as polaroids from '../controllers/polaroids.js';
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

router.get('/orders/:id/photos.zip', id, polaroids.originalPhotos);
router.get('/orders/:id/packs/:line/sheets.pdf', validate({ params: s.packLine }), polaroids.printSheets);

router.get('/polaroid-samples', polaroids.adminSamples);
router.post('/polaroid-samples', uploadImage('polaroids/samples'), polaroids.addSample);
router.put('/polaroid-samples/order', validate({ body: s.adminOrderOf }), polaroids.reorderSamples);
router.patch('/polaroid-samples/:id', validate({ params: s.id, body: s.adminSample }), polaroids.updateSample);
router.delete('/polaroid-samples/:id', id, polaroids.deleteSample);

router.get('/faqs', faqs.adminFaqs);
router.post('/faqs', validate({ body: s.adminFaq }), faqs.createFaq);
router.put('/faqs/order', validate({ body: s.adminFaqOrder }), faqs.reorderFaqs);
router.put('/faqs/:id', validate({ params: s.id, body: s.adminFaq }), faqs.updateFaq);
router.delete('/faqs/:id', id, faqs.deleteFaq);

// Creators' phone numbers and emails. Everything in this file is for the "admin" role only; keep it so if you add other roles.
router.get('/badges', creators.badges);
router.get('/creators', validate({ query: s.creatorQuery }), creators.listApplications);
router.get('/creators/export.csv', validate({ query: s.creatorQuery }), creators.exportApplications);
router.get('/creators/:id', id, creators.getApplication);
router.patch('/creators/:id', validate({ params: s.id, body: s.creatorStatus }), creators.setStatus);
router.post('/creators/:id/notes', validate({ params: s.id, body: s.creatorNote }), creators.addNote);
router.delete('/creators/:id', id, creators.deleteApplication);

router.get('/home-layout', admin.getHomeLayout);
router.put('/home-layout', validate({ body: s.adminHomeLayout }), admin.saveHomeLayout);
router.put('/home-layout/rows', validate({ body: s.adminHomeRows }), admin.saveHomeRows);
router.get('/settings', admin.getSettings);
router.put('/settings', validate({ body: s.adminSettings }), admin.updateSettings);
router.put('/pages/:slug', validate({ params: s.slug, body: s.adminPage }), admin.updatePage);

router.get('/reviews', validate({ query: s.adminListQuery }), admin.adminReviews);
router.patch('/reviews/:id', validate({ params: s.id, body: s.adminReview }), admin.moderateReview);
router.delete('/reviews/:id', id, admin.deleteReview);

export default router;
