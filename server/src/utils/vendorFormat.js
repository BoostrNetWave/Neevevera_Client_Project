/**
 * Shared formatting, validation, and sanitization helpers for Vendor Portal.
 */

export function toTitleCase(value) {
  if (typeof value !== 'string') return '';
  const collapsed = value.trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';

  return collapsed
    .split(' ')
    .map((word) => {
      // Preserve explicit short uppercase acronyms like ABC, LLP, PVT
      if (word.length <= 4 && /^[A-Z0-9.&]+$/.test(word) && /[A-Z]/.test(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function cleanDigits(value) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\D/g, '');
}

export function normalizePan(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validateAadhaar(digits) {
  if (!digits) return null;
  if (!/^\d{12}$/.test(digits)) {
    return 'Aadhaar number must contain exactly 12 numeric digits.';
  }
  return null;
}

export function validatePan(pan) {
  if (!pan) return null;
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    return 'Enter a valid 10-character PAN number (e.g. ABCDE1234F).';
  }
  return null;
}

export function validatePinCode(pin) {
  if (!pin) return null;
  if (!/^\d{6}$/.test(String(pin).trim())) {
    return 'PIN code must be 6 digits.';
  }
  return null;
}

export function slugifyDiscipline(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getMaskedAadhaar(last4) {
  if (!last4) return '';
  return `XXXX-XXXX-${last4}`;
}

export function serializeVendor(vendorDoc, options = {}) {
  const { includeHistory = false, includePendingChanges = true } = options;
  const obj = typeof vendorDoc.toObject === 'function' ? vendorDoc.toObject() : { ...vendorDoc };

  delete obj.passwordHash;
  delete obj.aadhaarNumber;

  const serialized = {
    _id: obj._id,
    applicantType: obj.applicantType,
    vendorType: obj.vendorType || (obj.applicantType === 'freelancer' ? 'Engineer / Consultant' : 'Contractor'),
    vendorTypes: Array.isArray(obj.vendorTypes) && obj.vendorTypes.length > 0
      ? obj.vendorTypes
      : [obj.vendorType || (obj.applicantType === 'freelancer' ? 'Engineer / Consultant' : 'Contractor')],
    documents: Array.isArray(obj.documents) ? obj.documents : [],
    companyName: obj.companyName || '',
    contactPerson: obj.contactPerson || '',
    email: obj.email || '',
    phone: obj.phone || '',
    addressLine: obj.addressLine || '',
    city: obj.city || '',
    state: obj.state || '',
    pinCode: obj.pinCode || '',
    country: obj.country || 'India',
    disciplines: Array.isArray(obj.disciplines) ? obj.disciplines : [],
    tradeCategory: obj.tradeCategory || 'other',
    tradeSubCategory: obj.tradeSubCategory || '',
    specialization: obj.specialization || '',
    experienceYears: obj.experienceYears,
    qualification: obj.qualification || '',
    dailyRate: obj.dailyRate,
    regionsServed: obj.regionsServed || [],
    panNumber: obj.panNumber || '',
    gstNumber: obj.gstNumber || '',
    aadhaarMasked: getMaskedAadhaar(obj.aadhaarLast4),
    hasAadhaar: Boolean(obj.aadhaarLast4),
    nomineeName: obj.nomineeName || '',
    nomineeRelationship: obj.nomineeRelationship || '',
    message: obj.message || '',
    status: obj.status || 'pending-review',
    isInternalVendor: Boolean(obj.isInternalVendor),
    adminNotes: obj.adminNotes || '',
    reviewedBy: obj.reviewedBy || '',
    reviewedAt: obj.reviewedAt || null,
    hasPassword: Boolean(obj.hasPassword || vendorDoc.passwordHash),
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };

  if (includePendingChanges) {
    serialized.pendingChanges = obj.pendingChanges?.fields ? obj.pendingChanges : null;
  }
  if (includeHistory) {
    serialized.editHistory = Array.isArray(obj.editHistory) ? obj.editHistory : [];
  }

  return serialized;
}
