import { Router } from 'express';
import * as admin from '../controllers/admin.js';
import { changePassword } from '../controllers/auth.js';
import * as reviews from '../controllers/reviews.js';
import * as emails from '../controllers/adminEmails.js';
import * as orders from '../controllers/adminOrders.js';
import * as finance from '../controllers/finance.js';
import { saveUpload } from '../controllers/uploads.js';
import * as catalogue from '../controllers/adminCatalogue.js';
import * as creators from '../controllers/creators.js';
import * as faqs from '../controllers/faqs.js';
import * as polaroids from '../controllers/polaroids.js';
import * as printQueue from '../controllers/printQueue.js';
import * as requests from '../controllers/requests.js';
import * as walls from '../controllers/walls.js';
import { requireAdmin } from '../middleware/auth.js';
import { uploadReceipt } from '../middleware/receipt.js';
import { uploadImage } from '../middleware/upload.js';
import { authLimiter } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { schemas as s } from '../utils/schemas.js';

const router = Router();
router.use(requireAdmin);

const id = validate({ params: s.id });

router.get('/stats', orders.dashboard);
// Admin > Account: the admin's own password. Every other session of theirs ends.
router.post('/account/password', authLimiter, validate({ body: s.changePassword }), changePassword);
router.post('/upload', uploadImage('products'), admin.adminUpload);
// A customer's photo for an order typed in by hand. Private, like the ones customers upload.
router.post('/upload/custom', uploadImage('custom-prints', { isPrivate: true }), saveUpload('custom'));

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

// Orders. Routes without :id come first.
router.get('/orders', validate({ query: s.adminOrderQuery }), orders.listOrders);
router.post('/orders', validate({ body: s.adminNewOrder }), orders.createAdminOrder);
router.post('/orders/price', validate({ body: s.adminOrderPrice }), orders.priceAdminOrder);
router.get('/orders/export', validate({ query: s.adminOrderQuery }), orders.exportOrders);
router.get('/orders/labels.pdf', validate({ query: s.adminBulkIds }), orders.labels);
router.get('/orders/invoices.zip', validate({ query: s.adminBulkIds }), orders.invoicesZip);
router.post('/orders/bulk/status', validate({ body: s.adminBulkStatus }), orders.bulkStatus);
router.get('/customers', validate({ query: s.searchQuery }), orders.findCustomers);
router.get('/catalogue', validate({ query: s.searchQuery }), orders.findPosters);
router.post('/downloads', validate({ body: s.adminDownloadLink }), orders.downloadLink);
router.get('/downloads.zip', validate({ query: s.downloadQuery }), orders.downloadOrdersZip);
router.get('/orders/:id/files.zip', validate({ params: s.id, query: s.downloadQuery }), orders.downloadOrderZip);
router.get('/orders/:id/files/:key', validate({ params: s.fileParams, query: s.downloadQuery }), orders.downloadFile);
router.get('/requests', validate({ query: s.adminRequestQuery }), requests.listRequests);
router.get('/requests/:id', id, requests.getRequest);
router.put('/requests/:id', validate({ params: s.id, body: s.adminRequestEdit }), requests.editRequest);
router.post('/requests/:id/confirm', validate({ params: s.id, body: s.adminRequestConfirm }), requests.confirmRequest);
router.post('/requests/:id/reject', validate({ params: s.id, body: s.adminRequestReject }), requests.rejectRequest);
router.get('/orders/:id', id, orders.getOrder);
router.put('/orders/:id', validate({ params: s.id, body: s.adminEditOrder }), orders.editAdminOrder);
router.put('/orders/:id/notes', validate({ params: s.id, body: s.adminOrderNotes }), orders.saveNotes);
router.post('/orders/:id/status', validate({ params: s.id, body: s.adminOrderStatus }), orders.setStatus);
router.post('/orders/:id/cancel', validate({ params: s.id, body: s.adminCancel }), orders.cancel);
router.post('/orders/:id/uncancel', id, orders.uncancel);
router.put('/orders/:id/shipping', validate({ params: s.id, body: s.adminOrderShipping }), orders.saveShipping);
router.post('/orders/:id/payments', validate({ params: s.id, body: s.adminPayment }), orders.recordPayment);
router.delete('/orders/:id/payments/:paymentId', validate({ params: s.paymentParams }), orders.deletePayment);
router.get('/orders/:id/invoice.pdf', validate({ params: s.id, query: s.invoiceQuery }), orders.invoice);
router.get('/orders/:id/emails/:type/preview', validate({ params: s.emailParams, query: s.emailPreviewQuery }), orders.previewEmail);
router.post('/orders/:id/emails', validate({ params: s.id, body: s.adminSendEmail }), orders.sendEmail);
router.get('/emails/setup', emails.setup);
router.post('/emails/test', validate({ body: s.adminTestEmails }), emails.sendTest);
router.get('/emails/test/:type', validate({ params: s.testEmailParams }), emails.previewTest);
router.get('/emails/scheduled', validate({ query: s.scheduledQuery }), emails.listScheduled);
router.post('/emails/scheduled/:id/send', id, emails.sendScheduled);
router.post('/emails/scheduled/:id/cancel', id, emails.cancelScheduled);
router.get('/emails', validate({ query: s.adminEmailQuery }), orders.listEmails);
router.post('/emails/:id/retry', id, orders.retry);

