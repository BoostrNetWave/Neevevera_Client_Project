import mongoose from 'mongoose';

export const PAGE_SECTION_TYPES = ['hero', 'text', 'image_text', 'gallery', 'cards', 'cta', 'form'];
export const FORM_FIELD_TYPES = ['text', 'email', 'phone', 'number', 'textarea', 'select'];
export const BUTTON_LINK_TYPES = ['internal', 'external', 'enquiry'];
export const NAV_PLACEMENTS = ['none', 'main', 'more'];

export const RESERVED_PAGE_SLUGS = new Set([
  'admin',
  'api',
  'home',
  'about',
  'services',
  'projects',
  'contact',
  'enquiry',
  'careers',
  'vendors',
  'freelancers',
  'partners',
  'investor-enquiry',
  'estimate',
  'book-inspection',
  'gallery',
  'team',
  'insights',
  'newsletter',
  'podcast',
  'research',
  'search',
  'testimonials',
  'privacy',
  'terms',
  'refund-policy',
  'partner-terms',
  'field',
]);

const buttonSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 80, default: '' },
    linkType: { type: String, enum: BUTTON_LINK_TYPES, default: 'internal' },
    target: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const galleryImageSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true, required: true },
    caption: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { _id: false }
);

const cardItemSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 140, default: '' },
    description: { type: String, trim: true, maxlength: 600, default: '' },
    imageUrl: { type: String, trim: true, default: '' },
    button: { type: buttonSchema, default: () => ({}) },
  },
  { _id: false }
);

const formFieldSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true, required: true },
    label: { type: String, trim: true, maxlength: 120, required: true },
    type: { type: String, enum: FORM_FIELD_TYPES, default: 'text' },
    placeholder: { type: String, trim: true, maxlength: 160, default: '' },
    required: { type: Boolean, default: false },
    options: { type: [String], default: [] },
  },
  { _id: false }
);

const sectionSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true, required: true },
    type: {
      type: String,
      enum: PAGE_SECTION_TYPES,
      required: true,
    },
    heading: { type: String, trim: true, maxlength: 200, default: '' },
    subheading: { type: String, trim: true, maxlength: 300, default: '' },
    body: { type: String, trim: true, maxlength: 6000, default: '' },
    imageUrl: { type: String, trim: true, default: '' },
    imageAlt: { type: String, trim: true, maxlength: 200, default: '' },
    imagePosition: { type: String, enum: ['left', 'right'], default: 'left' },
    images: { type: [galleryImageSchema], default: [] },
    cards: { type: [cardItemSchema], default: [] },
    formFields: { type: [formFieldSchema], default: [] },
    submitLabel: { type: String, trim: true, maxlength: 80, default: 'Submit Form' },
    successMessage: {
      type: String,
      trim: true,
      maxlength: 300,
      default: 'Thank you! Your submission has been received. Our team will get back to you.',
    },
    button: { type: buttonSchema, default: () => ({}) },
    secondaryButton: { type: buttonSchema, default: () => ({}) },
  },
  { _id: false }
);

const dynamicPageSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Page title is required'],
      trim: true,
      maxlength: 140,
    },
    slug: {
      type: String,
      required: [true, 'Page URL slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug can only contain lowercase letters, numbers, and hyphens'],
    },
    metaDescription: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
      index: true,
    },
    publishedAt: Date,

    // Connected Navigation Management controls
    navPlacement: {
      type: String,
      enum: NAV_PLACEMENTS,
      default: 'none',
      index: true,
    },
    navLabel: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    navDescription: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    navOrder: {
      type: Number,
      default: 0,
    },

    // Structured JSON sections only (no raw HTML/JS)
    sections: {
      type: [sectionSchema],
      default: [],
    },

    isDeleted: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

dynamicPageSchema.index({ status: 1, navPlacement: 1, navOrder: 1 });

export default mongoose.model('DynamicPage', dynamicPageSchema);
