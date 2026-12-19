import bcrypt from 'bcrypt';
import Vendor, { VENDOR_TYPES } from '../models/Vendor.js';
import VendorDiscipline, { DEFAULT_VENDOR_DISCIPLINES } from '../models/VendorDiscipline.js';
import VendorPortalSetting, { ALL_VENDOR_EDITABLE_FIELDS } from '../models/VendorPortalSetting.js';
import { paginate } from '../utils/paginate.js';
import { escapeRegex } from '../utils/sanitize.js';
import {
  notifyVendorRegistered,
  notifyVendorStatusChanged,
  notifyVendorProfileEditSubmittedToAdmin,
  notifyVendorServicesAddedToAdmin,
  notifyVendorChangesReviewed,
  notifyVendorDisciplineDecision,
} from '../utils/emailNotifications.js';
import { signVendorToken, getVendorCookieOptions } from '../middleware/vendorAuth.middleware.js';
import MediaAsset from '../models/MediaAsset.js';
import { uploadToCloudinary } from '../middleware/upload.middleware.js';
import {
  toTitleCase,
  cleanDigits,
  normalizePan,
  validateAadhaar,
  validatePan,
  validatePinCode,
  slugifyDiscipline,
  getMaskedAadhaar,
  serializeVendor,
} from '../utils/vendorFormat.js';

const TITLE_CASE_FIELDS = new Set([
  'contactPerson',
  'companyName',
  'addressLine',
  'city',
  'state',
  'country',
  'nomineeName',
  'nomineeRelationship',
]);

async function getOrCreatePortalSettings() {
  let settings = await VendorPortalSetting.findOne({ key: 'default' });
  if (!settings) {
    settings = await VendorPortalSetting.create({ key: 'default' });
  }
  return settings;
}

async function seedDefaultDisciplinesIfFirstRun(settings) {
  if (settings.defaultDisciplinesSeeded) return;
  const existingCount = await VendorDiscipline.countDocuments();
  if (existingCount === 0) {
    await VendorDiscipline.insertMany(DEFAULT_VENDOR_DISCIPLINES);
  }
  settings.defaultDisciplinesSeeded = true;
  await settings.save();
}

function publicSettingsPayload(settings) {
  return {
    nomineeEnabled: Boolean(settings.nomineeEnabled),
    nomineeRequired: Boolean(settings.nomineeRequired),
    allowProfileEdits: Boolean(settings.allowProfileEdits),
    requireApprovalForEdits: Boolean(settings.requireApprovalForEdits),
    editableFields: Array.isArray(settings.editableFields)
      ? settings.editableFields
      : ALL_VENDOR_EDITABLE_FIELDS,
  };
}

function normalizeVendorTextField(key, value) {
  if (value === undefined || value === null) return undefined;
  const str = String(value).trim();
  if (TITLE_CASE_FIELDS.has(key)) return toTitleCase(str);
  if (key === 'panNumber' || key === 'gstNumber') return normalizePan(str);
  return str;
}

// ── Public: Disciplines & Portal Config ──────────────────────────────────────

function normalizeVendorTypesInput(vendorTypes, vendorType, applicantType) {
  if (Array.isArray(vendorTypes) && vendorTypes.length > 0) {
    const valid = [...new Set(vendorTypes.map(String).map((v) => v.trim()).filter((v) => VENDOR_TYPES.includes(v)))];
    if (valid.length > 0) return valid;
  }
  if (vendorType && VENDOR_TYPES.includes(vendorType)) {
    return [vendorType];
  }
  return [applicantType === 'freelancer' ? 'Engineer / Consultant' : 'Contractor'];
}

// GET /api/vendors/disciplines
export const getPublicDisciplines = async (req, res) => {
  const settings = await getOrCreatePortalSettings();
  await seedDefaultDisciplinesIfFirstRun(settings);

  const query = { isActive: true };
  const typesFilter = [];
  if (req.query.vendorTypes) {
    const parsed = String(req.query.vendorTypes).split(',').map((s) => s.trim()).filter(Boolean);
    typesFilter.push(...parsed);
  }
  if (req.query.vendorType && req.query.vendorType !== 'all') {
    typesFilter.push(String(req.query.vendorType).trim());
  }
  if (typesFilter.length > 0 && !typesFilter.includes('all')) {
    query.$or = [
      { applicableTypes: 'all' },
      { applicableTypes: { $in: typesFilter } },
    ];
  }

  const disciplines = await VendorDiscipline.find(query)
    .sort({ sortOrder: 1, name: 1 })
    .select('name slug description applicableTypes sortOrder');

  res.json({
    success: true,
    data: disciplines,
    settings: publicSettingsPayload(settings),
  });
};

