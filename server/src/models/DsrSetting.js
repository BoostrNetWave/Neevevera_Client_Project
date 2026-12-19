import mongoose from 'mongoose';

export const DEFAULT_CALCULATOR_UI = {
  pageHeading: 'Construction Cost Calculator',
  pageDescription: 'Estimate your project cost using our Item-Wise Cost Calculator or Plinth Area Calculator.',
  dsrTabLabel: 'Item-Wise Cost Calculator',
  areaTabLabel: 'Plinth Area Calculator',

  // Plinth Area Calculator Mode
  areaSectionHeading: 'Plinth Area Calculator',
  projectTypeLabel: 'Building / Project Type',
  projectTypePlaceholder: 'Select building type',
  areaLabel: 'Floor-Wise Plinth Area',
  areaPlaceholder: '1000',
  unitLabel: 'Unit',
  locationLabel: 'City / Location',
  finishQualityLabel: 'Finish Quality',
  estimatedCostLabel: 'Estimated Project Cost',
  areaDisclaimerText: 'Final cost may vary depending on materials, specifications and site conditions.',

  // Item-Wise Cost Calculator Mode
  workItemsSectionHeading: 'Item-Wise Cost Calculator',
  searchPlaceholder: 'Search work items',
  allCategoriesLabel: 'All Categories',
  quantityLabel: 'Quantity',
  estimatedItemCostLabel: 'Estimated Cost',
  addToEstimateLabel: 'Add to Estimate',
  detailsButtonLabel: 'Details',
  hideDetailsButtonLabel: 'Hide Details',
  rateSourcePrefix: 'Standard Rate Basis',
  quickTemplatesHeading: 'Quick Templates',

  // Summary Panel
  summaryHeading: 'Your Estimate',
  selectedItemsEmptyText: 'No work items added yet. Select items from the list to build your estimate.',
  totalLabel: 'Estimated Total',
  requestQuoteLabel: 'Request a Quote',
  clearEstimateLabel: 'Clear All',

  // States & Helper Texts
  emptySearchMessage: 'No work items match your search. Try a different keyword or category.',
  loadingMessage: 'Loading rate schedule...',
  errorMessage: 'Unable to load latest rates right now. Showing standard schedule.',
  quotationSuccessMessage: 'Your estimate request has been submitted. Our team will get back to you shortly.',
  dsrDisclaimerText: 'Indicative cost based on standard construction rates. Final project pricing is confirmed after site inspection.',
};

export const DEFAULT_CATEGORY_SETTINGS = [
  { key: 'Finishing & Painting', label: 'Finishing & Painting', description: 'Interior, exterior painting and wall putty', isActive: true },
  { key: 'Concrete & RCC Work', label: 'Concrete & RCC Work', description: 'PCC, RCC beams, columns and slabs', isActive: true },
  { key: 'Reinforcement Steel', label: 'Reinforcement Steel', description: 'TMT steel bar cutting, bending and tying', isActive: true },
  { key: 'Brickwork & Masonry', label: 'Brickwork & Masonry', description: 'Clay brick and block masonry work', isActive: true },
  { key: 'Earthwork & Excavation', label: 'Earthwork & Excavation', description: 'Foundation excavation and backfilling', isActive: true },
  { key: 'Flooring & Tiling', label: 'Flooring & Tiling', description: 'Vitrified tiles and stone flooring', isActive: true },
  { key: 'Waterproofing & Roofing', label: 'Waterproofing & Roofing', description: 'Terrace and wet-area waterproofing', isActive: true },
  { key: 'Structural Steel & Fabrication', label: 'Structural Steel', description: 'Steel trusses, frames and fabrication', isActive: true },
  { key: 'Plumbing & Drainage', label: 'Plumbing & Drainage', description: 'Water supply and drainage piping', isActive: true },
  { key: 'Electrical & Conduits', label: 'Electrical & Conduits', description: 'Internal wiring and conduit work', isActive: true },
];

export const DEFAULT_QUICK_TEMPLATES = [
  {
    id: 'painting',
    name: '2BHK Painting Template',
    description: 'Putty, primer, interior & exterior painting',
    isActive: true,
    items: [
      { itemNo: '13.80.1', quantity: 350 },
      { itemNo: '13.41.1', quantity: 350 },
      { itemNo: '13.43.1', quantity: 350 },
      { itemNo: '13.90.1', quantity: 150 },
    ],
  },
  {
    id: 'slab',
    name: 'RCC Slab Casting (1000 sq ft)',
    description: 'RCC concrete, reinforcement steel & shuttering',
    isActive: true,
    items: [
      { itemNo: '4.1.3', quantity: 12 },
      { itemNo: '5.22.6', quantity: 1100 },
      { itemNo: '5.9.1', quantity: 95 },
    ],
  },
];

const categorySettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { _id: false }
);

const templateItemSchema = new mongoose.Schema(
  {
    itemNo: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0.01 },
  },
  { _id: false }
);

const quickTemplateSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    items: { type: [templateItemSchema], default: [] },
  },
  { _id: false }
);

const dsrSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global_dsr_settings',
      unique: true,
    },
    loadingMin: {
      type: Number,
      default: 15,
      min: 0,
      max: 50,
    },
    loadingMax: {
      type: Number,
      default: 20,
      min: 0,
      max: 50,
    },
    locationIndex: {
      type: Number,
      default: 100,
      min: 50,
      max: 200,
    },
    indexBase: {
      type: Number,
      default: 100,
    },
    geography: {
      type: String,
      default: 'Odisha (Khurda / Cuttack / Bhubaneswar)',
    },
    rateSource: {
      type: String,
      default: 'Neevevara Standard Rate Schedule',
      trim: true,
    },
    rateVersion: {
      type: String,
      default: '2026 Standard Edition',
      trim: true,
    },
    effectiveDate: {
      type: Date,
      default: Date.now,
    },
    isEstimatorActive: {
      type: Boolean,
      default: false, // B3: Fail-closed; unconfigured estimator disabled by default
    },
    disclaimerText: {
      type: String,
      default: 'Indicative estimate based on standard construction rates. Final project pricing is subject to technical site appraisal.',
    },
    taxNotice: {
      type: String,
      default: 'All rate ranges excluding GST.',
    },
    uiContent: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ ...DEFAULT_CALCULATOR_UI }),
    },
    categorySettings: {
      type: [categorySettingSchema],
      default: () => DEFAULT_CATEGORY_SETTINGS.map((c) => ({ ...c })),
    },
    quickTemplates: {
      type: [quickTemplateSchema],
      default: () => DEFAULT_QUICK_TEMPLATES.map((t) => ({ ...t, items: t.items.map((i) => ({ ...i })) })),
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export default mongoose.model('DsrSetting', dsrSettingSchema);
