import crypto from 'crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import Customer from '../models/Customer.js';
import CustomerProject from '../models/CustomerProject.js';
import CustomerPayment from '../models/CustomerPayment.js';
import MediaAsset from '../models/MediaAsset.js';
import Service from '../models/Service.js';
import { escapeRegex } from '../utils/sanitize.js';
import { uploadToCloudinary } from '../middleware/upload.middleware.js';
import { signCustomerToken, getCustomerCookieOptions } from '../middleware/customerAuth.middleware.js';
import {
  notifyCustomerQuotationSent,
  notifyCustomerPaymentStatus,
  notifyCustomerProjectCreated,
  notifyCustomerQuotationConfirmedToAdmin,
  notifyCustomerProjectStageUpdated,
  notifyCustomerPaymentRequested,
  notifyCustomerPaymentSubmitted,
  notifyCustomerDocumentAdded,
  notifyCustomerProjectMessage,
} from '../utils/emailNotifications.js';

function serializeCustomer(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj.passwordHash;
  return obj;
}

function sanitizeDocs(list) {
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

function isRazorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function getRazorpayClient() {
  if (!isRazorpayConfigured()) {
    throw new Error('Online payment gateway is not configured.');
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

// ── PUBLIC / CUSTOMER AUTH ───────────────────────────────────────────────────

// POST /api/customers/register
export const registerCustomer = async (req, res) => {
  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');

  if (!fullName || !email || !phone) {
    return res.status(400).json({
      success: false,
      message: 'Full name, email address, and phone number are required.',
    });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 6 characters.',
    });
  }

  const existing = await Customer.findOne({ email });
  if (existing) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists. Please sign in instead.',
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const customer = await Customer.create({
    fullName,
    email,
    phone,
    passwordHash,
    companyName: String(req.body.companyName || '').trim(),
    addressLine: String(req.body.addressLine || '').trim(),
    city: String(req.body.city || '').trim(),
    state: String(req.body.state || '').trim(),
    pinCode: String(req.body.pinCode || '').trim(),
  });

  const token = signCustomerToken(customer);
  res.cookie('customerToken', token, getCustomerCookieOptions());

  res.status(201).json({
    success: true,
    message: 'Your customer account has been created.',
    token,
    data: serializeCustomer(customer),
  });
};

// POST /api/customers/login
export const loginCustomer = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  const customer = await Customer.findOne({ email }).select('+passwordHash');
  if (!customer || customer.status === 'suspended') {
    return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  }

  const valid = await customer.comparePassword(password);
  if (!valid) {
    return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  }

  customer.lastLogin = new Date();
  await customer.save();

  const token = signCustomerToken(customer);
  res.cookie('customerToken', token, getCustomerCookieOptions());

  res.json({
    success: true,
    token,
    data: serializeCustomer(customer),
  });
};

// POST /api/customers/logout
export const logoutCustomer = (req, res) => {
  res.clearCookie('customerToken', { path: '/' });
  res.json({ success: true, message: 'Signed out successfully.' });
};

// ── AUTHENTICATED CUSTOMER PORTAL ────────────────────────────────────────────

// GET /api/customers/me
export const getCustomerMe = async (req, res) => {
  const [projectsCount, verifiedPayments] = await Promise.all([
    CustomerProject.countDocuments({ customerId: req.customer._id }),
    CustomerPayment.aggregate([
      { $match: { customerId: req.customer._id, status: 'verified' } },
      { $group: { _id: null, totalPaid: { $sum: '$amount' } } },
    ]),
  ]);

  res.json({
    success: true,
    data: serializeCustomer(req.customer),
    summary: {
      projectsCount,
      totalPaid: verifiedPayments[0]?.totalPaid || 0,
      razorpayEnabled: isRazorpayConfigured(),
    },
  });
};

