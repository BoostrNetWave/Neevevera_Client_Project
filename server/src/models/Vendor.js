import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const vendorDisciplineEntrySchema = new mongoose.Schema(
  {
    disciplineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VendorDiscipline',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending-review', 'approved', 'rejected', 'disabled'],
      default: 'pending-review',
    },
    requestedAt: { type: Date, default: Date.now },
    reviewedAt: Date,
    reviewedBy: String,
    note: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const editHistoryEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    fieldsChanged: { type: [String], default: [] },
    summary: { type: String, trim: true, default: '' },
    actorType: {
      type: String,
      enum: ['vendor', 'admin', 'system'],
      default: 'system',
    },
    actorName: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

export const VENDOR_TYPES = [
  'Contractor',
  'Supplier',
  'Material Supplier',
  'Skilled Worker',
  'Labour',
  'Engineer / Consultant',
  'Freelancer',
  'Company / Firm',
  'Other',
];

const vendorSchema = new mongoose.Schema(
  {
    // ── Account type & authentication ──────────────────────────
    applicantType: {
      type: String,
      enum: ['company', 'freelancer'],
      default: 'company',
      index: true,
    },
    vendorType: {
      type: String,
      enum: VENDOR_TYPES,
      default: 'Contractor',
      index: true,
    },
    vendorTypes: {
      type: [String],
      default: [],
    },
    passwordHash: {
      type: String,
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },

    // ── Freelancer / specialist compatibility fields ───────────
    specialization: { type: String, trim: true },
    experienceYears: { type: Number, min: 0 },
    qualification: { type: String, trim: true },
    dailyRate: { type: Number, min: 0 },

    // ── Basic Information ──────────────────────────────────────
    companyName: { type: String, trim: true, default: '' },
    contactPerson: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },

    // ── Address Details ────────────────────────────────────────
    addressLine: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pinCode: { type: String, required: true, trim: true },
    country: { type: String, trim: true, default: 'India' },

    // ── Multiple Services / Disciplines Offered ────────────────
    disciplines: {
      type: [vendorDisciplineEntrySchema],
      default: [],
    },

    // Legacy single tradeCategory preserved for backward API compatibility
    tradeCategory: {
      type: String,
      enum: [
        'civil-construction',
        'structural-steel',
        'mep-electrical',
        'mep-plumbing',
        'peb-systems',
        'concrete-supply',
        'rebar-steel',
        'waterproofing',
        'flooring-specialist',
        'finishing-interior',
        'survey-testing',
        'transport-logistics',
        'other',
      ],
      default: 'other',
    },
    tradeSubCategory: String,

    // ── Operational reach ──────────────────────────────────────
    regionsServed: {
      type: [String],
      enum: ['odisha', 'andaman', 'bengal', 'pan-india', 'other'],
      default: [],
    },

    // ── Identity Details (Aadhaar protected via select: false) ─
    aadhaarNumber: {
      type: String,
      select: false,
    },
    aadhaarLast4: {
      type: String,
      trim: true,
      default: '',
    },
    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    esicRegistered: { type: Boolean, default: false },
    pfRegistered: { type: Boolean, default: false },
    isoTurnover: String,

    // ── Nominee Details (configurable via VendorPortalSetting) ─
    nomineeName: { type: String, trim: true, default: '' },
    nomineeRelationship: { type: String, trim: true, default: '' },

    // ── Capacity indicators ────────────────────────────────────
    workforceSize: String,
    machineryOwned: { type: Boolean, default: false },
    previousProjects: { type: String, maxlength: 1000 },
    portfolioUrl: String,
    resumeUrl: String,
    documents: {
      type: [
        {
          label: { type: String, trim: true, default: 'Supporting Document' },
          url: { type: String, required: true },
          publicId: { type: String, default: '' },
          mimeType: { type: String, default: '' },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    message: { type: String, maxlength: 2000 },

    // ── Admin Approval & Edit Workflow ─────────────────────────
    status: {
      type: String,
      enum: [
        'pending-review',
        'approved',
        'rejected',
        'changes-requested',
        'changes-pending-approval',
        'on-hold',
      ],
      default: 'pending-review',
      index: true,
    },
    isInternalVendor: {
      type: Boolean,
      default: false,
      index: true,
    },
    adminNotes: { type: String, trim: true, default: '' },
    reviewedBy: { type: String, trim: true, default: '' },
    reviewedAt: Date,

    // Unapproved profile edits held separately until Admin approves
    pendingChanges: {
      fields: { type: mongoose.Schema.Types.Mixed, default: null },
      submittedAt: Date,
      note: { type: String, trim: true, default: '' },
    },

    editHistory: {
      type: [editHistoryEntrySchema],
      default: [],
    },

    source: { type: String, default: 'website-vendor-portal' },
  },
  { timestamps: true }
);

vendorSchema.index({ status: 1, vendorType: 1 });
vendorSchema.index({ 'disciplines.disciplineId': 1 });
vendorSchema.index({ email: 1 }, { unique: true });

vendorSchema.pre('validate', function () {
  if (Array.isArray(this.vendorTypes) && this.vendorTypes.length > 0) {
    const cleaned = [...new Set(this.vendorTypes.filter((t) => VENDOR_TYPES.includes(t)))];
    this.vendorTypes = cleaned;
    if (cleaned.length > 0) {
      this.vendorType = cleaned[0];
    }
  } else if (this.vendorType && VENDOR_TYPES.includes(this.vendorType)) {
    this.vendorTypes = [this.vendorType];
  } else {
    this.vendorType = 'Contractor';
    this.vendorTypes = ['Contractor'];
  }

  if (this.applicantType === 'freelancer' && !this.companyName) {
    this.companyName = (this.contactPerson || 'Independent Consultant') + ' (Freelancer)';
  }
});

vendorSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export default mongoose.model('Vendor', vendorSchema);
