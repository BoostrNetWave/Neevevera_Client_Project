import VendorProject from '../models/VendorProject.js';
import VendorPayment from '../models/VendorPayment.js';
import Vendor from '../models/Vendor.js';
import CustomerProject from '../models/CustomerProject.js';
import Tender from '../models/Tender.js';
import { escapeRegex } from '../utils/sanitize.js';
import {
  notifyVendorPaymentRecorded,
  notifyVendorProjectUpdated,
  notifyVendorProjectDocumentAdded,
  notifyVendorProjectMessage,
} from '../utils/emailNotifications.js';

function sanitizeAttachments(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && item.url)
    .slice(0, 10)
    .map((item) => ({
      title: String(item.title || item.originalName || 'Attachment').trim().slice(0, 160),
      url: String(item.url).trim(),
      publicId: String(item.publicId || '').trim(),
      mimeType: String(item.mimeType || '').trim(),
    }));
}

function isPdfDocument(url = '', mimeType = '') {
  const cleanMime = String(mimeType || '').trim().toLowerCase();
  const cleanUrl = String(url || '').trim().toLowerCase();
  if (cleanMime === 'application/pdf') return true;
  if (cleanMime && cleanMime.startsWith('image/')) return false;
  return /\.pdf(\?.*)?$/i.test(cleanUrl) || cleanUrl.includes('/raw/upload/');
}

// ── VENDOR PORTAL WORKSPACE & PAYMENT ENDPOINTS ──────────────────────────────