// PUT /api/customers/me
export const updateCustomerMe = async (req, res) => {
  const customer = await Customer.findById(req.customer._id);
  if (!customer) return res.status(404).json({ success: false, message: 'Customer account not found.' });

  const fields = ['fullName', 'phone', 'companyName', 'addressLine', 'city', 'state', 'pinCode'];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      customer[field] = String(req.body[field]).trim();
    }
  }
  if (!customer.fullName || !customer.phone) {
    return res.status(400).json({ success: false, message: 'Full name and phone number are required.' });
  }

  await customer.save();
  res.json({ success: true, message: 'Profile saved.', data: serializeCustomer(customer) });
};

// POST /api/customers/me/upload
export const uploadCustomerPortalFile = async (req, res) => {
  const context = req.body.context === 'paymentReceipt' ? 'paymentReceipt' : 'customerDocument';
  const mimeType = req.detectedMimeType || req.file.mimetype;

  try {
    const result = await uploadToCloudinary(req.file.buffer, context, req.file.originalname);
    const asset = await MediaAsset.create({
      url: result.secure_url,
      publicId: result.public_id,
      context,
      originalName: req.file.originalname,
      mimeType,
      sizeBytes: result.bytes,
      uploadedBy: null,
      usageCount: 0,
    });

    res.status(201).json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      assetId: asset._id,
      originalName: req.file.originalname,
      mimeType,
      sizeBytes: result.bytes,
    });
  } catch (err) {
    console.error('[CustomerUpload] failed:', err);
    res.status(500).json({ success: false, message: 'File upload failed. Please try again.' });
  }
};

// GET /api/customers/me/payment-config
export const getCustomerPaymentConfig = (req, res) => {
  res.json({
    success: true,
    data: {
      razorpayEnabled: isRazorpayConfigured(),
      razorpayKeyId: isRazorpayConfigured() ? process.env.RAZORPAY_KEY_ID : null,
    },
  });
};

// GET /api/customers/me/projects
export const listMyCustomerProjects = async (req, res) => {
  const projects = await CustomerProject.find({ customerId: req.customer._id }).sort({ createdAt: -1 });
  const projectIds = projects.map((p) => p._id);

  const payAgg = await CustomerPayment.aggregate([
    { $match: { projectId: { $in: projectIds } } },
    {
      $group: {
        _id: '$projectId',
        totalPaid: { $sum: { $cond: [{ $eq: ['$status', 'verified'] }, '$amount', 0] } },
        pendingRequests: { $sum: { $cond: [{ $eq: ['$status', 'requested'] }, 1, 0] } },
        pendingVerifications: { $sum: { $cond: [{ $eq: ['$status', 'pending-verification'] }, 1, 0] } },
      },
    },
  ]);
  const aggMap = new Map(payAgg.map((row) => [String(row._id), row]));

  res.json({
    success: true,
    data: projects.map((p) => {
      const stats = aggMap.get(String(p._id));
      return {
        ...p.toObject(),
        totalPaid: stats?.totalPaid || 0,
        pendingRequests: stats?.pendingRequests || 0,
        pendingVerifications: stats?.pendingVerifications || 0,
      };
    }),
  });
};