// ── Public: Registration & Auth ──────────────────────────────────────────────

// POST /api/vendors  &  POST /api/vendors/register
export const registerVendor = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) {
    return res.status(400).json({ success: false, message: 'Email address is required.' });
  }

  const existing = await Vendor.findOne({ email });
  if (existing) {
    return res.status(409).json({
      success: false,
      message: 'A registration with this email already exists. Please sign in to your vendor account instead.',
    });
  }

  const settings = await getOrCreatePortalSettings();
  const payload = { ...req.body, email };

  // Normalize normal text inputs to Title Case ("Camel Casing")
  for (const field of TITLE_CASE_FIELDS) {
    if (payload[field] !== undefined) {
      payload[field] = toTitleCase(String(payload[field]));
    }
  }

  // Validate PIN code if provided
  if (payload.pinCode) {
    const pinErr = validatePinCode(payload.pinCode);
    if (pinErr) {
      return res.status(400).json({ success: false, message: pinErr });
    }
    payload.pinCode = String(payload.pinCode).trim();
  }

  // Validate & normalize PAN (always uppercase)
  if (payload.panNumber) {
    payload.panNumber = normalizePan(payload.panNumber);
    const panErr = validatePan(payload.panNumber);
    if (panErr) {
      return res.status(400).json({ success: false, message: panErr });
    }
  }
  if (payload.gstNumber) {
    payload.gstNumber = normalizePan(payload.gstNumber);
  }

  // Validate Aadhaar (numeric digits only, never uppercase, stored privately)
  let aadhaarDigits = '';
  if (payload.aadhaarNumber !== undefined && String(payload.aadhaarNumber).trim() !== '') {
    const rawAadhaar = String(payload.aadhaarNumber).trim();
    if (!/^\d+$/.test(rawAadhaar.replace(/[\s-]/g, ''))) {
      return res.status(400).json({ success: false, message: 'Aadhaar number must contain digits only.' });
    }
    aadhaarDigits = cleanDigits(rawAadhaar);
    const aadhaarErr = validateAadhaar(aadhaarDigits);
    if (aadhaarErr) {
      return res.status(400).json({ success: false, message: aadhaarErr });
    }
    payload.aadhaarNumber = aadhaarDigits;
    payload.aadhaarLast4 = aadhaarDigits.slice(-4);
  } else {
    delete payload.aadhaarNumber;
    payload.aadhaarLast4 = '';
  }

  // Password setup for Vendor Dashboard login
  let hasPassword = false;
  if (req.body.password !== undefined && req.body.password !== '') {
    if (String(req.body.password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }
    payload.passwordHash = await bcrypt.hash(String(req.body.password), 10);
    hasPassword = true;
  }
  delete payload.password;

  // Multiple disciplines handling
  const requestedDisciplineIds = Array.isArray(req.body.disciplineIds)
    ? [...new Set(req.body.disciplineIds.map(String).filter(Boolean))]
    : [];

  if (req.body.disciplineIds !== undefined) {
    if (requestedDisciplineIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one service you provide.',
      });
    }

    const activeDisciplines = await VendorDiscipline.find({
      _id: { $in: requestedDisciplineIds },
      isActive: true,
    });

    if (activeDisciplines.length !== requestedDisciplineIds.length) {
      return res.status(400).json({
        success: false,
        message: 'One or more selected services are no longer available.',
      });
    }

    payload.disciplines = activeDisciplines.map((disc) => ({
      disciplineId: disc._id,
      name: disc.name,
      status: 'pending-review',
      requestedAt: new Date(),
    }));
  }

  // Enforce configurable nominee requirement on full portal submissions
  const isFullPortalSubmission = req.body.disciplineIds !== undefined || Boolean(aadhaarDigits);
  if (isFullPortalSubmission && settings.nomineeEnabled && settings.nomineeRequired) {
    if (!payload.nomineeName || !payload.nomineeRelationship) {
      return res.status(400).json({
        success: false,
        message: 'Nominee name and relationship are required.',
      });
    }
  }

  // Prevent caller from tampering with admin-controlled status/audit fields
  delete payload.status;
  delete payload.isInternalVendor;
  delete payload.adminNotes;
  delete payload.reviewedBy;
  delete payload.reviewedAt;
  delete payload.pendingChanges;
  delete payload.editHistory;

  // Auto-recognize official Neevevara email or company entity as an In-House / Official Vendor
  payload.isInternalVendor =
    email.endsWith('@neevevara.com') || /\bneevevara\b/i.test(String(payload.companyName || ''));

  const normalizedTypes = normalizeVendorTypesInput(
    req.body.vendorTypes,
    payload.vendorType,
    payload.applicantType
  );
  payload.vendorTypes = normalizedTypes;
  payload.vendorType = normalizedTypes[0];

  if (Array.isArray(req.body.documents)) {
    payload.documents = req.body.documents
      .filter((doc) => doc && doc.url)
      .slice(0, 10)
      .map((doc) => ({
        label: String(doc.label || 'Supporting Document').trim().slice(0, 120),
        url: String(doc.url).trim(),
        publicId: String(doc.publicId || '').trim(),
        mimeType: String(doc.mimeType || '').trim(),
        uploadedAt: new Date(),
      }));
  } else {
    delete payload.documents;
  }

  payload.editHistory = [
    {
      action: 'Application Submitted',
      fieldsChanged: payload.disciplines?.map((d) => d.name) || [],
      summary:
        payload.disciplines?.length > 0
          ? `Registered with ${payload.disciplines.length} service(s): ${payload.disciplines.map((d) => d.name).join(', ')}`
          : 'Vendor registration submitted',
      actorType: 'vendor',
      actorName: payload.contactPerson || payload.companyName || email,
      timestamp: new Date(),
    },
  ];

  const vendor = await Vendor.create(payload);
  notifyVendorRegistered(vendor);

  let token;
  if (hasPassword) {
    token = signVendorToken(vendor);
    res.cookie('vendorToken', token, getVendorCookieOptions());
  }

  const serialized = serializeVendor({ ...vendor.toObject(), hasPassword }, { includeHistory: true });

  res.status(201).json({
    success: true,
    message: 'Your application has been submitted successfully. Our team will review your details.',
    ...(token ? { token } : {}),
    data: {
      id: vendor._id,
      vendor: serialized,
    },
  });
};

