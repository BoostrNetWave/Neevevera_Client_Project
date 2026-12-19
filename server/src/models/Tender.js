import mongoose from 'mongoose';
import crypto from 'crypto';

const tenderAttachmentSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: 'Attachment' },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    sizeBytes: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const tenderSchema = new mongoose.Schema(
  {
    tenderRef: {
      type: String,
      required: true,
      unique: true,
      default: () => `TND-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    requirements: { type: String, trim: true, default: '', maxlength: 4000 },
    location: { type: String, required: true, trim: true, maxlength: 200 },
    projectArea: { type: String, trim: true, default: '', maxlength: 120 },
    estimatedBudgetRange: { type: String, trim: true, default: '', maxlength: 120 },

    requiredDisciplines: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VendorDiscipline',
      },
    ],
    requiredDisciplineNames: {
      type: [String],
      default: [],
    },

    audienceMode: {
      type: String,
      enum: ['all_approved', 'by_discipline', 'selected_vendors'],
      default: 'by_discipline',
      index: true,
    },
    selectedVendorIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vendor',
      },
    ],

    deadline: { type: Date, required: true },
    attachments: {
      type: [tenderAttachmentSchema],
      default: [],
    },

    status: {
      type: String,
      enum: ['open', 'shortlisting', 'awarded', 'closed', 'cancelled'],
      default: 'open',
      index: true,
    },
    awardedVendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      default: null,
    },
    awardedApplicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenderApplication',
      default: null,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VendorProject',
      default: null,
    },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdByName: { type: String, trim: true, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

tenderSchema.index({ status: 1, deadline: 1 });
tenderSchema.index({ requiredDisciplines: 1 });
tenderSchema.index({ selectedVendorIds: 1 });

export default mongoose.model('Tender', tenderSchema);
