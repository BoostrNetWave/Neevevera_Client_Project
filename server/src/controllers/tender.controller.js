import Tender from '../models/Tender.js';
import TenderApplication from '../models/TenderApplication.js';
import Vendor from '../models/Vendor.js';
import VendorDiscipline from '../models/VendorDiscipline.js';
import VendorProject from '../models/VendorProject.js';
import { escapeRegex } from '../utils/sanitize.js';
import {
  notifyVendorTenderSelected,
  notifyTenderPublishedToVendors,
  notifyTenderApplicationSubmitted,
  notifyTenderApplicationStatus,
} from '../utils/emailNotifications.js';

function sanitizeAttachments(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && item.url)
    .slice(0, 10)
    .map((item) => ({
      title: String(item.title || item.originalName || 'Document').trim().slice(0, 160),
      url: String(item.url).trim(),
      publicId: String(item.publicId || '').trim(),
      mimeType: String(item.mimeType || '').trim(),
      sizeBytes: Number(item.sizeBytes) || 0,
    }));
}

export function isVendorEligibleForTender(vendor, tender) {
  if (!vendor || vendor.status !== 'approved') return false;

  if (tender.audienceMode === 'selected_vendors') {
    const selectedIds = (tender.selectedVendorIds || []).map((id) => String(id._id || id));
    return selectedIds.includes(String(vendor._id));
  }

  if (tender.audienceMode === 'by_discipline') {
    const approvedDiscIds = new Set(
      (vendor.disciplines || [])
        .filter((d) => d.status === 'approved')
        .map((d) => String(d.disciplineId))
    );
    if (approvedDiscIds.size === 0) return false;
    const reqIds = (tender.requiredDisciplines || []).map((id) => String(id._id || id));
    if (reqIds.length === 0) return true;
    return reqIds.some((id) => approvedDiscIds.has(id));
  }

  // all_approved
  return true;
}

// ── ADMIN ENDPOINTS ──────────────────────────────────────────────────────────

// GET /api/tenders/admin
export const listAdminTenders = async (req, res) => {
  const { status, search } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const rx = escapeRegex(search);
    if (rx) {
      filter.$or = [
        { title: { $regex: rx, $options: 'i' } },
        { tenderRef: { $regex: rx, $options: 'i' } },
        { location: { $regex: rx, $options: 'i' } },
      ];
    }
  }

  const tenders = await Tender.find(filter)
    .populate('requiredDisciplines', 'name slug')
    .populate('awardedVendorId', 'contactPerson companyName email vendorTypes vendorType isInternalVendor')
    .sort({ createdAt: -1 });

  const tenderIds = tenders.map((t) => t._id);
  const appCounts = await TenderApplication.aggregate([
    { $match: { tenderId: { $in: tenderIds } } },
    { $group: { _id: '$tenderId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(appCounts.map((c) => [String(c._id), c.count]));

  res.json({
    success: true,
    data: tenders.map((t) => ({
      ...t.toObject(),
      applicationCount: countMap.get(String(t._id)) || 0,
    })),
  });
};

// GET /api/tenders/admin/applications — cross-tender applications comparison index
export const listAllAdminApplications = async (req, res) => {
  const { status, tenderId } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (tenderId) filter.tenderId = tenderId;

  const apps = await TenderApplication.find(filter)
    .populate('tenderId', 'tenderRef title location projectArea status deadline')
    .populate('vendorId', 'contactPerson companyName email phone vendorType vendorTypes disciplines city state status isInternalVendor')
    .sort({ createdAt: -1 })
    .limit(200);

  res.json({ success: true, data: apps });
};

// POST /api/tenders/admin
export const createAdminTender = async (req, res) => {
  const {
    title,
    description,
    requirements,
    location,
    projectArea,
    estimatedBudgetRange,
    requiredDisciplines,
    audienceMode,
    selectedVendorIds,
    deadline,
    attachments,
  } = req.body;

  if (!String(title || '').trim() || !String(description || '').trim() || !String(location || '').trim()) {
    return res.status(400).json({
      success: false,
      message: 'Tender title, description, and location are required.',
    });
  }

  const parsedDeadline = new Date(deadline);
  if (!deadline || Number.isNaN(parsedDeadline.getTime())) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid application deadline.',
    });
  }

  const mode = ['all_approved', 'by_discipline', 'selected_vendors'].includes(audienceMode)
    ? audienceMode
    : 'by_discipline';

  const discIds = Array.isArray(requiredDisciplines)
    ? [...new Set(requiredDisciplines.map(String).filter(Boolean))]
    : [];

  let disciplineDocs = [];
  if (discIds.length > 0) {
    disciplineDocs = await VendorDiscipline.find({ _id: { $in: discIds } }).select('name');
  }

  if (mode === 'by_discipline' && disciplineDocs.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Please select at least one required service discipline for this audience mode.',
    });
  }

  const vendorIdList = Array.isArray(selectedVendorIds)
    ? [...new Set(selectedVendorIds.map(String).filter(Boolean))]
    : [];

  if (mode === 'selected_vendors' && vendorIdList.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Please select at least one approved vendor when using "Selected Vendors" audience mode.',
    });
  }

  const tender = await Tender.create({
    title: String(title).trim(),
    description: String(description).trim(),
    requirements: String(requirements || '').trim(),
    location: String(location).trim(),
    projectArea: String(projectArea || '').trim(),
    estimatedBudgetRange: String(estimatedBudgetRange || '').trim(),
    requiredDisciplines: disciplineDocs.map((d) => d._id),
    requiredDisciplineNames: disciplineDocs.map((d) => d.name),
    audienceMode: mode,
    selectedVendorIds: mode === 'selected_vendors' ? vendorIdList : [],
    deadline: parsedDeadline,
    attachments: sanitizeAttachments(attachments),
    createdBy: req.user?._id,
    createdByName: req.user?.name || req.user?.email || 'Admin',
  });

  // Notify eligible approved vendors via Nodemailer
  const approvedVendors = await Vendor.find({ status: 'approved' }).select(
    '_id email contactPerson companyName status disciplines'
  );
  const eligibleVendors = approvedVendors.filter((v) => isVendorEligibleForTender(v, tender));
  if (eligibleVendors.length > 0) {
    notifyTenderPublishedToVendors({ tender, vendors: eligibleVendors });
  }

  res.status(201).json({ success: true, data: tender });
};