// POST /api/vendors/login
export const loginVendor = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  const vendor = await Vendor.findOne({ email }).select('+passwordHash');
  if (!vendor || !vendor.passwordHash) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  const valid = await vendor.comparePassword(password);
  if (!valid) {
    return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  }

  const token = signVendorToken(vendor);
  res.cookie('vendorToken', token, getVendorCookieOptions());

  res.json({
    success: true,
    token,
    data: serializeVendor(vendor, { includeHistory: true }),
  });
};

// POST /api/vendors/logout
export const logoutVendor = (req, res) => {
  res.clearCookie('vendorToken', { path: '/' });
  res.json({ success: true, message: 'Signed out successfully.' });
};

// ── Vendor Authenticated Portal ──────────────────────────────────────────────

// GET /api/vendors/me
export const getVendorMe = async (req, res) => {
  const [vendor, settings] = await Promise.all([
    Vendor.findById(req.vendor._id),
    getOrCreatePortalSettings(),
  ]);

  if (!vendor) {
    return res.status(404).json({ success: false, message: 'Vendor profile not found.' });
  }

  res.json({
    success: true,
    data: serializeVendor(vendor, { includeHistory: true }),
    settings: publicSettingsPayload(settings),
  });
};

// PUT /api/vendors/me/profile
export const updateVendorProfile = async (req, res) => {
  const settings = await getOrCreatePortalSettings();
  if (!settings.allowProfileEdits) {
    return res.status(403).json({
      success: false,
      message: 'Profile editing is currently disabled by Admin.',
    });
  }

  const vendor = await Vendor.findById(req.vendor._id);
  if (!vendor) {
    return res.status(404).json({ success: false, message: 'Vendor account not found.' });
  }

  const allowedEditable = new Set(settings.editableFields || ALL_VENDOR_EDITABLE_FIELDS);
  const candidateUpdates = {};

  for (const field of allowedEditable) {
    if (req.body[field] === undefined) continue;

    if (field === 'vendorTypes') {
      if (!Array.isArray(req.body.vendorTypes) || req.body.vendorTypes.length === 0) {
        return res.status(400).json({ success: false, message: 'Please select at least one vendor type.' });
      }
      const cleaned = [...new Set(req.body.vendorTypes.map(String).filter((t) => VENDOR_TYPES.includes(t)))];
      if (cleaned.length === 0) {
        return res.status(400).json({ success: false, message: 'Invalid vendor types selected.' });
      }
      const existingTypes = Array.isArray(vendor.vendorTypes) ? vendor.vendorTypes : [vendor.vendorType];
      if (JSON.stringify([...existingTypes].sort()) !== JSON.stringify([...cleaned].sort())) {
        candidateUpdates.vendorTypes = cleaned;
        candidateUpdates.vendorType = cleaned[0];
      }
      continue;
    }

    const normalized = normalizeVendorTextField(field, req.body[field]);
    if (normalized === undefined) continue;

    if (field === 'panNumber' && normalized) {
      const panErr = validatePan(normalized);
      if (panErr) return res.status(400).json({ success: false, message: panErr });
    }
    if (field === 'pinCode' && normalized) {
      const pinErr = validatePinCode(normalized);
      if (pinErr) return res.status(400).json({ success: false, message: pinErr });
    }
    if (field === 'vendorType' && !VENDOR_TYPES.includes(normalized)) {
      return res.status(400).json({ success: false, message: 'Invalid vendor type.' });
    }
    if (['contactPerson', 'phone', 'city', 'state', 'pinCode'].includes(field) && !normalized) {
      return res.status(400).json({ success: false, message: `${field} cannot be empty.` });
    }

    if (String(vendor[field] || '') !== String(normalized)) {
      candidateUpdates[field] = normalized;
    }
  }

  const changedKeys = Object.keys(candidateUpdates);
  if (changedKeys.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No changes detected to save.',
    });
  }

  if (settings.requireApprovalForEdits) {
    const existingPending = vendor.pendingChanges?.fields ? { ...vendor.pendingChanges.fields } : {};
    vendor.pendingChanges = {
      fields: { ...existingPending, ...candidateUpdates },
      submittedAt: new Date(),
      note: String(req.body.note || '').trim(),
    };
    vendor.status = 'changes-pending-approval';
    vendor.editHistory.push({
      action: 'Profile Changes Submitted',
      fieldsChanged: changedKeys,
      summary: `Submitted edits to: ${changedKeys.join(', ')}`,
      actorType: 'vendor',
      actorName: vendor.contactPerson || vendor.email,
      note: vendor.pendingChanges.note,
      timestamp: new Date(),
    });
    await vendor.save();
    notifyVendorProfileEditSubmittedToAdmin(vendor, changedKeys, vendor.pendingChanges.note);

    return res.json({
      success: true,
      requiresApproval: true,
      message: 'Your changes have been submitted and are waiting for approval.',
      data: serializeVendor(vendor, { includeHistory: true }),
    });
  }

  Object.assign(vendor, candidateUpdates);
  vendor.editHistory.push({
    action: 'Profile Updated',
    fieldsChanged: changedKeys,
    summary: `Updated: ${changedKeys.join(', ')}`,
    actorType: 'vendor',
    actorName: vendor.contactPerson || vendor.email,
    timestamp: new Date(),
  });
  await vendor.save();

  res.json({
    success: true,
    requiresApproval: false,
    message: 'Profile details updated successfully.',
    data: serializeVendor(vendor, { includeHistory: true }),
  });
};

