import mongoose from 'mongoose';

const DEFAULT_EDITABLE_FIELDS = [
  'contactPerson',
  'companyName',
  'phone',
  'vendorType',
  'vendorTypes',
  'addressLine',
  'city',
  'state',
  'pinCode',
  'country',
  'nomineeName',
  'nomineeRelationship',
  'panNumber',
  'gstNumber',
];

const vendorPortalSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'default',
    },
    nomineeEnabled: {
      type: Boolean,
      default: true,
    },
    nomineeRequired: {
      type: Boolean,
      default: false,
    },
    allowProfileEdits: {
      type: Boolean,
      default: true,
    },
    requireApprovalForEdits: {
      type: Boolean,
      default: true,
    },
    editableFields: {
      type: [String],
      default: DEFAULT_EDITABLE_FIELDS,
    },
    defaultDisciplinesSeeded: {
      type: Boolean,
      default: false,
    },
    updatedBy: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

export const ALL_VENDOR_EDITABLE_FIELDS = DEFAULT_EDITABLE_FIELDS;

export default mongoose.model('VendorPortalSetting', vendorPortalSettingSchema);
