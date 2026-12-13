import mongoose from 'mongoose';

export const DEFAULT_VENDOR_DISCIPLINES = [
  {
    name: 'Civil Work',
    slug: 'civil-work',
    description: 'Excavation, foundation piling, RCC structures, brickwork, and site development.',
    applicableTypes: ['all'],
    sortOrder: 1,
  },
  {
    name: 'Electrical Work',
    slug: 'electrical-work',
    description: 'Internal wiring, distribution boards, earthing, lighting, and LT/HT panels.',
    applicableTypes: ['all'],
    sortOrder: 2,
  },
  {
    name: 'Plumbing',
    slug: 'plumbing',
    description: 'Water supply piping, drainage lines, sanitary fixtures, and pumping systems.',
    applicableTypes: ['all'],
    sortOrder: 3,
  },
  {
    name: 'Structural Steel & Fabrication',
    slug: 'structural-steel-fabrication',
    description: 'Steel trusses, PEB erection, welding, reinforcement fabrication, and metalwork.',
    applicableTypes: ['all'],
    sortOrder: 4,
  },
  {
    name: 'Concrete & Masonry',
    slug: 'concrete-masonry',
    description: 'Ready-mix concrete supply, shuttering, formwork, blockwork, and plastering.',
    applicableTypes: ['all'],
    sortOrder: 5,
  },
  {
    name: 'Painting & Finishing',
    slug: 'painting-finishing',
    description: 'Interior and exterior painting, putty, texture coats, and protective coatings.',
    applicableTypes: ['all'],
    sortOrder: 6,
  },
  {
    name: 'Waterproofing',
    slug: 'waterproofing',
    description: 'Terrace, basement, wet-area, and expansion-joint waterproofing treatments.',
    applicableTypes: ['all'],
    sortOrder: 7,
  },
  {
    name: 'Flooring & Tiling',
    slug: 'flooring-tiling',
    description: 'Vitrified tiles, stone cladding, industrial epoxy flooring, and paving work.',
    applicableTypes: ['all'],
    sortOrder: 8,
  },
  {
    name: 'Material Supply & Transport',
    slug: 'material-supply-transport',
    description: 'Cement, steel, aggregates, bricks, finishing materials, and fleet transport.',
    applicableTypes: ['all'],
    sortOrder: 9,
  },
  {
    name: 'Site Surveying & Testing',
    slug: 'site-surveying-testing',
    description: 'Land survey, soil testing, material quality testing, and structural inspection.',
    applicableTypes: ['all'],
    sortOrder: 10,
  },
];

const vendorDisciplineSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    applicableTypes: {
      type: [String],
      default: ['all'],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    createdBy: { type: String, trim: true, default: '' },
    updatedBy: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

vendorDisciplineSchema.index({ isActive: 1, sortOrder: 1, name: 1 });

export default mongoose.model('VendorDiscipline', vendorDisciplineSchema);