// POST /api/customers/me/projects
export const createCustomerProjectRequest = async (req, res) => {
  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();
  const location = String(req.body.location || '').trim();

  if (!title || !description || !location) {
    return res.status(400).json({
      success: false,
      message: 'Project title, requirements description, and location are required.',
    });
  }

  let serviceName = String(req.body.serviceName || '').trim();
  let serviceId = null;
  if (req.body.serviceId && req.body.serviceId !== 'custom' && mongoose.Types.ObjectId.isValid(req.body.serviceId)) {
    const svc = await Service.findById(req.body.serviceId).select('title');
    if (svc) {
      serviceId = svc._id;
      if (!serviceName) serviceName = svc.title;
    }
  } else if (req.body.serviceId === 'custom' && !serviceName) {
    serviceName = 'Custom Villa / Bungalow / Renovation';
  }

  const uploadedDocs = sanitizeDocs(req.body.documents).map((d) => ({
    title: d.title,
    category: 'requirement',
    url: d.url,
    publicId: d.publicId,
    mimeType: d.mimeType,
    uploadedByRole: 'customer',
    uploadedByName: req.customer.fullName,
    uploadedAt: new Date(),
  }));

  const project = await CustomerProject.create({
    customerId: req.customer._id,
    serviceId,
    serviceName: serviceName || 'Construction & Engineering Service',
    title,
    description,
    location,
    city: String(req.body.city || req.customer.city || '').trim(),
    pinCode: String(req.body.pinCode || req.customer.pinCode || '').trim(),
    projectArea: String(req.body.projectArea || '').trim(),
    budgetEstimate: String(req.body.budgetEstimate || '').trim(),
    contactPhone: String(req.body.contactPhone || req.customer.phone || '').trim(),
    status: 'request-received',
    documents: uploadedDocs,
    updates: [
      {
        status: 'request-received',
        title: 'Service Request Received',
        note: 'We have received your project details. Our engineering team will review and get back to you.',
        updatedByName: req.customer.fullName,
        createdAt: new Date(),
      },
    ],
  });

  notifyCustomerProjectCreated({ customer: req.customer, project });

  res.status(201).json({
    success: true,
    message: 'Your service request has been submitted.',
    data: project,
  });
};

