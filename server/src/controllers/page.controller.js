import crypto from 'crypto';
import DynamicPage, {
  PAGE_SECTION_TYPES,
  BUTTON_LINK_TYPES,
  NAV_PLACEMENTS,
  RESERVED_PAGE_SLUGS,
} from '../models/DynamicPage.js';
import { claimDocMedia, syncDocMediaUsage, releaseDocMedia } from '../utils/mediaFields.js';
import { escapeRegex } from '../utils/sanitize.js';

function slugifyTitle(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function validateSafeUrlOrPath(rawTarget, linkType) {
  const target = String(rawTarget || '').trim();
  if (!target) return '';

  const lowered = target.toLowerCase();
  if (lowered.startsWith('javascript:') || lowered.startsWith('data:') || lowered.startsWith('vbscript:')) {
    const err = new Error('Unsafe URL protocol is not allowed in button links.');
    err.statusCode = 400;
    throw err;
  }

  if (linkType === 'external') {
    if (!/^https?:\/\//i.test(target)) {
      const err = new Error('External URLs must start with http:// or https://.');
      err.statusCode = 400;
      throw err;
    }
    return target;
  }

  if (linkType === 'enquiry') {
    if (target === '/enquiry' || target.startsWith('/enquiry?')) {
      return target;
    }
    return '/enquiry';
  }

  // internal link
  if (!target.startsWith('/')) {
    return `/${target}`;
  }
  return target;
}

function sanitizeButton(rawBtn) {
  if (!rawBtn || typeof rawBtn !== 'object') {
    return { label: '', linkType: 'internal', target: '' };
  }
  const linkType = BUTTON_LINK_TYPES.includes(rawBtn.linkType) ? rawBtn.linkType : 'internal';
  const label = String(rawBtn.label || '').trim().slice(0, 80);
  let target = '';

  if (linkType === 'enquiry') {
    target = validateSafeUrlOrPath(rawBtn.target || '/enquiry', 'enquiry');
  } else {
    target = validateSafeUrlOrPath(rawBtn.target, linkType);
  }

  return { label, linkType, target };
}

function sanitizeSections(rawSections) {
  if (!Array.isArray(rawSections)) {
    const err = new Error('Sections must be an array.');
    err.statusCode = 400;
    throw err;
  }

  return rawSections.map((sec) => {
    if (!sec || typeof sec !== 'object' || !PAGE_SECTION_TYPES.includes(sec.type)) {
      const err = new Error(
        `Invalid section type "${sec?.type || ''}". Allowed types: ${PAGE_SECTION_TYPES.join(', ')}.`
      );
      err.statusCode = 400;
      throw err;
    }

    const cleanImages = Array.isArray(sec.images)
      ? sec.images
          .filter((img) => img && typeof img.url === 'string' && img.url.trim())
          .map((img) => ({
            url: String(img.url).trim(),
            caption: String(img.caption || '').trim().slice(0, 200),
          }))
      : [];

    const cleanCards = Array.isArray(sec.cards)
      ? sec.cards.map((card) => ({
          title: String(card?.title || '').trim().slice(0, 140),
          description: String(card?.description || '').trim().slice(0, 600),
          imageUrl: String(card?.imageUrl || '').trim(),
          button: sanitizeButton(card?.button),
        }))
      : [];

    return {
      id: String(sec.id || '').trim() || `sec_${crypto.randomBytes(4).toString('hex')}`,
      type: sec.type,
      heading: String(sec.heading || '').trim().slice(0, 200),
      subheading: String(sec.subheading || '').trim().slice(0, 300),
      body: String(sec.body || '').trim().slice(0, 6000),
      imageUrl: String(sec.imageUrl || '').trim(),
      imageAlt: String(sec.imageAlt || '').trim().slice(0, 200),
      imagePosition: sec.imagePosition === 'right' ? 'right' : 'left',
      images: sec.type === 'gallery' ? cleanImages : [],
      cards: sec.type === 'cards' ? cleanCards : [],
      button: sanitizeButton(sec.button),
      secondaryButton: sanitizeButton(sec.secondaryButton),
    };
  });
}

function normalizeAndValidateSlug(rawSlug, titleFallback) {
  const slug = slugifyTitle(rawSlug || titleFallback);
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    const err = new Error('Please provide a valid URL slug (letters, numbers, and hyphens only).');
    err.statusCode = 400;
    throw err;
  }
  if (RESERVED_PAGE_SLUGS.has(slug)) {
    const err = new Error(`The URL slug "/${slug}" is reserved for a core page. Please choose another slug.`);
    err.statusCode = 400;
    throw err;
  }
  return slug;
}

