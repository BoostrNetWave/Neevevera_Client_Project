import mongoose from 'mongoose';

export const DEFAULT_NAV_ITEMS = [
  { key: 'home', label: 'Home', description: 'Homepage', path: '/', icon: 'home', placement: 'main', order: 1, isSystem: true, isVisible: true },
  { key: 'about', label: 'About', description: 'Company & Leadership', path: '/about', icon: 'info', placement: 'main', order: 2, isSystem: true, isVisible: true },
  { key: 'services', label: 'Services', description: 'Engineering Services', path: '/services', icon: 'architecture', placement: 'main', order: 3, isSystem: true, isVisible: true },
  { key: 'projects', label: 'Projects', description: 'Portfolio & Works', path: '/projects', icon: 'apartment', placement: 'main', order: 4, isSystem: true, isVisible: true },
  { key: 'contact', label: 'Contact', description: 'Offices & Support', path: '/contact', icon: 'call', placement: 'main', order: 5, isSystem: true, isVisible: true },

  { key: 'book-inspection', label: 'Book Site Visit', description: 'Certified civil & soil inspection', path: '/book-inspection', icon: 'event_available', placement: 'more', order: 1, isSystem: true, isVisible: true },
  { key: 'estimate', label: 'Cost Estimator', description: 'Area & item-wise cost calculator', path: '/estimate', icon: 'calculate', placement: 'more', order: 2, isSystem: true, isVisible: true },
  { key: 'gallery', label: 'Gallery', description: 'On-site imagery & drones', path: '/gallery', icon: 'camera', placement: 'more', order: 3, isSystem: true, isVisible: true },
  { key: 'team', label: 'Team', description: 'Board & technical staff', path: '/team', icon: 'diversity_3', placement: 'more', order: 4, isSystem: true, isVisible: true },
  { key: 'careers', label: 'Careers', description: 'Join Odisha & Port Blair units', path: '/careers', icon: 'work_history', placement: 'more', order: 5, isSystem: true, isVisible: true },
  { key: 'vendors', label: 'Vendors', description: 'Vendor portal & tenders', path: '/vendors', icon: 'local_shipping', placement: 'more', order: 6, isSystem: true, isVisible: true },
  { key: 'customer', label: 'Client Portal', description: 'Track your projects & payments', path: '/customer', icon: 'assignment', placement: 'more', order: 7, isSystem: true, isVisible: true },
  { key: 'partners', label: 'Marketing Partners', description: 'Become a referral partner', path: '/partners', icon: 'handshake', placement: 'more', order: 8, isSystem: true, isVisible: true },
  { key: 'investor-enquiry', label: 'Investor Enquiry', description: 'Project & partnership enquiries', path: '/investor-enquiry', icon: 'trending_up', placement: 'more', order: 9, isSystem: true, isVisible: true },
  { key: 'insights', label: 'Insights', description: 'Articles & press releases', path: '/insights', icon: 'auto_stories', placement: 'more', order: 10, isSystem: true, isVisible: true },
];

const navItemSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    label: {
      type: String,
      required: [true, 'Navigation label is required'],
      trim: true,
      maxlength: 60,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    path: {
      type: String,
      required: [true, 'Navigation path is required'],
      trim: true,
      maxlength: 300,
    },
    icon: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'article',
    },
    placement: {
      type: String,
      enum: ['main', 'more', 'hidden'],
      default: 'more',
      index: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    isVisible: {
      type: Boolean,
      default: true,
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    pageRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DynamicPage',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

navItemSchema.index({ placement: 1, order: 1 });

export default mongoose.model('NavItem', navItemSchema);
