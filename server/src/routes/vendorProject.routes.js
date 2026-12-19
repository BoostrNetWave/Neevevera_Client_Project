import { Router } from 'express';
import {
  listMyVendorProjects,
  getMyVendorProjectDetail,
  postVendorProjectMessage,
  addVendorProjectDocument,
  listMyVendorPayments,
  listAdminVendorProjects,
  getAdminVendorProjectDetail,
  postAdminProjectMessage,
  addAdminProjectDocument,
  addAdminProjectUpdate,
  listAdminVendorPayments,
  recordAdminVendorPayment,
  listAdminBusinessDocuments,
} from '../controllers/vendorProject.controller.js';
import { protect, requireRole } from '../middleware/auth.middleware.js';
import { protectVendor } from '../middleware/vendorAuth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// ── Vendor Authenticated Routes ──────────────────────────────────────────────
router.get('/vendor', protectVendor, asyncHandler(listMyVendorProjects));
router.get('/vendor-payments', protectVendor, asyncHandler(listMyVendorPayments));
router.get('/vendor/:id', protectVendor, asyncHandler(getMyVendorProjectDetail));
router.post('/vendor/:id/messages', protectVendor, asyncHandler(postVendorProjectMessage));
router.post('/vendor/:id/documents', protectVendor, asyncHandler(addVendorProjectDocument));

// ── Admin Project & Payment Management Routes ────────────────────────────────
router.get('/admin', protect, requireRole('admin', 'superadmin'), asyncHandler(listAdminVendorProjects));
router.get('/admin/payments', protect, requireRole('admin', 'superadmin'), asyncHandler(listAdminVendorPayments));
router.get('/admin/documents', protect, requireRole('admin', 'superadmin'), asyncHandler(listAdminBusinessDocuments));
router.get('/admin/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(getAdminVendorProjectDetail));
router.post('/admin/:id/messages', protect, requireRole('admin', 'superadmin'), asyncHandler(postAdminProjectMessage));
router.post('/admin/:id/documents', protect, requireRole('admin', 'superadmin'), asyncHandler(addAdminProjectDocument));
router.post('/admin/:id/updates', protect, requireRole('admin', 'superadmin'), asyncHandler(addAdminProjectUpdate));
router.post('/admin/:id/payments', protect, requireRole('admin', 'superadmin'), asyncHandler(recordAdminVendorPayment));

export default router;