// ── Public Routes ────────────────────────────────────────────────────────────

// GET /api/pages/public/nav
export const getPublicNavPages = async (req, res) => {
  const pages = await DynamicPage.find({
    status: 'published',
    isDeleted: false,
    navPlacement: { $in: ['main', 'more'] },
  })
    .sort({ navOrder: 1, title: 1 })
    .select('title slug navPlacement navLabel navDescription navOrder')
    .lean();

  const main = [];
  const more = [];

  for (const p of pages) {
    const item = {
      id: p._id,
      slug: p.slug,
      to: `/${p.slug}`,
      label: p.navLabel || p.title,
      desc: p.navDescription || p.title,
      navOrder: p.navOrder || 0,
    };
    if (p.navPlacement === 'main') main.push(item);
    else if (p.navPlacement === 'more') more.push(item);
  }

  res.json({ success: true, data: { main, more } });
};

// GET /api/pages/public/:slug
export const getPublicPageBySlug = async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const page = await DynamicPage.findOne({
    slug,
    status: 'published',
    isDeleted: false,
  })
    .select('title slug metaDescription sections publishedAt updatedAt')
    .lean();

  if (!page) {
    return res.status(404).json({ success: false, message: 'Page not found.' });
  }

  res.json({ success: true, data: page });
};

// ── Admin CMS Routes ─────────────────────────────────────────────────────────

