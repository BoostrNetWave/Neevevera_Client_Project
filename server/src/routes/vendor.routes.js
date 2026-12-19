import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  getPublicDisciplines,
  registerVendor,
  loginVendor,
  logoutVendor,
  getVendorMe,
  updateVendorProfile,
  addVendorDisciplines,
  uploadVendorPortalFile,
  getVendors,
  getVendor,
  getVendorIdentity,
  updateVendorStatus,
  toggleVendorInternalBadge,
  reviewVendorPendingChanges,
  updateVendorDisciplineStatus,
  adminListDisciplines,
  adminCreateDiscipline,
  adminUpdateDiscipline,
  adminToggleDiscipline,
  adminSeedDefaultDisciplines,
  adminGetVendorSettings,
  adminUpdateVendorSettings,
} from '../controllers/vendor.controller.js';
import { protect, requireRole } from '../middleware/auth.middleware.js';
import { protectVendor } from '../middleware/vendorAuth.middleware.js';
import { multerUpload, validateUpload } from '../middleware/upload.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const vendorAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many login or registration attempts. Please try again later.' },
});

// ── Public Vendor Portal Routes ──────────────────────────────────────────────
router.get('/disciplines', asyncHandler(getPublicDisciplines));
router.post('/', vendorAuthLimiter, asyncHandler(registerVendor));
router.post('/register', vendorAuthLimiter, asyncHandler(registerVendor));
router.post('/login', vendorAuthLimiter, asyncHandler(loginVendor));
router.post('/logout', logoutVendor);

// ── Authenticated Vendor Portal Routes ───────────────────────────────────────
router.get('/me', protectVendor, asyncHandler(getVendorMe));
router.put('/me/profile', protectVendor, asyncHandler(updateVendorProfile));
router.post('/me/disciplines', protectVendor, asyncHandler(addVendorDisciplines));
router.post(
  '/me/upload',
  protectVendor,
  multerUpload.single('file'),
  (req, res, next) => {
    const allowed = ['vendorDocument', 'projectDocument', 'paymentReceipt'];
    const ctx = allowed.includes(req.body.context) ? req.body.context : 'vendorDocument';
    req.body.context = ctx;
    validateUpload(ctx)(req, res, next);
  },
  asyncHandler(uploadVendorPortalFile)
);

// ── Admin: Discipline & Settings Management (before /:id routes!) ────────────
router.get('/admin/disciplines', protect, requireRole('admin', 'superadmin'), asyncHandler(adminListDisciplines));
router.post('/admin/disciplines', protect, requireRole('admin', 'superadmin'), asyncHandler(adminCreateDiscipline));
router.post('/admin/disciplines/seed-defaults', protect, requireRole('admin', 'superadmin'), asyncHandler(adminSeedDefaultDisciplines));
router.put('/admin/disciplines/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(adminUpdateDiscipline));
router.patch('/admin/disciplines/:id/toggle', protect, requireRole('admin', 'superadmin'), asyncHandler(adminToggleDiscipline));

router.get('/admin/settings', protect, requireRole('admin', 'superadmin'), asyncHandler(adminGetVendorSettings));
router.put('/admin/settings', protect, requireRole('admin', 'superadmin'), asyncHandler(adminUpdateVendorSettings));

// ── Admin: Vendor Management Routes ──────────────────────────────────────────
router.get('/', protect, requireRole('admin', 'superadmin'), asyncHandler(getVendors));
router.get('/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(getVendor));
router.get('/:id/identity', protect, requireRole('admin', 'superadmin'), asyncHandler(getVendorIdentity));
router.patch('/:id/status', protect, requireRole('admin', 'superadmin'), asyncHandler(updateVendorStatus));
router.patch('/:id/internal', protect, requireRole('admin', 'superadmin'), asyncHandler(toggleVendorInternalBadge));
router.patch('/:id/changes', protect, requireRole('admin', 'superadmin'), asyncHandler(reviewVendorPendingChanges));
router.patch('/:id/disciplines/:disciplineId', protect, requireRole('admin', 'superadmin'), asyncHandler(updateVendorDisciplineStatus));

export default router;