// GET /api/customers/me/projects/:id
export const getMyCustomerProjectDetail = async (req, res) => {
  const project = await CustomerProject.findOne({
    _id: req.params.id,
    customerId: req.customer._id,
  });
  if (!project) {
    return res.status(404).json({ success: false, message: 'Project not found.' });
  }

  const payments = await CustomerPayment.find({
    projectId: project._id,
    customerId: req.customer._id,
  }).sort({ createdAt: -1 });

  const totalPaid = payments
    .filter((p) => p.status === 'verified')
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

// POST /api/customers/me/projects/:id/confirm
export const confirmCustomerQuotation = async (req, res) => {
  const project = await CustomerProject.findOne({
    _id: req.params.id,
    customerId: req.customer._id,
  });
  if (!project) {
    return res.status(404).json({ success: false, message: 'Project not found.' });
  }
  if (project.status !== 'quotation-sent') {
    return res.status(400).json({
      success: false,
      message: 'This project does not have an unconfirmed quotation right now.',
    });
  }

  project.status = 'confirmed';
  project.customerConfirmedAt = new Date();
  const confirmNote = String(req.body?.note || '').trim();
  project.updates.push({
    status: 'confirmed',
    title: 'Project Confirmed',
    note: confirmNote || 'Customer confirmed the quotation and project scope.',
    updatedByName: req.customer.fullName,
    createdAt: new Date(),
  });
  await project.save();

  notifyCustomerQuotationConfirmedToAdmin({ customer: req.customer, project, note: confirmNote });

  res.json({
    success: true,
    message: 'Thank you! Your project has been confirmed.',
    data: project,
  });
};

// POST /api/customers/me/projects/:id/messages
export const postCustomerProjectMessage = async (req, res) => {
  const project = await CustomerProject.findOne({
    _id: req.params.id,
    customerId: req.customer._id,
  });
  if (!project) {
    return res.status(404).json({ success: false, message: 'Project not found.' });
  }

  const text = String(req.body.text || '').trim();
  const attachments = sanitizeDocs(req.body.attachments);
  if (!text && attachments.length === 0) {
    return res.status(400).json({ success: false, message: 'Please enter a message or attach a file.' });
  }

  project.messages.push({
    senderRole: 'customer',
    senderName: req.customer.fullName,
    text,
    attachments,
    createdAt: new Date(),
  });
  await project.save();
  notifyCustomerProjectMessage({
    customer: req.customer,
    project,
    message: project.messages[project.messages.length - 1],
    senderRole: 'customer',
  });

  res.status(201).json({ success: true, messages: project.messages });
};

// POST /api/customers/me/projects/:id/documents
export const addCustomerProjectDocument = async (req, res) => {
  const project = await CustomerProject.findOne({
    _id: req.params.id,
    customerId: req.customer._id,
  });
  if (!project) {
    return res.status(404).json({ success: false, message: 'Project not found.' });
  }

  const url = String(req.body.url || '').trim();
  const title = String(req.body.title || '').trim();
  if (!url || !title) {
    return res.status(400).json({ success: false, message: 'Document title and file are required.' });
  }

  const category = ['requirement', 'quotation', 'agreement', 'drawing', 'update', 'other'].includes(req.body.category)
    ? req.body.category
    : 'other';

  if (category === 'agreement' && !isPdfDocument(url, req.body.mimeType)) {
    return res.status(400).json({
      success: false,
      message: 'Agreements must be uploaded as PDF files only.',
    });
  }

  project.documents.push({
    title,
    category,
    url,
    publicId: String(req.body.publicId || '').trim(),
    mimeType: String(req.body.mimeType || '').trim(),
    uploadedByRole: 'customer',
    uploadedByName: req.customer.fullName,
    uploadedAt: new Date(),
  });
  await project.save();
  notifyCustomerDocumentAdded({
    customer: req.customer,
    project,
    document: project.documents[project.documents.length - 1],
    uploadedByRole: 'customer',
  });

  res.status(201).json({ success: true, documents: project.documents });
};

// GET /api/customers/me/payments
export const listMyCustomerPayments = async (req, res) => {
  const filter = { customerId: req.customer._id };
  if (req.query.projectId) filter.projectId = req.query.projectId;

  const payments = await CustomerPayment.find(filter)
    .populate('projectId', 'orderCode title quotedAmount status')
    .sort({ createdAt: -1 });

  const totalVerified = payments
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  res.json({
    success: true,
    data: payments,
    summary: {
      totalVerified,
      totalTransactions: payments.length,
    },
  });
};

// POST /api/customers/me/projects/:id/payments/offline
export const submitOfflineCustomerPayment = async (req, res) => {
  const project = await CustomerProject.findOne({
    _id: req.params.id,
    customerId: req.customer._id,
  });
  if (!project) {
    return res.status(404).json({ success: false, message: 'Project not found.' });
  }

  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Please enter a valid payment amount.' });
  }

  const transactionRef = String(req.body.transactionRef || '').trim();
  const receiptUrl = String(req.body.receiptUrl || '').trim();
  if (!transactionRef && !receiptUrl) {
    return res.status(400).json({
      success: false,
      message: 'Please provide your UTR / Transaction Reference or upload a payment receipt.',
    });
  }

  const parsedDate = req.body.paymentDate ? new Date(req.body.paymentDate) : new Date();
  const paymentDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const allowedMethods = ['UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'Bank Transfer', 'Other'];
  const paymentMethod = allowedMethods.includes(req.body.paymentMethod) ? req.body.paymentMethod : 'UPI';

  // If paying against an Admin payment request row
  if (req.body.paymentRequestId) {
    const existingReq = await CustomerPayment.findOne({
      _id: req.body.paymentRequestId,
      projectId: project._id,
      customerId: req.customer._id,
    });
    if (existingReq && ['requested', 'rejected'].includes(existingReq.status)) {
      existingReq.amount = amount;
      existingReq.paymentDate = paymentDate;
      existingReq.paymentMethod = paymentMethod;
      existingReq.transactionRef = transactionRef;
      existingReq.receiptUrl = receiptUrl;
      existingReq.receiptPublicId = String(req.body.receiptPublicId || '').trim();
      existingReq.receiptMimeType = String(req.body.receiptMimeType || '').trim();
      existingReq.status = 'pending-verification';
      existingReq.type = 'customer-submitted';
      if (req.body.description) existingReq.description = String(req.body.description).trim();
      await existingReq.save();
      notifyCustomerPaymentSubmitted({ customer: req.customer, project, payment: existingReq });

      return res.json({
        success: true,
        message: 'Payment details submitted. Status is now Pending Verification.',
        data: existingReq,
      });
    }
  }

  const payment = await CustomerPayment.create({
    projectId: project._id,
    customerId: req.customer._id,
    type: 'customer-submitted',
    amount,
    description: String(req.body.description || 'Project Payment').trim(),
    paymentDate,
    paymentMethod,
    transactionRef,
    receiptUrl,
    receiptPublicId: String(req.body.receiptPublicId || '').trim(),
    receiptMimeType: String(req.body.receiptMimeType || '').trim(),
    status: 'pending-verification',
  });

  notifyCustomerPaymentSubmitted({ customer: req.customer, project, payment });

  res.status(201).json({
    success: true,
    message: 'Payment details submitted. Status is now Pending Verification.',
    data: payment,
  });
};

// POST /api/customers/me/projects/:id/payments/razorpay-order
export const createCustomerRazorpayOrder = async (req, res) => {
  if (!isRazorpayConfigured()) {
    return res.status(400).json({
      success: false,
      razorpayEnabled: false,
      message: 'Online payment gateway is not enabled right now. Please use UPI / Bank Transfer and upload your payment slip.',
    });
  }

  const project = await CustomerProject.findOne({
    _id: req.params.id,
    customerId: req.customer._id,
  });
  if (!project) return res.status(404).json({ success: false, message: 'Project not found.' });

  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Please enter a valid payment amount.' });
  }

  const rzp = getRazorpayClient();
  const order = await rzp.orders.create({
    amount: Math.round(amount * 100),
    currency: 'INR',
    receipt: `${project.orderCode}-${Date.now()}`.slice(0, 40),
    notes: { projectId: String(project._id), customerId: String(req.customer._id) },
  });

  let paymentDoc;
  if (req.body.paymentRequestId) {
    paymentDoc = await CustomerPayment.findOne({
      _id: req.body.paymentRequestId,
      projectId: project._id,
      customerId: req.customer._id,
    });
  }

  if (paymentDoc && paymentDoc.status === 'requested') {
    paymentDoc.razorpayOrderId = order.id;
    paymentDoc.type = 'razorpay-online';
    paymentDoc.paymentMethod = 'Razorpay';
    await paymentDoc.save();
  } else {
    paymentDoc = await CustomerPayment.create({
      projectId: project._id,
      customerId: req.customer._id,
      type: 'razorpay-online',
      amount,
      description: String(req.body.description || 'Online Project Payment').trim(),
      paymentMethod: 'Razorpay',
      razorpayOrderId: order.id,
      status: 'requested',
    });
  }

  res.json({
    success: true,
    data: {
      paymentId: paymentDoc._id,
      razorpayOrderId: order.id,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID,
      amountPaise: order.amount,
      currency: order.currency,
    },
  });
};

