/**
 * Shared input formatting & validation utilities for Vendor Portal.
 */

export function toTitleCase(value) {
  if (typeof value !== 'string') return '';
  const collapsed = value.trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';

  return collapsed
    .split(' ')
    .map((word) => {
      if (word.length <= 4 && /^[A-Z0-9.&]+$/.test(word) && /[A-Z]/.test(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function sanitizeAadhaarInput(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 12);
}

export function sanitizePanInput(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
}

export function sanitizePinInput(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 6);
}

export function sanitizePhoneInput(value) {
  return String(value || '').replace(/[^\d+\s-]/g, '').slice(0, 16);
}

export function isValidAadhaar(value) {
  return /^\d{12}$/.test(String(value || '').trim());
}

export function isValidPan(value) {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(value || '').trim());
}

export function isValidPinCode(value) {
  return /^\d{6}$/.test(String(value || '').trim());
}

export function formatAadhaarDisplay(maskedOrLast4) {
  if (!maskedOrLast4) return 'Not Provided';
  return maskedOrLast4;
}

export function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const VENDOR_STATUS_META = {
  'pending-review': {
    label: 'Pending Review',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'Approved',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    classes: 'bg-red-50 text-red-700 border-red-200',
  },
  'changes-requested': {
    label: 'Changes Requested',
    classes: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  'changes-pending-approval': {
    label: 'Changes Pending Approval',
    classes: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  'on-hold': {
    label: 'On Hold',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  disabled: {
    label: 'Disabled',
    classes: 'bg-slate-100 text-slate-600 border-slate-300',
  },
};

export function getVendorStatusMeta(status) {
  return (
    VENDOR_STATUS_META[status] || {
      label: String(status || 'Pending Review').replace(/-/g, ' '),
      classes: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}
