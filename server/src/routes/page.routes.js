import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  getPublicNavPages,
  getPublicPageBySlug,
  submitDynamicPageForm,
  getAdminPages,
  getAdminPageById,
  createPage,
  updatePage,
  togglePublishPage,
  updatePageNavigation,
  deletePage,
  getAdminNavItems,
  createNavItem,
  updateNavItem,
  reorderNavItems,
  restoreDefaultNavItems,
  deleteNavItem,
} from '../controllers/page.controller.js';
import { protect, requireRole } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();
const WRITE_ROLES = ['admin', 'superadmin', 'editor'];

const pageFormLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many form submissions. Please wait a few minutes.' },
});

// ── Public Routes (specific paths first) ─────────────────────────────────────
router.get('/public/nav', asyncHandler(getPublicNavPages));
router.get('/public/:slug', asyncHandler(getPublicPageBySlug));
router.post('/public/:slug/submit', pageFormLimiter, asyncHandler(submitDynamicPageForm));

// ── Admin Navigation Management (all links dynamic & editable) ────────────────
router.get('/admin/nav-items', protect, requireRole(...WRITE_ROLES), asyncHandler(getAdminNavItems));
router.post('/admin/nav-items', protect, requireRole(...WRITE_ROLES), asyncHandler(createNavItem));
router.put('/admin/nav-items/reorder', protect, requireRole(...WRITE_ROLES), asyncHandler(reorderNavItems));
router.post('/admin/nav-items/restore-defaults', protect, requireRole(...WRITE_ROLES), asyncHandler(restoreDefaultNavItems));
router.put('/admin/nav-items/:id', protect, requireRole(...WRITE_ROLES), asyncHandler(updateNavItem));
router.delete('/admin/nav-items/:id', protect, requireRole(...WRITE_ROLES), asyncHandler(deleteNavItem));

// ── Admin CMS Routes ─────────────────────────────────────────────────────────
router.get('/admin', protect, requireRole(...WRITE_ROLES), asyncHandler(getAdminPages));
router.get('/admin/:id', protect, requireRole(...WRITE_ROLES), asyncHandler(getAdminPageById));
router.post('/admin', protect, requireRole(...WRITE_ROLES), asyncHandler(createPage));
router.put('/admin/:id', protect, requireRole(...WRITE_ROLES), asyncHandler(updatePage));
router.patch('/admin/:id/publish', protect, requireRole(...WRITE_ROLES), asyncHandler(togglePublishPage));
router.patch('/admin/:id/navigation', protect, requireRole(...WRITE_ROLES), asyncHandler(updatePageNavigation));
router.delete('/admin/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(deletePage));

export default router;