// POST /api/vendors/me/disciplines — existing vendor adds more services without re-registering
export const addVendorDisciplines = async (req, res) => {
  const requestedIds = Array.isArray(req.body.disciplineIds)
    ? [...new Set(req.body.disciplineIds.map(String).filter(Boolean))]
    : [];

  if (requestedIds.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Please select at least one service to add.',
    });
  }

  const activeDisciplines = await VendorDiscipline.find({
    _id: { $in: requestedIds },
    isActive: true,
  });

  if (activeDisciplines.length !== requestedIds.length) {
    return res.status(400).json({
      success: false,
      message: 'One or more selected services are not available.',
    });
  }

  const vendor = await Vendor.findById(req.vendor._id);
  if (!vendor) {
    return res.status(404).json({ success: false, message: 'Vendor profile not found.' });
  }

  const addedNames = [];
  for (const disc of activeDisciplines) {
    const existingIdx = vendor.disciplines.findIndex(
      (item) => String(item.disciplineId) === String(disc._id)
    );

    if (existingIdx >= 0) {
      const existingEntry = vendor.disciplines[existingIdx];
      if (existingEntry.status === 'rejected' || existingEntry.status === 'disabled') {
        existingEntry.status = 'pending-review';
        existingEntry.name = disc.name;
        existingEntry.requestedAt = new Date();
        existingEntry.note = '';
        addedNames.push(disc.name);
      }
      // Leave already approved or pending-review services untouched
    } else {
      vendor.disciplines.push({
        disciplineId: disc._id,
        name: disc.name,
        status: 'pending-review',
        requestedAt: new Date(),
      });
      addedNames.push(disc.name);
    }
  }

  if (addedNames.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'All selected services are already on your profile.',
    });
  }

  vendor.editHistory.push({
    action: 'Added New Services',
    fieldsChanged: addedNames,
    summary: `Requested additional service(s): ${addedNames.join(', ')}`,
    actorType: 'vendor',
    actorName: vendor.contactPerson || vendor.email,
    timestamp: new Date(),
  });

  await vendor.save();
  notifyVendorServicesAddedToAdmin(vendor, addedNames);

  res.json({
    success: true,
    message: 'New services submitted for review.',
    data: serializeVendor(vendor, { includeHistory: true }),
  });
};

