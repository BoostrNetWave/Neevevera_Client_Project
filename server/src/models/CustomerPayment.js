import mongoose from 'mongoose';
import crypto from 'crypto';

const customerPaymentSchema = new mongoose.Schema(
  {
    paymentRef: {
      type: String,
      required: true,
      unique: true,
      default: () => `CPAY-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CustomerProject',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['payment-request', 'customer-submitted', 'razorpay-online'],
      default: 'customer-submitted',
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    dueDate: {
      type: Date,
    },
    paymentDate: {
      type: Date,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'Razorpay', 'Bank Transfer', 'Other'],
      default: 'UPI',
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
    razorpayOrderId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['requested', 'pending-verification', 'verified', 'rejected'],
      default: 'pending-verification',
      index: true,
    },
    adminNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    verifiedBy: {
      type: String,
      trim: true,
      default: '',
    },
    verifiedAt: Date,
    requestedBy: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

customerPaymentSchema.index({ customerId: 1, createdAt: -1 });
customerPaymentSchema.index({ projectId: 1, createdAt: -1 });

export default mongoose.model('CustomerPayment', customerPaymentSchema);