// POST /api/customers/me/projects/:id/payments/razorpay-verify
export const verifyCustomerRazorpayPayment = async (req, res) => {
  if (!isRazorpayConfigured()) {
    return res.status(400).json({ success: false, message: 'Razorpay is not configured.' });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, message: 'Missing payment verification details.' });
  }

  const paymentDoc = await CustomerPayment.findOne({
    projectId: req.params.id,
    customerId: req.customer._id,
    razorpayOrderId: razorpay_order_id,
  });
  if (!paymentDoc) {
    return res.status(404).json({ success: false, message: 'Payment order not found.' });
  }

  const expectedSig = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSig, 'hex');
  const actualBuf = Buffer.from(String(razorpay_signature), 'hex');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return res.status(400).json({ success: false, message: 'Payment signature mismatch.' });
  }

  const rzp = getRazorpayClient();
  const rzpPayment = await rzp.payments.fetch(razorpay_payment_id);
  if (rzpPayment.status !== 'captured' && rzpPayment.status !== 'authorized') {
    return res.status(400).json({ success: false, message: 'Payment was not completed at the bank.' });
  }

  paymentDoc.razorpayPaymentId = razorpay_payment_id;
  paymentDoc.transactionRef = razorpay_payment_id;
  paymentDoc.paymentDate = new Date();
  paymentDoc.status = rzpPayment.status === 'captured' ? 'verified' : 'pending-verification';
  paymentDoc.verifiedBy = rzpPayment.status === 'captured' ? 'Razorpay Verified' : '';
  paymentDoc.verifiedAt = rzpPayment.status === 'captured' ? new Date() : undefined;
  await paymentDoc.save();

  const projForPay = await CustomerProject.findById(req.params.id).select('orderCode title');
  if (projForPay) {
    notifyCustomerPaymentSubmitted({ customer: req.customer, project: projForPay, payment: paymentDoc });
  }

  res.json({
    success: true,
    message: 'Payment recorded successfully.',
    data: paymentDoc,
  });
};

