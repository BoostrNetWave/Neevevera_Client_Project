import mongoose from 'mongoose';

const applicationAttachmentSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: 'Quotation Document' },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const tenderApplicationSchema = new mongoose.Schema(
  {
    tenderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tender',
      required: true,
      index: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
      index: true,
    },
    quotationAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    completionTime: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    proposedStartDate: {
      type: Date,
    },
    workIncluded: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2500,
    },
    workExcluded: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2500,
    },
    message: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2500,
    },
    attachments: {
      type: [applicationAttachmentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['submitted', 'under-review', 'shortlisted', 'selected', 'not-selected'],
      default: 'submitted',
      index: true,
    },
    adminNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    reviewedAt: Date,
    reviewedBy: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

tenderApplicationSchema.index({ tenderId: 1, vendorId: 1 }, { unique: true });
tenderApplicationSchema.index({ vendorId: 1, status: 1 });

export default mongoose.model('TenderApplication', tenderApplicationSchema);
