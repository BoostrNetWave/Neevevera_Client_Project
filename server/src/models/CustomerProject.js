import mongoose from 'mongoose';
import crypto from 'crypto';

const customerFileSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: 'Attachment' },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const customerMessageSchema = new mongoose.Schema(
  {
    senderRole: { type: String, enum: ['admin', 'customer'], required: true },
    senderName: { type: String, trim: true, default: '' },
    text: { type: String, trim: true, default: '', maxlength: 3000 },
    attachments: { type: [customerFileSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const customerDocumentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    category: {
      type: String,
      enum: ['requirement', 'quotation', 'agreement', 'drawing', 'update', 'other'],
      default: 'requirement',
    },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    uploadedByRole: { type: String, enum: ['admin', 'customer'], required: true },
    uploadedByName: { type: String, trim: true, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const customerUpdateSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [
        'request-received',
        'under-review',
        'quotation-sent',
        'confirmed',
        'work-started',
        'in-progress',
        'on-hold',
        'completed',
        'cancelled',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    note: { type: String, trim: true, default: '', maxlength: 2000 },
    updatedByName: { type: String, trim: true, default: 'Neevevara Team' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const customerProjectSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      required: true,
      unique: true,
      default: () => `NVO-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    serviceName: { type: String, trim: true, default: '' },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    location: { type: String, required: true, trim: true, maxlength: 200 },
    city: { type: String, trim: true, default: '', maxlength: 100 },
    pinCode: { type: String, trim: true, default: '', maxlength: 12 },
    projectArea: { type: String, trim: true, default: '', maxlength: 120 },
    budgetEstimate: { type: String, trim: true, default: '', maxlength: 120 },
    contactPhone: { type: String, trim: true, default: '', maxlength: 20 },

    status: {
      type: String,
      enum: [
        'request-received',
        'under-review',
        'quotation-sent',
        'confirmed',
        'work-started',
        'in-progress',
        'on-hold',
        'completed',
        'cancelled',
      ],
      default: 'request-received',
      index: true,
    },

    quotedAmount: { type: Number, min: 0, default: null },
    estimatedDuration: { type: String, trim: true, default: '' },
    quotationNote: { type: String, trim: true, default: '', maxlength: 2000 },
    quotationUrl: { type: String, trim: true, default: '' },
    quotationSentAt: Date,
    customerConfirmedAt: Date,

    messages: { type: [customerMessageSchema], default: [] },
    documents: { type: [customerDocumentSchema], default: [] },
    updates: { type: [customerUpdateSchema], default: [] },
  },
  { timestamps: true }
);

customerProjectSchema.index({ customerId: 1, createdAt: -1 });
customerProjectSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('CustomerProject', customerProjectSchema);
