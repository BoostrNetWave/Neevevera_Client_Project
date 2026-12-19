import { DSR_ITEMS } from '../data/dsrRates';

const SERVICE_CATEGORY_TO_DSR = {
  construction: [
    'Concrete & RCC Work',
    'Reinforcement Steel',
    'Brickwork & Masonry',
    'Earthwork & Excavation',
  ],
  'building-repair-maintenance': [
    'Waterproofing & Roofing',
    'Finishing & Painting',
    'Brickwork & Masonry',
    'Plumbing & Drainage',
    'Electrical & Conduits',
    'Structural Steel & Fabrication',
  ],
  'interior-exterior-solutions': [
    'Finishing & Painting',
    'Flooring & Tiling',
    'Waterproofing & Roofing',
  ],
};

const SUB_SERVICE_KEYWORD_RULES = [
  { match: /paint|emulsion|putty|distemper/i, categories: ['Finishing & Painting'] },
  { match: /waterproof|leak|roof|damp|terrace/i, categories: ['Waterproofing & Roofing'] },
  { match: /fabricat|truss|steel|peb/i, categories: ['Structural Steel & Fabrication', 'Reinforcement Steel'] },
  { match: /masonry|brick|plaster|wall/i, categories: ['Brickwork & Masonry'] },
  { match: /plumb|pipe|drain|sanitary/i, categories: ['Plumbing & Drainage'] },
  { match: /electri|wiring|conduit|light/i, categories: ['Electrical & Conduits'] },
  { match: /floor|tile|granite|marble|ceiling/i, categories: ['Flooring & Tiling', 'Finishing & Painting'] },
  { match: /villa|apartment|residential|school|hospital|mall|commercial|industrial|concrete|foundation|rcc/i, categories: ['Concrete & RCC Work', 'Reinforcement Steel', 'Brickwork & Masonry'] },
];

export function slugifySubService(title = '') {
  return String(title)
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Returns verified CPWD DSR 2023 items matching a service category / sub-service title,
 * plus an accurate starting-rate label without mixing units.
 */
export function getDsrRatesForService({ serviceCategory = '', subServiceTitle = '', items = DSR_ITEMS } = {}) {
  const source = Array.isArray(items) && items.length > 0 ? items : DSR_ITEMS;
  let targetCategories = [];

  if (subServiceTitle) {
    for (const rule of SUB_SERVICE_KEYWORD_RULES) {
      if (rule.match.test(subServiceTitle)) {
        targetCategories = rule.categories;
        break;
      }
    }
  }

  if (targetCategories.length === 0 && serviceCategory && SERVICE_CATEGORY_TO_DSR[serviceCategory]) {
    targetCategories = SERVICE_CATEGORY_TO_DSR[serviceCategory];
  }

  if (targetCategories.length === 0) {
    return {
      matchedItems: [],
      rateBasis: 'Project-specific quotation after requirement review',
      startingRateLabel: '',
    };
  }

  const matchedItems = source.filter((item) => targetCategories.includes(item.category));
  if (matchedItems.length === 0) {
    return {
      matchedItems: [],
      rateBasis: 'Project-specific quotation after requirement review',
      startingRateLabel: '',
    };
  }

  // Compute lowest verified rate within the primary unit of the first category
  const primaryCat = targetCategories[0];
  const primaryPool = matchedItems.filter((i) => i.category === primaryCat);
  const firstUnit = primaryPool[0]?.unit || matchedItems[0]?.unit || '';
  const sameUnitItems = primaryPool.filter((i) => i.unit === firstUnit && Number(i.rate) > 0);
  const lowest = sameUnitItems.reduce((min, cur) => (cur.rate < min.rate ? cur : min), sameUnitItems[0] || matchedItems[0]);

  const rateVal = Number(lowest?.rate || 0);
  const sqftVal = Number(lowest?.rateSqft || 0);
  const startingRateLabel = rateVal > 0
    ? sqftVal > 0
      ? `Indicative Rate: From ₹${rateVal.toLocaleString('en-IN')}/${firstUnit} (₹${sqftVal.toLocaleString('en-IN')}/sq.ft)`
      : `Indicative Rate: From ₹${rateVal.toLocaleString('en-IN')}/${firstUnit}`
    : '';

  return {
    matchedItems: matchedItems.slice(0, 6),
    rateBasis: 'Indicative Standard Construction Rates',
    startingRateLabel,
  };
}