// GET /api/vendor-projects/vendor
export const listMyVendorProjects = async (req, res) => {
  const projects = await VendorProject.find({ vendorId: req.vendor._id })
    .populate('tenderId', 'tenderRef title deadline')
    .sort({ createdAt: -1 });

  const projectIds = projects.map((p) => p._id);
  const paymentAgg = await VendorPayment.aggregate([
    { $match: { projectId: { $in: projectIds }, status: 'paid' } },
    { $group: { _id: '$projectId', totalPaid: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const paidMap = new Map(paymentAgg.map((row) => [String(row._id), row]));

  res.json({
    success: true,
    data: projects.map((p) => {
      const stats = paidMap.get(String(p._id));
      return {
        ...p.toObject(),
        totalPaid: stats?.totalPaid || 0,
        paymentCount: stats?.count || 0,
      };
    }),
  });
};

// GET /api/vendor-projects/vendor/:id
export const getMyVendorProjectDetail = async (req, res) => {
  const project = await VendorProject.findOne({
    _id: req.params.id,
    vendorId: req.vendor._id,
  })
    .populate('tenderId', 'tenderRef title description requirements location projectArea attachments')
    .populate('applicationId', 'quotationAmount completionTime proposedStartDate workIncluded workExcluded message attachments');

  if (!project) {
    return res.status(404).json({ success: false, message: 'Project workspace not found.' });
  }

  const payments = await VendorPayment.find({
    projectId: project._id,
    vendorId: req.vendor._id,
  }).sort({ paymentDate: -1, createdAt: -1 });

  const totalPaid = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  res.json({
    success: true,
    data: {
      project,
      payments,
      totalPaid,
    },
  });
};

// POST /api/vendor-projects/vendor/:id/messages  -(Super Admin Permission)
export const postVendorProjectMessage = async (req, res) => {
  const project = await VendorProject.findOne({
    _id: req.params.id,
    vendorId: req.vendor._id,
  });
  if (!project) {
    return res.status(404).json({ success: false, message: 'Project workspace not found.' });
  }

  const text = String(req.body.text || '').trim();
  const attachments = sanitizeAttachments(req.body.attachments);
  if (!text && attachments.length === 0) {
    return res.status(400).json({ success: false, message: 'Please enter a message or attach a file.' });
  }

  project.messages.push({
    senderRole: 'vendor',
    senderName: req.vendor.companyName || req.vendor.contactPerson || 'Vendor',
    text,
    attachments,
    createdAt: new Date(),
  });
  await project.save();
  notifyVendorProjectMessage({
    vendor: req.vendor,
    project,
    message: project.messages[project.messages.length - 1],
    senderRole: 'vendor',
  });

  res.status(201).json({ success: true, data: project.messages[project.messages.length - 1], messages: project.messages });
};

// POST /api/vendor-projects/vendor/:id/documents -(Super Admin Permission)
export const addVendorProjectDocument = async (req, res) => {
  const project = await VendorProject.findOne({
    _id: req.params.id,
    vendorId: req.vendor._id,
  });
  if (!project) {
    return res.status(404).json({ success: false, message: 'Project workspace not found.' });
  }

  const url = String(req.body.url || '').trim();
  const title = String(req.body.title || '').trim();
  if (!url || !title) {
    return res.status(400).json({ success: false, message: 'Document title and uploaded file are required.' });
  }

  const category = ['agreement', 'contract', 'quotation', 'drawing', 'other'].includes(req.body.category)
    ? req.body.category
    : 'agreement';

  if (['agreement', 'contract'].includes(category) && !isPdfDocument(url, req.body.mimeType)) {
    return res.status(400).json({
      success: false,
      message: 'Agreements and contracts must be uploaded as PDF files only.',
    });
  }

  project.documents.push({
    title,
    category,
    url,
    publicId: String(req.body.publicId || '').trim(),
    mimeType: String(req.body.mimeType || '').trim(),
    uploadedByRole: 'vendor',
    uploadedByName: req.vendor.companyName || req.vendor.contactPerson || 'Vendor',
    uploadedAt: new Date(),
  });
  await project.save();
  notifyVendorProjectDocumentAdded({
    vendor: req.vendor,
    project,
    document: project.documents[project.documents.length - 1],
    uploadedByRole: 'vendor',
  });

  res.status(201).json({ success: true, data: project.documents[project.documents.length - 1], documents: project.documents });
};

// GET /api/vendor-projects/vendor-payments
export const listMyVendorPayments = async (req, res) => {
  const filter = { vendorId: req.vendor._id };
  if (req.query.projectId) filter.projectId = req.query.projectId;
  if (req.query.status) filter.status = req.query.status;

  const payments = await VendorPayment.find(filter)
    .populate('projectId', 'projectCode title location agreedAmount status')
    .sort({ paymentDate: -1, createdAt: -1 });

  const totalPaid = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  res.json({
    success: true,
    data: payments,
    summary: {
      totalPaid,
      totalTransactions: payments.length,
    },
  });
};

// ── ADMIN PROJECT & PAYMENT MANAGEMENT ENDPOINTS ─────────────────────────────

// GET /api/vendor-projects/admin
export const listAdminVendorProjects = async (req, res) => {
  const { status, vendorId, search } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (vendorId) filter.vendorId = vendorId;
  if (search) {
    const rx = escapeRegex(search);
    if (rx) {
      filter.$or = [
        { title: { $regex: rx, $options: 'i' } },
        { projectCode: { $regex: rx, $options: 'i' } },
        { location: { $regex: rx, $options: 'i' } },
      ];
    }
  }

  const projects = await VendorProject.find(filter)
    .populate('vendorId', 'contactPerson companyName email phone vendorType vendorTypes city isInternalVendor')
    .populate('tenderId', 'tenderRef title')
    .sort({ createdAt: -1 });

  const projectIds = projects.map((p) => p._id);
  const paymentAgg = await VendorPayment.aggregate([
    { $match: { projectId: { $in: projectIds }, status: 'paid' } },
    { $group: { _id: '$projectId', totalPaid: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const paidMap = new Map(paymentAgg.map((row) => [String(row._id), row]));

  res.json({
    success: true,
    data: projects.map((p) => {
      const stats = paidMap.get(String(p._id));
      return {
        ...p.toObject(),
        totalPaid: stats?.totalPaid || 0,
        paymentCount: stats?.count || 0,
      };
    }),
  });
};

// GET /api/vendor-projects/admin/:id
export const getAdminVendorProjectDetail = async (req, res) => {
  const project = await VendorProject.findById(req.params.id)
    .populate('vendorId', 'contactPerson companyName email phone vendorType vendorTypes disciplines city state isInternalVendor')
    .populate('tenderId', 'tenderRef title description requirements location projectArea deadline attachments')
    .populate('applicationId', 'quotationAmount completionTime proposedStartDate workIncluded workExcluded message attachments');

  if (!project) {
    return res.status(404).json({ success: false, message: 'Vendor project not found.' });
  }

  const payments = await VendorPayment.find({ projectId: project._id }).sort({ paymentDate: -1, createdAt: -1 });
  const totalPaid = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  res.json({
    success: true,
    data: {
      project,
      payments,
      totalPaid,
    },
  });
};

// POST /api/vendor-projects/admin/:id/messages
export const postAdminProjectMessage = async (req, res) => {
  const project = await VendorProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: 'Vendor project not found.' });

  const text = String(req.body.text || '').trim();
  const attachments = sanitizeAttachments(req.body.attachments);
  if (!text && attachments.length === 0) {
    return res.status(400).json({ success: false, message: 'Please enter a message or attach a file.' });
  }

  project.messages.push({
    senderRole: 'admin',
    senderName: req.user?.name || req.user?.email || 'Neevevara Admin',
    text,
    attachments,
    createdAt: new Date(),
  });
  await project.save();
  const vendorForMsg = await Vendor.findById(project.vendorId).select('email contactPerson companyName');
  notifyVendorProjectMessage({
    vendor: vendorForMsg,
    project,
    message: project.messages[project.messages.length - 1],
    senderRole: 'admin',
  });

  res.status(201).json({ success: true, data: project.messages[project.messages.length - 1], messages: project.messages });
};

// POST /api/vendor-projects/admin/:id/documents
export const addAdminProjectDocument = async (req, res) => {
  const project = await VendorProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: 'Vendor project not found.' });

  const url = String(req.body.url || '').trim();
  const title = String(req.body.title || '').trim();
  if (!url || !title) {
    return res.status(400).json({ success: false, message: 'Document title and uploaded file are required.' });
  }

  const category = ['agreement', 'contract', 'quotation', 'drawing', 'other'].includes(req.body.category)
    ? req.body.category
    : 'agreement';

  if (['agreement', 'contract'].includes(category) && !isPdfDocument(url, req.body.mimeType)) {
    return res.status(400).json({
      success: false,
      message: 'Agreements and contracts must be uploaded as PDF files only.',
    });
  }

  project.documents.push({
    title,
    category,
    url,
    publicId: String(req.body.publicId || '').trim(),
    mimeType: String(req.body.mimeType || '').trim(),
    uploadedByRole: 'admin',
    uploadedByName: req.user?.name || req.user?.email || 'Neevevara Admin',
    uploadedAt: new Date(),
  });
  await project.save();
  const vendorForDoc = await Vendor.findById(project.vendorId).select('email contactPerson companyName');
  notifyVendorProjectDocumentAdded({
    vendor: vendorForDoc,
    project,
    document: project.documents[project.documents.length - 1],
    uploadedByRole: 'admin',
  });

  res.status(201).json({ success: true, data: project.documents[project.documents.length - 1], documents: project.documents });
};

// POST /api/vendor-projects/admin/:id/updates
export const addAdminProjectUpdate = async (req, res) => {
  const project = await VendorProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: 'Vendor project not found.' });

  const status = req.body.status;
  if (!['awarded', 'work-started', 'in-progress', 'on-hold', 'completed'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid project update status.' });
  }

  const title = String(req.body.title || '').trim() || `Status updated to ${status.replace(/-/g, ' ')}`;
  const note = String(req.body.note || '').trim();
  const updatedByName = req.user?.name || req.user?.email || 'Neevevara Admin';

  project.status = status;
  project.updates.push({
    status,
    title,
    note,
    updatedByName,
    attachments: sanitizeAttachments(req.body.attachments),
    createdAt: new Date(),
  });
  await project.save();
  const vendorForUpd = await Vendor.findById(project.vendorId).select('email contactPerson companyName');
  notifyVendorProjectUpdated({
    vendor: vendorForUpd,
    project,
    update: project.updates[project.updates.length - 1],
  });

  res.status(201).json({ success: true, data: project });
};

// GET /api/vendor-projects/admin/payments
export const listAdminVendorPayments = async (req, res) => {
  const { projectId, vendorId, status } = req.query;
  const filter = {};
  if (projectId) filter.projectId = projectId;
  if (vendorId) filter.vendorId = vendorId;
  if (status) filter.status = status;

  const payments = await VendorPayment.find(filter)
    .populate('projectId', 'projectCode title agreedAmount status')
    .populate('vendorId', 'contactPerson companyName email phone')
    .sort({ paymentDate: -1, createdAt: -1 })
    .limit(300);

  const totalPaid = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  res.json({
    success: true,
    data: payments,
    summary: { totalPaid, totalTransactions: payments.length },
  });
};

// POST /api/vendor-projects/admin/:id/payments -(Super Admin Permission)
export const recordAdminVendorPayment = async (req, res) => {
  const project = await VendorProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: 'Vendor project not found.' });

  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero.' });
  }

  const description = String(req.body.description || '').trim();
  if (!description) {
    return res.status(400).json({ success: false, message: 'Payment description is required.' });
  }

  const parsedDate = req.body.paymentDate ? new Date(req.body.paymentDate) : new Date();
  const paymentDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  const allowedMethods = ['NEFT', 'RTGS', 'IMPS', 'UPI', 'Cheque', 'Bank Transfer', 'Cash', 'Other'];
  const paymentMethod = allowedMethods.includes(req.body.paymentMethod) ? req.body.paymentMethod : 'NEFT';
  const status = ['paid', 'processing', 'pending', 'failed'].includes(req.body.status) ? req.body.status : 'paid';

  const payment = await VendorPayment.create({
    projectId: project._id,
    vendorId: project.vendorId,
    amount,
    paymentDate,
    description,
    paymentMethod,
    transactionRef: String(req.body.transactionRef || '').trim(),
    receiptUrl: String(req.body.receiptUrl || '').trim(),
    receiptPublicId: String(req.body.receiptPublicId || '').trim(),
    receiptMimeType: String(req.body.receiptMimeType || '').trim(),
    status,
    notes: String(req.body.notes || '').trim(),
    recordedBy: req.user?.name || req.user?.email || 'Neevevara Admin',
    recordedById: req.user?._id,
  });

  const vendor = await Vendor.findById(project.vendorId);
  if (vendor) {
    notifyVendorPaymentRecorded({ vendor, project, payment });
  }

  res.status(201).json({
    success: true,
    message: 'Payment recorded successfully.',
    data: payment,
  });
};