// ── Admin: Vendor Listing, Details & Approval Actions ────────────────────────

// GET /api/vendors — Admin listing (one row per vendor, masked Aadhaar only)
export const getVendors = async (req, res) => {
  const { status, tradeCategory, applicantType, vendorType, disciplineId, search, location, isInternalVendor } = req.query;
  const filter = {};

  if (status) filter.status = status;
  if (isInternalVendor === 'true') filter.isInternalVendor = true;
  if (tradeCategory) filter.tradeCategory = tradeCategory;
  if (applicantType) filter.applicantType = applicantType;
  if (vendorType) {
    filter.$and = filter.$and || [];
    filter.$and.push({ $or: [{ vendorType }, { vendorTypes: vendorType }] });
  }
  if (disciplineId) filter['disciplines.disciplineId'] = disciplineId;

  if (search) {
    const safeRegex = escapeRegex(search);
    if (safeRegex) {
      filter.$or = [
        { contactPerson: { $regex: safeRegex, $options: 'i' } },
        { companyName: { $regex: safeRegex, $options: 'i' } },
        { email: { $regex: safeRegex, $options: 'i' } },
        { city: { $regex: safeRegex, $options: 'i' } },
      ];
    }
  }

  if (location) {
    const safeLoc = escapeRegex(location);
    if (safeLoc) {
      const locOr = [
        { city: { $regex: safeLoc, $options: 'i' } },
        { pinCode: { $regex: safeLoc, $options: 'i' } },
        { state: { $regex: safeLoc, $options: 'i' } },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: locOr }];
        delete filter.$or;
      } else {
        filter.$or = locOr;
      }
    }
  }

  const result = await paginate(Vendor, filter, req, { sort: { createdAt: -1 } });
  const serializedItems = (result.items || []).map((v) => serializeVendor(v));
  res.json({
    success: true,
    ...result,
    items: serializedItems,
    data: serializedItems,
  });
};

// GET /api/vendors/:id — Admin full vendor details (Aadhaar masked by default)
export const getVendor = async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

  res.json({
    success: true,
    data: serializeVendor(vendor, { includeHistory: true, includePendingChanges: true }),
  });
};

// GET /api/vendors/:id/identity — Restricted Admin-only explicit Aadhaar reveal
export const getVendorIdentity = async (req, res) => {
  const vendor = await Vendor.findById(req.params.id).select('+aadhaarNumber');
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

  vendor.editHistory.push({
    action: 'Viewed Sensitive Identity Details',
    fieldsChanged: ['aadhaarNumber'],
    summary: `Admin ${req.user?.name || req.user?.email || 'Admin'} viewed full Aadhaar details`,
    actorType: 'admin',
    actorName: req.user?.name || req.user?.email || 'Admin',
    timestamp: new Date(),
  });
  await vendor.save();

  res.json({
    success: true,
    data: {
      aadhaarNumber: vendor.aadhaarNumber || '',
      aadhaarMasked: getMaskedAadhaar(vendor.aadhaarLast4),
      panNumber: vendor.panNumber || '',
    },
  });
};

