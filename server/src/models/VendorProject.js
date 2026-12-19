import mongoose from 'mongoose';
import crypto from 'crypto';

const fileAttachmentSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: 'Attachment' },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const workspaceMessageSchema = new mongoose.Schema(
  {
    senderRole: { type: String, enum: ['admin', 'vendor'], required: true },
    senderName: { type: String, trim: true, default: '' },
    text: { type: String, trim: true, default: '', maxlength: 3000 },
    attachments: { type: [fileAttachmentSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const projectDocumentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    category: {
      type: String,
      enum: ['agreement', 'contract', 'quotation', 'drawing', 'other'],
      default: 'agreement',
    },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    uploadedByRole: { type: String, enum: ['admin', 'vendor'], required: true },
    uploadedByName: { type: String, trim: true, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const projectUpdateSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['awarded', 'work-started', 'in-progress', 'on-hold', 'completed'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    note: { type: String, trim: true, default: '', maxlength: 2000 },
    updatedByName: { type: String, trim: true, default: 'Neevevara Admin' },
    attachments: { type: [fileAttachmentSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const vendorProjectSchema = new mongoose.Schema(
  {
    projectCode: {
      type: String,
      required: true,
      unique: true,
      default: () => `NVP-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      index: true,
    },
    tenderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tender',
      required: true,
      index: true,
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenderApplication',
      required: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
      index: true,
    },

    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    projectArea: { type: String, trim: true, default: '' },
    agreedAmount: { type: Number, required: true, min: 0 },
    completionTime: { type: String, trim: true, default: '' },
    startDate: { type: Date },

    status: {
      type: String,
      enum: ['awarded', 'work-started', 'in-progress', 'on-hold', 'completed'],
      default: 'awarded',
      index: true,
    },

    messages: { type: [workspaceMessageSchema], default: [] },
    documents: { type: [projectDocumentSchema], default: [] },
    updates: { type: [projectUpdateSchema], default: [] },
  },
  { timestamps: true }
);

vendorProjectSchema.index({ vendorId: 1, createdAt: -1 });
vendorProjectSchema.index({ tenderId: 1 }, { unique: true });

export default mongoose.model('VendorProject', vendorProjectSchema);
