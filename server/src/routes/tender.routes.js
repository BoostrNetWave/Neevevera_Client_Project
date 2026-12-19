import { Router } from 'express';
import {
  listAdminTenders,
  listAllAdminApplications,
  createAdminTender,
  getAdminTenderDetail,
  updateAdminTender,
  updateApplicationReviewStatus,
  selectVendorForTender,
  listVendorAvailableTenders,
  getVendorTenderDetail,
  applyToTender,
  listMyTenderApplications,
} from '../controllers/tender.controller.js';
import { protect, requireRole } from '../middleware/auth.middleware.js';
import { protectVendor } from '../middleware/vendorAuth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// ── Vendor Portal Tender Routes ──────────────────────────────────────────────
router.get('/vendor/available', protectVendor, asyncHandler(listVendorAvailableTenders));
router.get('/vendor/available/:id', protectVendor, asyncHandler(getVendorTenderDetail));
router.post('/vendor/available/:id/apply', protectVendor, asyncHandler(applyToTender));
router.get('/vendor/my-applications', protectVendor, asyncHandler(listMyTenderApplications));

// ── Admin Tender & Comparison Routes ─────────────────────────────────────────
router.get('/admin', protect, requireRole('admin', 'superadmin'), asyncHandler(listAdminTenders));
router.get('/admin/applications', protect, requireRole('admin', 'superadmin'), asyncHandler(listAllAdminApplications));
router.post('/admin', protect, requireRole('admin', 'superadmin'), asyncHandler(createAdminTender));
router.get('/admin/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(getAdminTenderDetail));
router.put('/admin/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(updateAdminTender));
router.patch('/admin/:tenderId/applications/:appId/status', protect, requireRole('admin', 'superadmin'), asyncHandler(updateApplicationReviewStatus));
router.post('/admin/:tenderId/applications/:appId/select', protect, requireRole('admin', 'superadmin'), asyncHandler(selectVendorForTender));

export default router;
