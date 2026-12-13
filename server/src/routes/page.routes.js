import express from 'express';
import {
  getPublicNavPages,
  getPublicPageBySlug,
  getAdminPages,
  getAdminPageById,
  createPage,
  updatePage,
  togglePublishPage,
  updatePageNavigation,
  deletePage,
} from '../controllers/page.controller.js';
import { protect, requireRole } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();
const WRITE_ROLES = ['admin', 'superadmin', 'editor'];

// ── Public Routes (specific paths first) ─────────────────────────────────────
router.get('/public/nav', asyncHandler(getPublicNavPages));
router.get('/public/:slug', asyncHandler(getPublicPageBySlug));

// ── Admin CMS Routes ─────────────────────────────────────────────────────────
router.get('/admin', protect, requireRole(...WRITE_ROLES), asyncHandler(getAdminPages));
router.get('/admin/:id', protect, requireRole(...WRITE_ROLES), asyncHandler(getAdminPageById));
router.post('/admin', protect, requireRole(...WRITE_ROLES), asyncHandler(createPage));
router.put('/admin/:id', protect, requireRole(...WRITE_ROLES), asyncHandler(updatePage));
router.patch('/admin/:id/publish', protect, requireRole(...WRITE_ROLES), asyncHandler(togglePublishPage));
router.patch('/admin/:id/navigation', protect, requireRole(...WRITE_ROLES), asyncHandler(updatePageNavigation));
router.delete('/admin/:id', protect, requireRole('admin', 'superadmin'), asyncHandler(deletePage));

export default router;