// GET /api/tenders/admin/:id
export const getAdminTenderDetail = async (req, res) => {
  const tender = await Tender.findById(req.params.id)
    .populate('requiredDisciplines', 'name slug')
    .populate('selectedVendorIds', 'contactPerson companyName email phone vendorType vendorTypes city state status isInternalVendor')
    .populate('awardedVendorId', 'contactPerson companyName email phone vendorType vendorTypes isInternalVendor')
    .populate('projectId', 'projectCode status agreedAmount');

  if (!tender) {
    return res.status(404).json({ success: false, message: 'Tender not found.' });
  }

  const applications = await TenderApplication.find({ tenderId: tender._id })
    .populate('vendorId', 'contactPerson companyName email phone vendorType vendorTypes disciplines city state status isInternalVendor')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    data: {
      tender,
      applications,
    },
  });
};

// PUT /api/tenders/admin/:id
export const updateAdminTender = async (req, res) => {
  const tender = await Tender.findById(req.params.id);
  if (!tender) return res.status(404).json({ success: false, message: 'Tender not found.' });

  const allowedStrings = ['title', 'description', 'requirements', 'location', 'projectArea', 'estimatedBudgetRange'];
  for (const field of allowedStrings) {
    if (req.body[field] !== undefined) {
      tender[field] = String(req.body[field]).trim();
    }
  }
  if (req.body.deadline) {
    const d = new Date(req.body.deadline);
    if (!Number.isNaN(d.getTime())) tender.deadline = d;
  }
  if (req.body.status && ['open', 'shortlisting', 'closed', 'cancelled'].includes(req.body.status)) {
    if (tender.status === 'awarded') {
      return res.status(400).json({ success: false, message: 'Awarded tenders cannot be reopened or cancelled directly.' });
    }
    tender.status = req.body.status;
  }
  if (Array.isArray(req.body.attachments)) {
    tender.attachments = sanitizeAttachments(req.body.attachments);
  }
  if (req.body.audienceMode && ['all_approved', 'by_discipline', 'selected_vendors'].includes(req.body.audienceMode)) {
    tender.audienceMode = req.body.audienceMode;
  }
  if (Array.isArray(req.body.requiredDisciplines)) {
    const discDocs = await VendorDiscipline.find({ _id: { $in: req.body.requiredDisciplines } }).select('name');
    tender.requiredDisciplines = discDocs.map((d) => d._id);
    tender.requiredDisciplineNames = discDocs.map((d) => d.name);
  }
  if (Array.isArray(req.body.selectedVendorIds)) {
    tender.selectedVendorIds = tender.audienceMode === 'selected_vendors' ? req.body.selectedVendorIds : [];
  }

  tender.updatedBy = req.user?._id;
  await tender.save();

  res.json({ success: true, data: tender });
};

