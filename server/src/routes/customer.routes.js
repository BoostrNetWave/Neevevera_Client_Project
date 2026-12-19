import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  registerCustomer,
  loginCustomer,
  logoutCustomer,
  getCustomerMe,
  updateCustomerMe,
  uploadCustomerPortalFile,
  getCustomerPaymentConfig,
  listMyCustomerProjects,
  createCustomerProjectRequest,
  getMyCustomerProjectDetail,
  confirmCustomerQuotation,
  postCustomerProjectMessage,
  addCustomerProjectDocument,
  listMyCustomerPayments,
  submitOfflineCustomerPayment,
  createCustomerRazorpayOrder,
  verifyCustomerRazorpayPayment,
  listAdminCustomers,
  getAdminCustomerDetail,
  updateAdminCustomerStatus,
  listAdminCustomerProjects,
  getAdminCustomerProjectDetail,
  updateAdminCustomerProject,
  postAdminCustomerMessage,
  addAdminCustomerDocument,
  createAdminCustomerPaymentRequest,
  listAdminCustomerPayments,
  verifyAdminCustomerPayment,
} from '../controllers/customer.controller.js';
import { protect, requireRole } from '../middleware/auth.middleware.js';
import { protectCustomer } from '../middleware/customerAuth.middleware.js';
import { multerUpload, validateUpload } from '../middleware/upload.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const portalAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many login or registration attempts. Please try again later.' },
});

// ── Customer Auth ────────────────────────────────────────────────────────────
router.post('/register', portalAuthLimiter, asyncHandler(registerCustomer));
router.post('/login', portalAuthLimiter, asyncHandler(loginCustomer));
router.post('/logout', logoutCustomer);

// ── Authenticated Customer Portal Routes ─────────────────────────────────────
router.get('/me', protectCustomer, asyncHandler(getCustomerMe));
router.put('/me', protectCustomer, asyncHandler(updateCustomerMe));
router.get('/me/payment-config', protectCustomer, getCustomerPaymentConfig);
router.post(
  '/me/upload',
  protectCustomer,
  multerUpload.single('file'),
  (req, res, next) => {
    const ctx = req.body.context === 'paymentReceipt' ? 'paymentReceipt' : 'customerDocument';
    req.body.context = ctx;
    validateUpload(ctx)(req, res, next);
  },
  asyncHandler(uploadCustomerPortalFile)
);

router.get('/me/projects', protectCustomer, asyncHandler(listMyCustomerProjects));
router.post('/me/projects', protectCustomer, asyncHandler(createCustomerProjectRequest));
router.get('/me/projects/:id', protectCustomer, asyncHandler(getMyCustomerProjectDetail));
router.post('/me/projects/:id/confirm', protectCustomer, asyncHandler(confirmCustomerQuotation));
router.post('/me/projects/:id/messages', protectCustomer, asyncHandler(postCustomerProjectMessage));
router.post('/me/projects/:id/documents', protectCustomer, asyncHandler(addCustomerProjectDocument));

router.get('/me/payments', protectCustomer, asyncHandler(listMyCustomerPayments));
router.post('/me/projects/:id/payments/offline', protectCustomer, asyncHandler(submitOfflineCustomerPayment));
router.post('/me/projects/:id/payments/razorpay-order', protectCustomer, asyncHandler(createCustomerRazorpayOrder));
router.post('/me/projects/:id/payments/razorpay-verify', protectCustomer, asyncHandler(verifyCustomerRazorpayPayment));

// ── Admin Customer & Project Management Routes ───────────────────────────────
router.get('/admin/list', protect, requireRole('admin', 'superadmin'), asyncHandler(listAdminCustomers));
router.get('/admin/customers/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(getAdminCustomerDetail));
router.patch('/admin/customers/:id/status', protect, requireRole('admin', 'superadmin'), asyncHandler(updateAdminCustomerStatus));

router.get('/admin/projects', protect, requireRole('admin', 'superadmin'), asyncHandler(listAdminCustomerProjects));
router.get('/admin/projects/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(getAdminCustomerProjectDetail));
router.patch('/admin/projects/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(updateAdminCustomerProject));
router.post('/admin/projects/:id/messages', protect, requireRole('admin', 'superadmin'), asyncHandler(postAdminCustomerMessage));
router.post('/admin/projects/:id/documents', protect, requireRole('admin', 'superadmin'), asyncHandler(addAdminCustomerDocument));
router.post('/admin/projects/:id/payment-requests', protect, requireRole('admin', 'superadmin'), asyncHandler(createAdminCustomerPaymentRequest));

router.get('/admin/payments', protect, requireRole('admin', 'superadmin'), asyncHandler(listAdminCustomerPayments));
router.patch('/admin/payments/:paymentId/verify', protect, requireRole('admin', 'superadmin'), asyncHandler(verifyAdminCustomerPayment));

export default router;