// Money
router.get('/finance/report', validate({ query: s.financeReport }), finance.report);
router.get('/finance/entries', validate({ query: s.financeQuery }), finance.listEntries);
router.get('/finance/revenue', validate({ query: s.financeQuery }), finance.listRevenue);
router.post('/finance/entries', validate({ body: s.financeEntry }), finance.createEntry);
router.post('/finance/receipt', uploadReceipt, finance.uploadedReceipt);
router.put('/finance/entries/:id', validate({ params: s.id, body: s.financeEntry }), finance.updateEntry);
router.delete('/finance/entries/:id', id, finance.deleteEntry);
router.get('/finance/entries/:id/receipt', id, finance.receipt);
router.get('/finance/export', validate({ query: s.financeExport }), finance.exportFinance);
router.get('/audit', validate({ query: s.auditQuery }), finance.auditLog);

// What is waiting to be printed, and the pocket print sheets
router.get('/print-queue', printQueue.printQueue);
router.get('/print-queue/pocket.pdf', validate({ query: s.adminPocketSheets }), printQueue.pocketSheets);

// Build your wall: room mockups, drawn layouts. Customer reels. Sets
router.get('/mockups', walls.adminMockups);
router.post('/mockups', validate({ body: s.adminMockup }), walls.createMockup);
router.put('/mockups/order', validate({ body: s.adminOrderOf }), walls.reorderMockups);
router.put('/mockups/:id', validate({ params: s.id, body: s.adminMockup }), walls.updateMockup);
router.delete('/mockups/:id', id, walls.deleteMockup);
router.get('/wall-layouts', walls.adminLayouts);
router.post('/wall-layouts', validate({ body: s.adminWallLayout }), walls.createLayout);
router.put('/wall-layouts/order', validate({ body: s.adminOrderOf }), walls.reorderLayouts);
router.put('/wall-layouts/:id', validate({ params: s.id, body: s.adminWallLayout }), walls.updateLayout);
router.delete('/wall-layouts/:id', id, walls.deleteLayout);
router.get('/reels', walls.adminReels);
router.post('/reels/sign', walls.signReelUpload);
router.post('/reels/file', walls.receiveLocalReel, walls.localReel);
router.post('/reels', validate({ body: s.adminReel }), walls.createReel);
router.put('/reels/order', validate({ body: s.adminOrderOf }), walls.reorderReels);
router.put('/reels/:id', validate({ params: s.id, body: s.adminReel }), walls.updateReel);
router.delete('/reels/:id', id, walls.deleteReel);
router.get('/sets', walls.adminSets);
router.put('/sets/:id', validate({ params: s.id, body: s.adminSet }), walls.updateSet);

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

router.get('/reviews', validate({ query: s.adminReviewQuery }), reviews.adminReviews);
router.patch('/reviews/:id', validate({ params: s.id, body: s.adminReview }), reviews.moderateReview);
router.delete('/reviews/:id', id, reviews.deleteReview);

export default router;