// PATCH /api/vendors/:id/status — Approve, Reject, or Request Changes
export const updateVendorStatus = async (req, res) => {
  const { status, adminNotes, approveAllPendingDisciplines } = req.body;
  const allowed = ['pending-review', 'approved', 'rejected', 'changes-requested', 'changes-pending-approval', 'on-hold'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ success: false, message: `Invalid status. Must be one of: ${allowed.join(', ')}` });
  }

  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

  vendor.status = status;
  vendor.adminNotes = adminNotes !== undefined ? String(adminNotes).trim() : vendor.adminNotes;
  vendor.reviewedBy = req.user?.name || req.user?.email || 'Admin';
  vendor.reviewedAt = new Date();

  if (status === 'approved' && approveAllPendingDisciplines && Array.isArray(vendor.disciplines)) {
    vendor.disciplines.forEach((d) => {
      if (d.status === 'pending-review') {
        d.status = 'approved';
        d.reviewedAt = new Date();
        d.reviewedBy = vendor.reviewedBy;
      }
    });
  }

  vendor.editHistory.push({
    action: `Application Status: ${status.replace(/-/g, ' ')}`,
    fieldsChanged: ['status'],
    summary: `Status updated to ${status}${vendor.adminNotes ? ` (${vendor.adminNotes})` : ''}`,
    actorType: 'admin',
    actorName: vendor.reviewedBy,
    note: vendor.adminNotes,
    timestamp: new Date(),
  });

  await vendor.save();
  notifyVendorStatusChanged(vendor);

  res.json({
    success: true,
    data: serializeVendor(vendor, { includeHistory: true, includePendingChanges: true }),
  });
};

// PATCH /api/vendors/:id/internal — Toggle Neevevara Official / In-House Vendor recognition
export const toggleVendorInternalBadge = async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

  const nextVal =
    req.body?.isInternalVendor !== undefined
      ? Boolean(req.body.isInternalVendor)
      : !Boolean(vendor.isInternalVendor);

  const actor = req.user?.name || req.user?.email || 'Admin';
  vendor.isInternalVendor = nextVal;
  vendor.editHistory.push({
    action: nextVal ? 'Marked as Neevevara Official Vendor' : 'Removed Official Vendor Badge',
    fieldsChanged: ['isInternalVendor'],
    summary: nextVal
      ? 'Highlighted as Neevevara In-House / Official Partner'
      : 'Removed Neevevara In-House / Official Partner badge',
    actorType: 'admin',
    actorName: actor,
    timestamp: new Date(),
  });
  await vendor.save();

  res.json({
    success: true,
    message: nextVal
      ? 'Vendor highlighted as Neevevara Official Partner.'
      : 'Official Partner badge removed.',
    data: serializeVendor(vendor, { includeHistory: true, includePendingChanges: true }),
  });
};

// PATCH /api/vendors/:id/changes — Approve or Reject pending profile edits
export const reviewVendorPendingChanges = async (req, res) => {
  const { decision, note } = req.body;
  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ success: false, message: 'Decision must be approve or reject.' });
  }

  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

  if (!vendor.pendingChanges?.fields || Object.keys(vendor.pendingChanges.fields).length === 0) {
    return res.status(400).json({ success: false, message: 'No pending changes to review.' });
  }

  const changedFields = Object.keys(vendor.pendingChanges.fields);
  const reviewer = req.user?.name || req.user?.email || 'Admin';

  if (decision === 'approve') {
    for (const [key, value] of Object.entries(vendor.pendingChanges.fields)) {
      if (ALL_VENDOR_EDITABLE_FIELDS.includes(key)) {
        vendor[key] = value;
      }
    }
    if (vendor.pendingChanges.fields.vendorTypes && Array.isArray(vendor.pendingChanges.fields.vendorTypes)) {
      vendor.vendorTypes = vendor.pendingChanges.fields.vendorTypes;
      vendor.vendorType = vendor.pendingChanges.fields.vendorTypes[0] || vendor.vendorType;
    }
    vendor.status = 'approved';
    vendor.reviewedBy = reviewer;
    vendor.reviewedAt = new Date();
    vendor.editHistory.push({
      action: 'Approved Profile Changes',
      fieldsChanged: changedFields,
      summary: `Approved edits to: ${changedFields.join(', ')}`,
      actorType: 'admin',
      actorName: reviewer,
      note: String(note || '').trim(),
      timestamp: new Date(),
    });
  } else {
    vendor.status = 'changes-requested';
    vendor.reviewedBy = reviewer;
    vendor.reviewedAt = new Date();
    if (note) vendor.adminNotes = String(note).trim();
    vendor.editHistory.push({
      action: 'Rejected Profile Changes',
      fieldsChanged: changedFields,
      summary: `Rejected edits to: ${changedFields.join(', ')}`,
      actorType: 'admin',
      actorName: reviewer,
      note: String(note || '').trim(),
      timestamp: new Date(),
    });
  }

  vendor.pendingChanges = { fields: null, submittedAt: null, note: '' };
  await vendor.save();
  notifyVendorChangesReviewed(vendor, decision, changedFields, note);

  res.json({
    success: true,
    message: decision === 'approve' ? 'Profile changes approved.' : 'Profile changes rejected.',
    data: serializeVendor(vendor, { includeHistory: true, includePendingChanges: true }),
  });
};

