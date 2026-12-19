import crypto from 'crypto';
import DynamicPage, {
  PAGE_SECTION_TYPES,
  FORM_FIELD_TYPES,
  BUTTON_LINK_TYPES,
  NAV_PLACEMENTS,
  RESERVED_PAGE_SLUGS,
} from '../models/DynamicPage.js';
import NavItem, { DEFAULT_NAV_ITEMS } from '../models/NavItem.js';
import Enquiry from '../models/Enquiry.js';
import { notifyEnquirySubmitted } from '../utils/emailNotifications.js';
import { claimDocMedia, syncDocMediaUsage, releaseDocMedia } from '../utils/mediaFields.js';
import { escapeRegex } from '../utils/sanitize.js';

async function ensureDefaultNavItemsSeeded() {
  const totalCount = await NavItem.countDocuments();
  if (totalCount === 0) {
    await NavItem.insertMany(DEFAULT_NAV_ITEMS, { ordered: false }).catch(() => {});
  }
}

async function syncDynamicPageNavItem(page) {
  if (!page) return;
  await ensureDefaultNavItemsSeeded();
  const key = `page-${page._id}`;
  const placement =
    page.navPlacement === 'main' ? 'main' : page.navPlacement === 'more' ? 'more' : 'hidden';

  await NavItem.findOneAndUpdate(
    { key },
    {
      key,
      label: page.navLabel || page.title,
      description: page.navDescription || page.title,
      path: `/${page.slug}`,
      icon: 'article',
      placement,
      order: Number(page.navOrder) || 100,
      isVisible: page.status === 'published' && !page.isDeleted && placement !== 'hidden',
      isSystem: false,
      pageRef: page._id,
    },
    { upsert: true, returnDocument: 'after' }
  );
}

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

    const cleanFormFields =
      sec.type === 'form' && Array.isArray(sec.formFields)
        ? sec.formFields
            .filter((f) => f && String(f.label || '').trim())
            .slice(0, 30)
            .map((f) => ({
              id: String(f.id || '').trim() || `fld_${crypto.randomBytes(3).toString('hex')}`,
              label: String(f.label).trim().slice(0, 120),
              type: FORM_FIELD_TYPES.includes(f.type) ? f.type : 'text',
              placeholder: String(f.placeholder || '').trim().slice(0, 160),
              required: Boolean(f.required),
              options: Array.isArray(f.options)
                ? f.options.map((o) => String(o || '').trim()).filter(Boolean).slice(0, 30)
                : String(f.options || '')
                    .split(',')
                    .map((o) => o.trim())
                    .filter(Boolean)
                    .slice(0, 30),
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
      formFields: cleanFormFields,
      submitLabel:
        sec.type === 'form'
          ? String(sec.submitLabel || 'Submit Form').trim().slice(0, 80) || 'Submit Form'
          : 'Submit Form',
      successMessage:
        sec.type === 'form'
          ? String(
              sec.successMessage ||
                'Thank you! Your submission has been received. Our team will get back to you.'
            )
              .trim()
              .slice(0, 300)
          : '',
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
  await ensureDefaultNavItemsSeeded();

  const [navDocs, publishedPages] = await Promise.all([
    NavItem.find({ isVisible: true, placement: { $in: ['main', 'more'] } })
      .sort({ order: 1, label: 1 })
      .lean(),
    DynamicPage.find({ status: 'published', isDeleted: false })
      .select('_id title slug navPlacement navLabel navDescription navOrder')
      .lean(),
  ]);

  const publishedPageIds = new Set(publishedPages.map((p) => String(p._id)));

  const main = [];
  const more = [];

  for (const item of navDocs) {
    // If linked to a DynamicPage, only expose publicly if that page is published
    if (item.pageRef && !publishedPageIds.has(String(item.pageRef))) {
      continue;
    }

    const mapped = {
      id: item._id,
      key: item.key,
      to: item.path,
      label: item.label,
      desc: item.description || item.label,
      icon: item.icon || 'article',
      order: item.order || 0,
      isDynamic: !item.isSystem,
    };

    if (item.placement === 'main') main.push(mapped);
    else if (item.placement === 'more') more.push(mapped);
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

// POST /api/pages/public/:slug/submit — Submit a custom form section from a published Dynamic Page
export const submitDynamicPageForm = async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const page = await DynamicPage.findOne({
    slug,
    status: 'published',
    isDeleted: false,
  }).lean();

  if (!page) {
    return res.status(404).json({ success: false, message: 'Published page not found.' });
  }

  const sectionId = String(req.body.sectionId || '').trim();
  const formSection = (page.sections || []).find(
    (sec) => sec.type === 'form' && (!sectionId || sec.id === sectionId)
  );
  if (!formSection) {
    return res.status(404).json({ success: false, message: 'Form section not found on this page.' });
  }

  const values = req.body.values && typeof req.body.values === 'object' ? req.body.values : {};
  const fields = Array.isArray(formSection.formFields) ? formSection.formFields : [];
  if (fields.length === 0) {
    return res.status(400).json({ success: false, message: 'This form has no configured fields yet.' });
  }

  const summaryLines = [];
  let extractedName = '';
  let extractedEmail = '';
  let extractedPhone = '';
  let extractedOrg = '';

  for (const field of fields) {
    const rawVal = values[field.id] ?? values[field.label] ?? '';
    const strVal = String(rawVal).trim();

    if (field.required && !strVal) {
      return res.status(400).json({
        success: false,
        message: `Please fill in "${field.label}".`,
      });
    }

    if (strVal && field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) {
      return res.status(400).json({
        success: false,
        message: `Please enter a valid email address for "${field.label}".`,
      });
    }

    if (strVal) {
      summaryLines.push(`${field.label}: ${strVal}`);
      const lowerLabel = field.label.toLowerCase();
      if (field.type === 'email' && !extractedEmail) extractedEmail = strVal.toLowerCase();
      else if (field.type === 'phone' && !extractedPhone) extractedPhone = strVal;
      else if (!extractedOrg && /company|organization|firm/i.test(lowerLabel)) extractedOrg = strVal;
      else if (!extractedName && /name/i.test(lowerLabel)) extractedName = strVal;
    }
  }

  if (summaryLines.length === 0) {
    return res.status(400).json({ success: false, message: 'Please complete at least one field before submitting.' });
  }

  const enquiry = await Enquiry.create({
    type: 'general',
    name: (extractedName || 'Website Form Submission').slice(0, 120),
    email: (extractedEmail || 'no-email-provided@neevevara.local').slice(0, 254),
    phone: (extractedPhone || 'Not provided').slice(0, 20),
    organization: extractedOrg.slice(0, 200),
    service: `Page Form: ${formSection.heading || page.title}`.slice(0, 120),
    projectScope: `Page: ${page.title} (/${page.slug})\n${summaryLines.join('\n')}`.slice(0, 2000),
    source: `dynamic-page:${page.slug}`,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  notifyEnquirySubmitted(enquiry);

  res.status(201).json({
    success: true,
    message:
      formSection.successMessage ||
      'Thank you! Your submission has been received. Our team will get back to you.',
    data: { id: enquiry._id },
  });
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
  await syncDynamicPageNavItem(page);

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
  await syncDynamicPageNavItem(updated);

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
  await syncDynamicPageNavItem(page);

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
  await syncDynamicPageNavItem(page);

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
  await NavItem.deleteOne({ pageRef: page._id });
  await releaseDocMedia('DynamicPage', page);

  res.json({ success: true, message: 'Page deleted.' });
};

// ── Admin: Full Website Navigation Management (All Menu Items Editable) ──────

// GET /api/pages/admin/nav-items
export const getAdminNavItems = async (req, res) => {
  await ensureDefaultNavItemsSeeded();
  const items = await NavItem.find()
    .sort({ placement: 1, order: 1, label: 1 })
    .populate('pageRef', 'title slug status')
    .lean();

  res.json({ success: true, data: items });
};

// POST /api/pages/admin/nav-items — add custom link/route item
export const createNavItem = async (req, res) => {
  const label = String(req.body.label || '').trim().slice(0, 60);
  const path = String(req.body.path || '').trim().slice(0, 300);
  if (!label || !path) {
    return res.status(400).json({ success: false, message: 'Label and destination path are required.' });
  }
  const safePath = path.startsWith('/') || /^https?:\/\//i.test(path) ? path : `/${path}`;
  const key = `custom-${slugifyTitle(label)}-${crypto.randomBytes(3).toString('hex')}`;
  const placement = ['main', 'more', 'hidden'].includes(req.body.placement) ? req.body.placement : 'more';

  const item = await NavItem.create({
    key,
    label,
    description: String(req.body.description || '').trim().slice(0, 120),
    path: safePath,
    icon: String(req.body.icon || 'article').trim().slice(0, 60),
    placement,
    order: Number(req.body.order) || 100,
    isVisible: req.body.isVisible !== undefined ? Boolean(req.body.isVisible) : placement !== 'hidden',
    isSystem: false,
    updatedBy: req.user._id,
  });

  res.status(201).json({ success: true, data: item });
};

// PUT /api/pages/admin/nav-items/:id — rename, move, reorder, toggle visibility
export const updateNavItem = async (req, res) => {
  const item = await NavItem.findById(req.params.id);
  if (!item) {
    return res.status(404).json({ success: false, message: 'Navigation item not found.' });
  }

  if (req.body.label !== undefined) {
    const label = String(req.body.label).trim().slice(0, 60);
    if (!label) return res.status(400).json({ success: false, message: 'Label cannot be empty.' });
    item.label = label;
  }
  if (req.body.description !== undefined) {
    item.description = String(req.body.description).trim().slice(0, 120);
  }
  if (req.body.path !== undefined && !item.pageRef) {
    const p = String(req.body.path).trim().slice(0, 300);
    if (p) item.path = p.startsWith('/') || /^https?:\/\//i.test(p) ? p : `/${p}`;
  }
  if (req.body.icon !== undefined) {
    item.icon = String(req.body.icon).trim().slice(0, 60) || 'article';
  }
  if (req.body.placement !== undefined && ['main', 'more', 'hidden'].includes(req.body.placement)) {
    item.placement = req.body.placement;
    if (req.body.isVisible === undefined) {
      item.isVisible = req.body.placement !== 'hidden';
    }
  }
  if (req.body.order !== undefined) {
    item.order = Number(req.body.order) || 0;
  }
  if (req.body.isVisible !== undefined) {
    item.isVisible = Boolean(req.body.isVisible);
  }

  item.updatedBy = req.user._id;
  await item.save();

  // Keep linked DynamicPage nav fields synchronized
  if (item.pageRef) {
    const pageNavPlacement = item.placement === 'main' ? 'main' : item.placement === 'more' ? 'more' : 'none';
    await DynamicPage.findByIdAndUpdate(item.pageRef, {
      navPlacement: pageNavPlacement,
      navLabel: item.label,
      navDescription: item.description,
      navOrder: item.order,
    });
  }

  res.json({ success: true, data: item });
};

// PUT /api/pages/admin/nav-items/reorder — bulk reorder & placement updates
export const reorderNavItems = async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (items.length === 0) {
    return res.status(400).json({ success: false, message: 'Items list is required.' });
  }

  const ops = items
    .filter((entry) => entry && entry.id)
    .map((entry, idx) => {
      const update = {
        order: entry.order !== undefined ? Number(entry.order) : idx + 1,
        updatedBy: req.user._id,
      };
      if (entry.placement && ['main', 'more', 'hidden'].includes(entry.placement)) {
        update.placement = entry.placement;
        update.isVisible = entry.placement !== 'hidden';
      }
      return {
        updateOne: {
          filter: { _id: entry.id },
          update: { $set: update },
        },
      };
    });

  if (ops.length > 0) {
    await NavItem.bulkWrite(ops);
  }

  const updated = await NavItem.find()
    .sort({ placement: 1, order: 1, label: 1 })
    .populate('pageRef', 'title slug status')
    .lean();

  res.json({ success: true, data: updated });
};

// POST /api/pages/admin/nav-items/restore-defaults — insert any missing default links without overwriting edits
export const restoreDefaultNavItems = async (req, res) => {
  const existingKeys = new Set((await NavItem.find().select('key').lean()).map((i) => i.key));
  const missing = DEFAULT_NAV_ITEMS.filter((d) => !existingKeys.has(d.key));
  if (missing.length > 0) {
    await NavItem.insertMany(missing, { ordered: false }).catch(() => {});
  }

  const items = await NavItem.find()
    .sort({ placement: 1, order: 1, label: 1 })
    .populate('pageRef', 'title slug status')
    .lean();

  res.json({
    success: true,
    addedCount: missing.length,
    message: missing.length > 0 ? `Restored ${missing.length} default menu item(s).` : 'All default menu items are already present.',
    data: items,
  });
};

// DELETE /api/pages/admin/nav-items/:id — remove any navigation item completely
export const deleteNavItem = async (req, res) => {
  const item = await NavItem.findById(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: 'Navigation item not found.' });
  await NavItem.findByIdAndDelete(req.params.id);
  if (item.pageRef) {
    await DynamicPage.findByIdAndUpdate(item.pageRef, { navPlacement: 'none' }).catch(() => {});
  }
  res.json({ success: true, message: `"${item.label}" removed from website navigation.` });
};