// PATCH /api/tenders/admin/:tenderId/applications/:appId/status
export const updateApplicationReviewStatus = async (req, res) => {
  const { status, adminNote } = req.body;
  if (!['submitted', 'under-review', 'shortlisted', 'not-selected'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid application status.' });
  }

  const app = await TenderApplication.findOne({
    _id: req.params.appId,
    tenderId: req.params.tenderId,
  });
  if (!app) {
    return res.status(404).json({ success: false, message: 'Quotation application not found.' });
  }

  if (app.status === 'selected') {
    return res.status(400).json({ success: false, message: 'This vendor has already been selected for the tender.' });
  }

  app.status = status;
  if (adminNote !== undefined) app.adminNote = String(adminNote).trim();
  app.reviewedAt = new Date();
  app.reviewedBy = req.user?.name || req.user?.email || 'Admin';
  await app.save();

  if (status === 'shortlisted') {
    await Tender.updateOne({ _id: app.tenderId, status: 'open' }, { $set: { status: 'shortlisting' } });
  }

  const [tenderDoc, vendorDoc] = await Promise.all([
    Tender.findById(app.tenderId).select('tenderRef title'),
    Vendor.findById(app.vendorId).select('email contactPerson companyName'),
  ]);
  if (tenderDoc && vendorDoc) {
    notifyTenderApplicationStatus({ tender: tenderDoc, vendor: vendorDoc, application: app });
  }

  res.json({ success: true, data: app });
};

// POST /api/tenders/admin/:tenderId/applications/:appId/select
export const selectVendorForTender = async (req, res) => {
  const tender = await Tender.findById(req.params.tenderId);
  if (!tender) return res.status(404).json({ success: false, message: 'Tender not found.' });

  if (tender.status === 'awarded' || tender.projectId) {
    return res.status(400).json({ success: false, message: 'A vendor has already been selected for this tender.' });
  }
  if (tender.status === 'cancelled') {
    return res.status(400).json({ success: false, message: 'Cannot award a cancelled tender.' });
  }

  const selectedApp = await TenderApplication.findOne({
    _id: req.params.appId,
    tenderId: tender._id,
  });
  if (!selectedApp) {
    return res.status(404).json({ success: false, message: 'Quotation application not found.' });
  }

  const vendor = await Vendor.findById(selectedApp.vendorId);
  if (!vendor) {
    return res.status(404).json({ success: false, message: 'Vendor record not found.' });
  }

  const reviewerName = req.user?.name || req.user?.email || 'Neevevara Admin';

  // Mark chosen application as selected
  selectedApp.status = 'selected';
  selectedApp.reviewedAt = new Date();
  selectedApp.reviewedBy = reviewerName;
  if (req.body?.adminNote) selectedApp.adminNote = String(req.body.adminNote).trim();
  await selectedApp.save();

  // Mark all competing applications as not-selected
  await TenderApplication.updateMany(
    { tenderId: tender._id, _id: { $ne: selectedApp._id } },
    {
      $set: {
        status: 'not-selected',
        reviewedAt: new Date(),
        reviewedBy: reviewerName,
      },
    }
  );

  // Create dedicated private Vendor–Admin Project Workspace
  const initialDocs = (selectedApp.attachments || []).map((a) => ({
    title: a.title || 'Selected Quotation Document',
    category: 'quotation',
    url: a.url,
    publicId: a.publicId || '',
    mimeType: a.mimeType || '',
    uploadedByRole: 'vendor',
    uploadedByName: vendor.companyName || vendor.contactPerson,
  }));

  const project = await VendorProject.create({
    tenderId: tender._id,
    applicationId: selectedApp._id,
    vendorId: vendor._id,
    title: tender.title,
    description: tender.description,
    location: tender.location,
    projectArea: tender.projectArea,
    agreedAmount: selectedApp.quotationAmount,
    completionTime: selectedApp.completionTime,
    startDate: selectedApp.proposedStartDate || null,
    status: 'awarded',
    documents: initialDocs,
    updates: [
      {
        status: 'awarded',
        title: 'Vendor Selected & Project Workspace Created',
        note: `Quotation of ₹${Number(selectedApp.quotationAmount).toLocaleString('en-IN')} (${selectedApp.completionTime}) accepted by ${reviewerName}.`,
        updatedByName: reviewerName,
      },
    ],
  });

  tender.status = 'awarded';
  tender.awardedVendorId = vendor._id;
  tender.awardedApplicationId = selectedApp._id;
  tender.projectId = project._id;
  tender.updatedBy = req.user?._id;
  await tender.save();

  notifyVendorTenderSelected({ vendor, tender, project });

  res.json({
    success: true,
    message: `${vendor.contactPerson || vendor.companyName} has been selected and a private project workspace (${project.projectCode}) has been created.`,
    data: {
      tender,
      application: selectedApp,
      project,
    },
  });
};

// ── VENDOR PORTAL ENDPOINTS (strictly scoped to req.vendor) ──────────────────

// GET /api/tenders/vendor/available
export const listVendorAvailableTenders = async (req, res) => {
  const vendor = req.vendor;
  if (!vendor || vendor.status !== 'approved') {
    return res.json({
      success: true,
      vendorApproved: false,
      message: 'Your vendor account must be approved before receiving tenders.',
      data: [],
    });
  }

  const tenders = await Tender.find({ status: { $in: ['open', 'shortlisting', 'awarded'] } })
    .populate('requiredDisciplines', 'name slug')
    .sort({ createdAt: -1 });

  const myApps = await TenderApplication.find({ vendorId: vendor._id });
  const appByTenderId = new Map(myApps.map((a) => [String(a.tenderId), a]));

  const visibleTenders = tenders
    .filter((t) => {
      const eligible = isVendorEligibleForTender(vendor, t);
      const alreadyApplied = appByTenderId.has(String(t._id));
      // Show open/shortlisting eligible tenders, or tenders the vendor applied to
      if (t.status === 'awarded') return alreadyApplied;
      return eligible || alreadyApplied;
    })
    .map((t) => {
      const obj = t.toObject();
      delete obj.selectedVendorIds; // never expose other selected vendors to this vendor
      const myApp = appByTenderId.get(String(t._id)) || null;
      return {
        ...obj,
        eligible: isVendorEligibleForTender(vendor, t),
        myApplication: myApp,
      };
    });

  res.json({
    success: true,
    vendorApproved: true,
    data: visibleTenders,
  });
};

// GET /api/tenders/vendor/available/:id
export const getVendorTenderDetail = async (req, res) => {
  const vendor = req.vendor;
  const tender = await Tender.findById(req.params.id).populate('requiredDisciplines', 'name slug');
  if (!tender) return res.status(404).json({ success: false, message: 'Tender not found.' });

  const myApplication = await TenderApplication.findOne({
    tenderId: tender._id,
    vendorId: vendor._id,
  });

  const eligible = isVendorEligibleForTender(vendor, tender);
  if (!eligible && !myApplication) {
    return res.status(403).json({
      success: false,
      message: 'This tender is not available for your vendor account.',
    });
  }

  const obj = tender.toObject();
  delete obj.selectedVendorIds;

  res.json({
    success: true,
    data: {
      tender: obj,
      eligible,
      myApplication,
    },
  });
};

// POST /api/tenders/vendor/available/:id/apply
export const applyToTender = async (req, res) => {
  const vendor = req.vendor;
  const tender = await Tender.findById(req.params.id);
  if (!tender) return res.status(404).json({ success: false, message: 'Tender not found.' });

  if (!isVendorEligibleForTender(vendor, tender)) {
    return res.status(403).json({
      success: false,
      message: 'Your account or approved services are not eligible for this tender.',
    });
  }

  if (!['open', 'shortlisting'].includes(tender.status)) {
    return res.status(400).json({ success: false, message: 'This tender is no longer accepting quotations.' });
  }

  if (new Date() > new Date(tender.deadline)) {
    return res.status(400).json({ success: false, message: 'The application deadline for this tender has passed.' });
  }

  const existing = await TenderApplication.findOne({ tenderId: tender._id, vendorId: vendor._id });
  if (existing) {
    return res.status(409).json({
      success: false,
      message: 'You have already submitted a quotation for this tender.',
    });
  }

  const amount = Number(req.body.quotationAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Please enter a valid quotation amount.' });
  }

  const completionTime = String(req.body.completionTime || '').trim();
  if (!completionTime) {
    return res.status(400).json({ success: false, message: 'Please specify the estimated completion time.' });
  }

  let proposedStartDate;
  if (req.body.proposedStartDate) {
    const parsed = new Date(req.body.proposedStartDate);
    if (!Number.isNaN(parsed.getTime())) proposedStartDate = parsed;
  }

  const application = await TenderApplication.create({
    tenderId: tender._id,
    vendorId: vendor._id,
    quotationAmount: amount,
    completionTime,
    proposedStartDate,
    workIncluded: String(req.body.workIncluded || '').trim(),
    workExcluded: String(req.body.workExcluded || '').trim(),
    message: String(req.body.message || '').trim(),
    attachments: sanitizeAttachments(req.body.attachments),
    status: 'submitted',
  });

  notifyTenderApplicationSubmitted({ tender, vendor, application });

  res.status(201).json({
    success: true,
    message: 'Your quotation has been submitted successfully.',
    data: application,
  });
};

// GET /api/tenders/vendor/my-applications
export const listMyTenderApplications = async (req, res) => {
  const apps = await TenderApplication.find({ vendorId: req.vendor._id })
    .populate('tenderId', 'tenderRef title location projectArea deadline status projectId')
    .sort({ createdAt: -1 });

  res.json({ success: true, data: apps });
};
