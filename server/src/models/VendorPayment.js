import mongoose from 'mongoose';
import crypto from 'crypto';

const vendorPaymentSchema = new mongoose.Schema(
  {
    paymentRef: {
      type: String,
      required: true,
      unique: true,
      default: () => `VPAY-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VendorProject',
      required: true,
      index: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    paymentMethod: {
      type: String,
      enum: ['NEFT', 'RTGS', 'IMPS', 'UPI', 'Cheque', 'Bank Transfer', 'Cash', 'Other'],
      default: 'NEFT',
    },
    transactionRef: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    receiptUrl: {
      type: String,
      trim: true,
      default: '',
    },
    receiptPublicId: {
      type: String,
      trim: true,
      default: '',
    },
    receiptMimeType: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['paid', 'processing', 'pending', 'failed'],
      default: 'paid',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    recordedBy: {
      type: String,
      trim: true,
      default: 'Neevevara Accounts',
    },
    recordedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

vendorPaymentSchema.index({ vendorId: 1, paymentDate: -1 });
vendorPaymentSchema.index({ projectId: 1, paymentDate: -1 });

export default mongoose.model('VendorPayment', vendorPaymentSchema);