// ── ADMIN CUSTOMER & ORDER MANAGEMENT ────────────────────────────────────────

// GET /api/customers/admin/list
export const listAdminCustomers = async (req, res) => {
  const { search, status } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const rx = escapeRegex(search);
    if (rx) {
      filter.$or = [
        { fullName: { $regex: rx, $options: 'i' } },
        { email: { $regex: rx, $options: 'i' } },
        { phone: { $regex: rx, $options: 'i' } },
        { city: { $regex: rx, $options: 'i' } },
      ];
    }
  }

  const customers = await Customer.find(filter).sort({ createdAt: -1 }).limit(200);
  const customerIds = customers.map((c) => c._id);

  const [projCounts, payTotals] = await Promise.all([
    CustomerProject.aggregate([
      { $match: { customerId: { $in: customerIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]),
    CustomerPayment.aggregate([
      { $match: { customerId: { $in: customerIds }, status: 'verified' } },
      { $group: { _id: '$customerId', totalPaid: { $sum: '$amount' } } },
    ]),
  ]);

  const projMap = new Map(projCounts.map((r) => [String(r._id), r.count]));
  const payMap = new Map(payTotals.map((r) => [String(r._id), r.totalPaid]));

  res.json({
    success: true,
    data: customers.map((c) => ({
      ...serializeCustomer(c),
      projectCount: projMap.get(String(c._id)) || 0,
      totalPaid: payMap.get(String(c._id)) || 0,
    })),
  });
};

// GET /api/customers/admin/customers/:id
export const getAdminCustomerDetail = async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) return res.status(404).json({ success: false, message: 'Customer not found.' });

  const [projects, payments] = await Promise.all([
    CustomerProject.find({ customerId: customer._id }).sort({ createdAt: -1 }),
    CustomerPayment.find({ customerId: customer._id }).sort({ createdAt: -1 }),
  ]);

  res.json({
    success: true,
    data: {
      customer: serializeCustomer(customer),
      projects,
      payments,
    },
  });
};