// PATCH /api/vendors/:id/disciplines/:disciplineId — Approve / Reject / Disable individual service
export const updateVendorDisciplineStatus = async (req, res) => {
  const { status, note } = req.body;
  const allowed = ['approved', 'rejected', 'disabled', 'pending-review'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid service status.' });
  }

  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

  const entry = vendor.disciplines.find(
    (d) => String(d.disciplineId) === String(req.params.disciplineId)
  );
  if (!entry) {
    return res.status(404).json({ success: false, message: 'Service not found on this vendor profile.' });
  }

  const reviewer = req.user?.name || req.user?.email || 'Admin';
  entry.status = status;
  entry.reviewedAt = new Date();
  entry.reviewedBy = reviewer;
  if (note !== undefined) entry.note = String(note).trim();

  vendor.editHistory.push({
    action: `Service ${status}: ${entry.name}`,
    fieldsChanged: ['disciplines'],
    summary: `Set ${entry.name} status to ${status}`,
    actorType: 'admin',
    actorName: reviewer,
    note: String(note || '').trim(),
    timestamp: new Date(),
  });

  await vendor.save();
  notifyVendorDisciplineDecision(vendor, entry.name, status, note);

  res.json({
    success: true,
    message: `${entry.name} updated to ${status}.`,
    data: serializeVendor(vendor, { includeHistory: true, includePendingChanges: true }),
  });
};

// ── Admin: Discipline Management & Settings ──────────────────────────────────

// GET /api/vendors/admin/disciplines
export const adminListDisciplines = async (req, res) => {
  const settings = await getOrCreatePortalSettings();
  await seedDefaultDisciplinesIfFirstRun(settings);

  const [disciplines, vendors] = await Promise.all([
    VendorDiscipline.find().sort({ sortOrder: 1, name: 1 }),
    Vendor.find().select('disciplines'),
  ]);

  const usageCounts = {};
  for (const v of vendors) {
    for (const d of v.disciplines || []) {
      const id = String(d.disciplineId);
      usageCounts[id] = (usageCounts[id] || 0) + 1;
    }
  }

  res.json({
    success: true,
    data: disciplines.map((d) => ({
      ...d.toObject(),
      vendorCount: usageCounts[String(d._id)] || 0,
    })),
  });
};

// POST /api/vendors/admin/disciplines
export const adminCreateDiscipline = async (req, res) => {
  const name = toTitleCase(String(req.body.name || ''));
  if (!name) {
    return res.status(400).json({ success: false, message: 'Service name is required.' });
  }

  const slug = slugifyDiscipline(name);
  const existing = await VendorDiscipline.findOne({ slug });
  if (existing) {
    return res.status(409).json({ success: false, message: 'A service with this name already exists.' });
  }

  const disc = await VendorDiscipline.create({
    name,
    slug,
    description: String(req.body.description || '').trim(),
    applicableTypes: Array.isArray(req.body.applicableTypes) && req.body.applicableTypes.length > 0
      ? req.body.applicableTypes
      : ['all'],
    isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
    sortOrder: Number(req.body.sortOrder) || 0,
    createdBy: req.user?.name || req.user?.email || 'Admin',
  });

  res.status(201).json({ success: true, data: disc });
};