// GET /api/vendor-projects/admin/documents — unified Business Documents directory
export const listAdminBusinessDocuments = async (req, res) => {
  const [vendorProjects, customerProjects, tenders] = await Promise.all([
    VendorProject.find({ 'documents.0': { $exists: true } })
      .populate('vendorId', 'contactPerson companyName')
      .select('projectCode title vendorId documents'),
    CustomerProject.find({ 'documents.0': { $exists: true } })
      .populate('customerId', 'fullName')
      .select('orderCode title customerId documents'),
    Tender.find({ 'attachments.0': { $exists: true } })
      .select('tenderRef title attachments'),
  ]);

  const docs = [];

  for (const vp of vendorProjects) {
    for (const d of vp.documents || []) {
      docs.push({
        _id: d._id,
        sourceType: 'vendor-project',
        sourceCode: vp.projectCode,
        sourceTitle: vp.title,
        partyName: vp.vendorId?.companyName || vp.vendorId?.contactPerson || 'Vendor',
        title: d.title,
        category: d.category,
        url: d.url,
        mimeType: d.mimeType,
        uploadedByRole: d.uploadedByRole,
        uploadedByName: d.uploadedByName,
        uploadedAt: d.uploadedAt,
        linkPath: `/admin/vendor-projects/${vp._id}`,
      });
    }
  }

  for (const cp of customerProjects) {
    for (const d of cp.documents || []) {
      docs.push({
        _id: d._id,
        sourceType: 'customer-project',
        sourceCode: cp.orderCode,
        sourceTitle: cp.title,
        partyName: cp.customerId?.fullName || 'Customer',
        title: d.title,
        category: d.category,
        url: d.url,
        mimeType: d.mimeType,
        uploadedByRole: d.uploadedByRole,
        uploadedByName: d.uploadedByName,
        uploadedAt: d.uploadedAt,
        linkPath: `/admin/customer-projects/${cp._id}`,
      });
    }
  }

  for (const t of tenders) {
    for (const d of t.attachments || []) {
      docs.push({
        _id: d._id,
        sourceType: 'tender',
        sourceCode: t.tenderRef,
        sourceTitle: t.title,
        partyName: 'Neevevara Tender',
        title: d.title,
        category: 'tender',
        url: d.url,
        mimeType: d.mimeType,
        uploadedByRole: 'admin',
        uploadedByName: 'Neevevara Admin',
        uploadedAt: d.uploadedAt,
        linkPath: `/admin/tenders/${t._id}`,
      });
    }
  }

  docs.sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));

  res.json({ success: true, data: docs });
};