// PATCH /api/customers/admin/customers/:id/status
export const updateAdminCustomerStatus = async (req, res) => {
  const status = req.body.status;
  if (!['active', 'suspended'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status.' });
  }
  const customer = await Customer.findByIdAndUpdate(
    req.params.id,
    { status },
    { returnDocument: 'after' }
  );
  if (!customer) return res.status(404).json({ success: false, message: 'Customer not found.' });
  res.json({ success: true, data: serializeCustomer(customer) });
};

// GET /api/customers/admin/projects
export const listAdminCustomerProjects = async (req, res) => {
  const { status, search, customerId } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (customerId) filter.customerId = customerId;
  if (search) {
    const rx = escapeRegex(search);
    if (rx) {
      filter.$or = [
        { title: { $regex: rx, $options: 'i' } },
        { orderCode: { $regex: rx, $options: 'i' } },
        { location: { $regex: rx, $options: 'i' } },
        { serviceName: { $regex: rx, $options: 'i' } },
      ];
    }
  }

  const projects = await CustomerProject.find(filter)
    .populate('customerId', 'fullName email phone city companyName')
    .sort({ createdAt: -1 })
    .limit(200);

  const projectIds = projects.map((p) => p._id);
  const payAgg = await CustomerPayment.aggregate([
    { $match: { projectId: { $in: projectIds }, status: 'verified' } },
    { $group: { _id: '$projectId', totalPaid: { $sum: '$amount' } } },
  ]);
  const payMap = new Map(payAgg.map((r) => [String(r._id), r.totalPaid]));

  res.json({
    success: true,
    data: projects.map((p) => ({
      ...p.toObject(),
      totalPaid: payMap.get(String(p._id)) || 0,
    })),
  });
};

// GET /api/customers/admin/projects/:id
export const getAdminCustomerProjectDetail = async (req, res) => {
  const project = await CustomerProject.findById(req.params.id).populate(
    'customerId',
    'fullName email phone companyName addressLine city state pinCode'
  );
  if (!project) return res.status(404).json({ success: false, message: 'Customer project not found.' });

  const payments = await CustomerPayment.find({ projectId: project._id }).sort({ createdAt: -1 });
  const totalPaid = payments
    .filter((p) => p.status === 'verified')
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

// PATCH /api/customers/admin/projects/:id
export const updateAdminCustomerProject = async (req, res) => {
  const project = await CustomerProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: 'Customer project not found.' });

  const adminName = req.user?.name || req.user?.email || 'Neevevara Admin';
  let sendQuoteEmail = false;

  if (req.body.action === 'send-quotation') {
    const amount = Number(req.body.quotedAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid quoted amount.' });
    }
    project.quotedAmount = amount;
    project.estimatedDuration = String(req.body.estimatedDuration || '').trim();
    project.quotationNote = String(req.body.quotationNote || '').trim();
    if (req.body.quotationUrl) project.quotationUrl = String(req.body.quotationUrl).trim();
    project.quotationSentAt = new Date();
    project.status = 'quotation-sent';
    project.updates.push({
      status: 'quotation-sent',
      title: 'Quotation Shared',
      note: `Quoted amount: ₹${amount.toLocaleString('en-IN')}${project.estimatedDuration ? ` • Est. Time: ${project.estimatedDuration}` : ''}. ${project.quotationNote}`,
      updatedByName: adminName,
      createdAt: new Date(),
    });
    sendQuoteEmail = true;
  } else if (req.body.status) {
    const allowed = [
      'request-received',
      'under-review',
      'quotation-sent',
      'confirmed',
      'work-started',
      'in-progress',
      'on-hold',
      'completed',
      'cancelled',
    ];
    if (!allowed.includes(req.body.status)) {
      return res.status(400).json({ success: false, message: 'Invalid project status.' });
    }
    project.status = req.body.status;
    project.updates.push({
      status: req.body.status,
      title: String(req.body.updateTitle || '').trim() || `Status updated to ${req.body.status.replace(/-/g, ' ')}`,
      note: String(req.body.updateNote || '').trim(),
      updatedByName: adminName,
      createdAt: new Date(),
    });
  }

  await project.save();

  if (sendQuoteEmail) {
    const customer = await Customer.findById(project.customerId);
    if (customer) notifyCustomerQuotationSent({ customer, project });
  } else if (req.body.status) {
    const customer = await Customer.findById(project.customerId);
    if (customer) {
      notifyCustomerProjectStageUpdated({
        customer,
        project,
        update: project.updates[project.updates.length - 1],
      });
    }
  }

  res.json({ success: true, data: project });
};

// POST /api/customers/admin/projects/:id/messages
export const postAdminCustomerMessage = async (req, res) => {
  const project = await CustomerProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: 'Customer project not found.' });

  const text = String(req.body.text || '').trim();
  const attachments = sanitizeDocs(req.body.attachments);
  if (!text && attachments.length === 0) {
    return res.status(400).json({ success: false, message: 'Please enter a message or attach a file.' });
  }

  project.messages.push({
    senderRole: 'admin',
    senderName: req.user?.name || req.user?.email || 'Neevevara Team',
    text,
    attachments,
    createdAt: new Date(),
  });
  await project.save();
  const custForMsg = await Customer.findById(project.customerId).select('fullName email');
  if (custForMsg) {
    notifyCustomerProjectMessage({
      customer: custForMsg,
      project,
      message: project.messages[project.messages.length - 1],
      senderRole: 'admin',
    });
  }

  res.status(201).json({ success: true, messages: project.messages });
};