// PUT /api/vendors/admin/disciplines/:id
export const adminUpdateDiscipline = async (req, res) => {
  const disc = await VendorDiscipline.findById(req.params.id);
  if (!disc) return res.status(404).json({ success: false, message: 'Service not found.' });

  if (req.body.name !== undefined) {
    const newName = toTitleCase(String(req.body.name));
    if (!newName) return res.status(400).json({ success: false, message: 'Service name cannot be empty.' });
    const newSlug = slugifyDiscipline(newName);
    const conflict = await VendorDiscipline.findOne({ slug: newSlug, _id: { $ne: disc._id } });
    if (conflict) return res.status(409).json({ success: false, message: 'Another service already uses this name.' });
    disc.name = newName;
    disc.slug = newSlug;

    // Keep cached discipline name synchronized inside vendor records
    await Vendor.updateMany(
      { 'disciplines.disciplineId': disc._id },
      { $set: { 'disciplines.$[elem].name': newName } },
      { arrayFilters: [{ 'elem.disciplineId': disc._id }] }
    );
  }

  if (req.body.description !== undefined) disc.description = String(req.body.description).trim();
  if (Array.isArray(req.body.applicableTypes) && req.body.applicableTypes.length > 0) {
    disc.applicableTypes = req.body.applicableTypes;
  }
  if (req.body.isActive !== undefined) disc.isActive = Boolean(req.body.isActive);
  if (req.body.sortOrder !== undefined) disc.sortOrder = Number(req.body.sortOrder) || 0;
  disc.updatedBy = req.user?.name || req.user?.email || 'Admin';

  await disc.save();
  res.json({ success: true, data: disc });
};

// PATCH /api/vendors/admin/disciplines/:id/toggle
export const adminToggleDiscipline = async (req, res) => {
  const disc = await VendorDiscipline.findById(req.params.id);
  if (!disc) return res.status(404).json({ success: false, message: 'Service not found.' });

  disc.isActive = !disc.isActive;
  disc.updatedBy = req.user?.name || req.user?.email || 'Admin';
  await disc.save();

  res.json({ success: true, data: disc });
};

// POST /api/vendors/admin/disciplines/seed-defaults
export const adminSeedDefaultDisciplines = async (req, res) => {
  let created = 0;
  for (const item of DEFAULT_VENDOR_DISCIPLINES) {
    const exists = await VendorDiscipline.findOne({ slug: item.slug });
    if (!exists) {
      await VendorDiscipline.create({ ...item, createdBy: req.user?.name || 'Admin' });
      created++;
    }
  }
  const settings = await getOrCreatePortalSettings();
  settings.defaultDisciplinesSeeded = true;
  await settings.save();

  const all = await VendorDiscipline.find().sort({ sortOrder: 1, name: 1 });
  res.json({ success: true, created, data: all });
};

// POST /api/vendors/me/upload — Authenticated vendor upload to Cloudinary
export const uploadVendorPortalFile = async (req, res) => {
  const ALLOWED_VENDOR_CONTEXTS = ['vendorDocument', 'projectDocument', 'paymentReceipt'];
  const requestedContext = req.body.context || 'vendorDocument';
  const context = ALLOWED_VENDOR_CONTEXTS.includes(requestedContext) ? requestedContext : 'vendorDocument';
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

    return res.status(201).json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      assetId: asset._id,
      originalName: req.file.originalname,
      mimeType,
      sizeBytes: result.bytes,
    });
  } catch (err) {
    console.error('[VendorUpload] failed:', err);
    return res.status(500).json({ success: false, message: 'File upload failed. Please try again.' });
  }
};

// GET /api/vendors/admin/settings
export const adminGetVendorSettings = async (req, res) => {
  const settings = await getOrCreatePortalSettings();
  res.json({
    success: true,
    data: publicSettingsPayload(settings),
    availableEditableFields: ALL_VENDOR_EDITABLE_FIELDS,
  });
};

// PUT /api/vendors/admin/settings
export const adminUpdateVendorSettings = async (req, res) => {
  const settings = await getOrCreatePortalSettings();

  if (req.body.nomineeEnabled !== undefined) settings.nomineeEnabled = Boolean(req.body.nomineeEnabled);
  if (req.body.nomineeRequired !== undefined) settings.nomineeRequired = Boolean(req.body.nomineeRequired);
  if (req.body.allowProfileEdits !== undefined) settings.allowProfileEdits = Boolean(req.body.allowProfileEdits);
  if (req.body.requireApprovalForEdits !== undefined) {
    settings.requireApprovalForEdits = Boolean(req.body.requireApprovalForEdits);
  }
  if (Array.isArray(req.body.editableFields)) {
    settings.editableFields = req.body.editableFields.filter((f) => ALL_VENDOR_EDITABLE_FIELDS.includes(f));
  }
  settings.updatedBy = req.user?.name || req.user?.email || 'Admin';
  await settings.save();

  res.json({
    success: true,
    message: 'Vendor settings saved.',
    data: publicSettingsPayload(settings),
    availableEditableFields: ALL_VENDOR_EDITABLE_FIELDS,
  });
};