// GET /api/pages/admin
export const getAdminPages = async (req, res) => {
  const filter = { isDeleted: false };
  if (req.query.status && ['draft', 'published'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.search && req.query.search.trim()) {
    const regex = escapeRegex(req.query.search);
    if (regex) {
      filter.$or = [
        { title: { $regex: regex, $options: 'i' } },
        { slug: { $regex: regex, $options: 'i' } },
      ];
    }
  }

  const pages = await DynamicPage.find(filter)
    .sort({ navOrder: 1, updatedAt: -1 })
    .lean();

  res.json({ success: true, items: pages, data: pages });
};

// GET /api/pages/admin/:id
export const getAdminPageById = async (req, res) => {
  const page = await DynamicPage.findById(req.params.id);
  if (!page || page.isDeleted) {
    return res.status(404).json({ success: false, message: 'Page not found.' });
  }
  res.json({ success: true, data: page });
};

// POST /api/pages/admin
export const createPage = async (req, res) => {
  const title = String(req.body.title || '').trim();
  if (!title) {
    return res.status(400).json({ success: false, message: 'Page title is required.' });
  }

  const slug = normalizeAndValidateSlug(req.body.slug, title);
  const existing = await DynamicPage.findOne({ slug, isDeleted: false });
  if (existing) {
    return res.status(409).json({ success: false, message: 'A page with this URL slug already exists.' });
  }

  // If a soft-deleted page previously held this slug, free it safely
  const recycled = await DynamicPage.findOne({ slug, isDeleted: true });
  if (recycled) {
    recycled.slug = `${slug}-deleted-${Date.now()}`;
    await recycled.save();
  }

  const sections = sanitizeSections(req.body.sections || []);
  const status = req.body.status === 'published' ? 'published' : 'draft';
  const navPlacement = NAV_PLACEMENTS.includes(req.body.navPlacement) ? req.body.navPlacement : 'none';

  const page = await DynamicPage.create({
    title,
    slug,
    metaDescription: String(req.body.metaDescription || '').trim().slice(0, 300),
    status,
    publishedAt: status === 'published' ? new Date() : undefined,
    navPlacement,
    navLabel: String(req.body.navLabel || '').trim().slice(0, 60),
    navDescription: String(req.body.navDescription || '').trim().slice(0, 100),
    navOrder: Number(req.body.navOrder) || 0,
    sections,
    isDeleted: false,
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  await claimDocMedia('DynamicPage', page);

  res.status(201).json({ success: true, data: page });
};

// PUT /api/pages/admin/:id
export const updatePage = async (req, res) => {
  const current = await DynamicPage.findById(req.params.id);
  if (!current || current.isDeleted) {
    return res.status(404).json({ success: false, message: 'Page not found.' });
  }

  const title = req.body.title !== undefined ? String(req.body.title).trim() : current.title;
  if (!title) {
    return res.status(400).json({ success: false, message: 'Page title cannot be empty.' });
  }

  let slug = current.slug;
  if (req.body.slug !== undefined) {
    slug = normalizeAndValidateSlug(req.body.slug, title);
    if (slug !== current.slug) {
      const conflict = await DynamicPage.findOne({
        slug,
        isDeleted: false,
        _id: { $ne: current._id },
      });
      if (conflict) {
        return res.status(409).json({ success: false, message: 'Another page already uses this URL slug.' });
      }
      const recycled = await DynamicPage.findOne({ slug, isDeleted: true });
      if (recycled) {
        recycled.slug = `${slug}-deleted-${Date.now()}`;
        await recycled.save();
      }
    }
  }

  const sections = req.body.sections !== undefined ? sanitizeSections(req.body.sections) : current.sections;
  const nextStatus =
    req.body.status === 'published' || req.body.status === 'draft' ? req.body.status : current.status;
  const navPlacement =
    req.body.navPlacement !== undefined && NAV_PLACEMENTS.includes(req.body.navPlacement)
      ? req.body.navPlacement
      : current.navPlacement;

  const updatePayload = {
    title,
    slug,
    metaDescription:
      req.body.metaDescription !== undefined
        ? String(req.body.metaDescription).trim().slice(0, 300)
        : current.metaDescription,
    sections,
    status: nextStatus,
    publishedAt: nextStatus === 'published' && !current.publishedAt ? new Date() : current.publishedAt,
    navPlacement,
    navLabel:
      req.body.navLabel !== undefined ? String(req.body.navLabel).trim().slice(0, 60) : current.navLabel,
    navDescription:
      req.body.navDescription !== undefined
        ? String(req.body.navDescription).trim().slice(0, 100)
        : current.navDescription,
    navOrder: req.body.navOrder !== undefined ? Number(req.body.navOrder) || 0 : current.navOrder,
    updatedBy: req.user._id,
  };

  const updated = await DynamicPage.findByIdAndUpdate(req.params.id, updatePayload, {
    returnDocument: 'after',
    runValidators: true,
  });

  await syncDocMediaUsage('DynamicPage', current, updated);

  res.json({ success: true, data: updated });
};

// PATCH /api/pages/admin/:id/publish
export const togglePublishPage = async (req, res) => {
  const page = await DynamicPage.findById(req.params.id);
  if (!page || page.isDeleted) {
    return res.status(404).json({ success: false, message: 'Page not found.' });
  }

  const nextStatus =
    req.body.status === 'published' || req.body.status === 'draft'
      ? req.body.status
      : page.status === 'published'
      ? 'draft'
      : 'published';

  page.status = nextStatus;
  if (nextStatus === 'published' && !page.publishedAt) {
    page.publishedAt = new Date();
  }
  page.updatedBy = req.user._id;
  await page.save();

  res.json({ success: true, data: page });
};

// PATCH /api/pages/admin/:id/navigation — Independent Navigation Management control
export const updatePageNavigation = async (req, res) => {
  const page = await DynamicPage.findById(req.params.id);
  if (!page || page.isDeleted) {
    return res.status(404).json({ success: false, message: 'Page not found.' });
  }

  if (req.body.navPlacement !== undefined) {
    if (!NAV_PLACEMENTS.includes(req.body.navPlacement)) {
      return res.status(400).json({ success: false, message: 'Invalid navigation placement.' });
    }
    page.navPlacement = req.body.navPlacement;
  }
  if (req.body.navLabel !== undefined) {
    page.navLabel = String(req.body.navLabel).trim().slice(0, 60);
  }
  if (req.body.navDescription !== undefined) {
    page.navDescription = String(req.body.navDescription).trim().slice(0, 100);
  }
  if (req.body.navOrder !== undefined) {
    page.navOrder = Number(req.body.navOrder) || 0;
  }

  page.updatedBy = req.user._id;
  await page.save();

  res.json({ success: true, data: page });
};

// DELETE /api/pages/admin/:id
export const deletePage = async (req, res) => {
  const page = await DynamicPage.findById(req.params.id);
  if (!page || page.isDeleted) {
    return res.status(404).json({ success: false, message: 'Page not found.' });
  }

  await DynamicPage.findByIdAndUpdate(req.params.id, {
    isDeleted: true,
    navPlacement: 'none',
    updatedBy: req.user._id,
  });
  await releaseDocMedia('DynamicPage', page);

  res.json({ success: true, message: 'Page deleted.' });
};