// POST /api/customers/admin/projects/:id/documents
export const addAdminCustomerDocument = async (req, res) => {
  const project = await CustomerProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: 'Customer project not found.' });

  const url = String(req.body.url || '').trim();
  const title = String(req.body.title || '').trim();
  if (!url || !title) {
    return res.status(400).json({ success: false, message: 'Document title and file are required.' });
  }

  const category = ['requirement', 'quotation', 'agreement', 'drawing', 'update', 'other'].includes(req.body.category)
    ? req.body.category
    : 'agreement';

  if (category === 'agreement' && !isPdfDocument(url, req.body.mimeType)) {
    return res.status(400).json({
      success: false,
      message: 'Agreements must be uploaded as PDF files only.',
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
  const custForDoc = await Customer.findById(project.customerId).select('fullName email');
  if (custForDoc) {
    notifyCustomerDocumentAdded({
      customer: custForDoc,
      project,
      document: project.documents[project.documents.length - 1],
      uploadedByRole: 'admin',
    });
  }

  res.status(201).json({ success: true, documents: project.documents });
};

// POST /api/customers/admin/projects/:id/payment-requests
export const createAdminCustomerPaymentRequest = async (req, res) => {
  const project = await CustomerProject.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: 'Customer project not found.' });

  const amount = Number(req.body.amount);
  const description = String(req.body.description || '').trim();
  if (!Number.isFinite(amount) || amount <= 0 || !description) {
    return res.status(400).json({ success: false, message: 'Amount and description are required.' });
  }

  let dueDate;
  if (req.body.dueDate) {
    const parsed = new Date(req.body.dueDate);
    if (!Number.isNaN(parsed.getTime())) dueDate = parsed;
  }

  const paymentRequest = await CustomerPayment.create({
    projectId: project._id,
    customerId: project.customerId,
    type: 'payment-request',
    amount,
    description,
    dueDate,
    status: 'requested',
    requestedBy: req.user?.name || req.user?.email || 'Neevevara Accounts',
  });

  const custForReq = await Customer.findById(project.customerId).select('fullName email');
  if (custForReq) {
    notifyCustomerPaymentRequested({ customer: custForReq, project, paymentRequest });
  }

  res.status(201).json({
    success: true,
    message: 'Payment request sent to customer.',
    data: paymentRequest,
  });
};

// GET /api/customers/admin/payments
export const listAdminCustomerPayments = async (req, res) => {
  const { status, projectId, customerId } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (projectId) filter.projectId = projectId;
  if (customerId) filter.customerId = customerId;

  const payments = await CustomerPayment.find(filter)
    .populate('customerId', 'fullName email phone')
    .populate('projectId', 'orderCode title quotedAmount status')
    .sort({ createdAt: -1 })
    .limit(300);

  const totalVerified = payments
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  res.json({
    success: true,
    data: payments,
    summary: { totalVerified, totalTransactions: payments.length },
  });
};

// PATCH /api/customers/admin/payments/:paymentId/verify
export const verifyAdminCustomerPayment = async (req, res) => {
  const status = req.body.status;
  if (!['verified', 'rejected', 'pending-verification'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid verification status.' });
  }

  const payment = await CustomerPayment.findById(req.params.paymentId);
  if (!payment) return res.status(404).json({ success: false, message: 'Payment record not found.' });

  payment.status = status;
  if (req.body.adminNote !== undefined) payment.adminNote = String(req.body.adminNote).trim();
  payment.verifiedBy = req.user?.name || req.user?.email || 'Neevevara Accounts';
  payment.verifiedAt = new Date();
  await payment.save();

  const [customer, project] = await Promise.all([
    Customer.findById(payment.customerId),
    CustomerProject.findById(payment.projectId),
  ]);
  if (customer && project) {
    notifyCustomerPaymentStatus({ customer, project, payment });
  }

  res.json({ success: true, message: `Payment marked as ${status}.`, data: payment });
};
