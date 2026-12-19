import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiDownload,
  FiLoader,
  FiPlus,
  FiSearch,
  FiShare2,
  FiTrash2,
  FiX,
  FiAlertCircle,
} from 'react-icons/fi';
import api from '../services/api';
import { DSR_ITEMS as FALLBACK_DSR_ITEMS, DSR_CATEGORIES as FALLBACK_CATEGORIES } from '../data/dsrRates';

const FALLBACK_UI = {
  pageHeading: 'Construction Cost Calculator',
  pageDescription: 'Estimate your project cost using our Item-Wise Cost Calculator or Plinth Area Calculator.',
  dsrTabLabel: 'Item-Wise Cost Calculator',
  areaTabLabel: 'Plinth Area Calculator',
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
  summaryHeading: 'Your Estimate',
  selectedItemsEmptyText: 'No work items added yet. Select items from the list to build your estimate.',
  totalLabel: 'Estimated Total',
  requestQuoteLabel: 'Request a Quote',
  clearEstimateLabel: 'Clear All',
  emptySearchMessage: 'No work items match your search. Try a different keyword or category.',
  loadingMessage: 'Loading rate schedule...',
  errorMessage: 'Unable to load latest rates right now. Showing standard schedule.',
  quotationSuccessMessage: 'Your estimate request has been submitted. Our team will get back to you shortly.',
  dsrDisclaimerText: 'Indicative cost based on standard construction rates. Final project pricing is confirmed after site inspection.',
};

const FALLBACK_PAR_BUILDING_TYPES = [
  { id: 'residential_rcc', name: 'Residential Building (RCC)', baseRateSqft: 1850, rateRangeMax: 2150 },
  { id: 'commercial_office', name: 'Commercial & Office Building (RCC)', baseRateSqft: 2200, rateRangeMax: 2600 },
  { id: 'institutional_school', name: 'Institutional / School Building', baseRateSqft: 1980, rateRangeMax: 2350 },
  { id: 'industrial_shed', name: 'Industrial Shed & PEB Warehouse', baseRateSqft: 1450, rateRangeMax: 1750 },
];

const FALLBACK_PAR_LOCATIONS = [
  { id: 'bhubaneswar', name: 'Bhubaneswar / Khurda', costIndex: 100 },
  { id: 'cuttack', name: 'Cuttack Municipal Area', costIndex: 102 },
  { id: 'puri', name: 'Puri Coastal Zone', costIndex: 105 },
  { id: 'rourkela', name: 'Rourkela / Sundargarh', costIndex: 108 },
  { id: 'berhampur', name: 'Berhampur / Ganjam', costIndex: 104 },
  { id: 'other_odisha', name: 'Other Odisha Districts', costIndex: 103 },
];

const FALLBACK_TEMPLATES = [
  {
    id: 'painting',
    name: '2BHK Painting Template',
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
    isActive: true,
    items: [
      { itemNo: '4.1.3', quantity: 12 },
      { itemNo: '5.22.6', quantity: 1100 },
      { itemNo: '5.9.1', quantity: 95 },
    ],
  },
];

function formatINR(num) {
  return `₹${Math.round(Number(num) || 0).toLocaleString('en-IN')}`;
}

function getActiveUnitLabel(unit, isImperial, rateSqft) {
  if (!isImperial || !rateSqft) return unit || '';
  const u = String(unit || '').toLowerCase().trim();
  if (u === 'sqm' || u === 'sq.m' || u === 'm2' || u === 'square meter') return 'sq.ft';
  if (u === 'cum' || u === 'cu.m' || u === 'm3' || u === 'cubic meter') return 'cu.ft';
  return unit || '';
}

export default function Estimate() {
  const location = useLocation();
  const navigate = useNavigate();

  // Default to DSR Rate Calculator unless #plinth / #area / building in URL
  const [activeTab, setActiveTab] = useState(() =>
    location.pathname.includes('building') ||
    location.hash === '#plinth' ||
    location.hash === '#area'
      ? 'plinth'
      : 'dsr'
  );

  // Dynamic CMS Configuration state
  const [configLoading, setConfigLoading] = useState(true);
  const [ui, setUi] = useState(FALLBACK_UI);
  const [rateMeta, setRateMeta] = useState({
    rateSource: 'Standard Construction Rate Schedule',
    rateVersion: 'Standard Edition',
    effectiveDate: null,
    isEstimatorActive: false,
  });
  const [categorySettings, setCategorySettings] = useState([]);
  const [quickTemplates, setQuickTemplates] = useState(FALLBACK_TEMPLATES);

  // Plinth Area Calculator (PAR) state — preserves floor-wise inputs + quality multiplier
  const [parMeta, setParMeta] = useState(null);
  const [areaUnit, setAreaUnit] = useState('sqft'); // 'sqft' | 'sqm'
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [specQuality, setSpecQuality] = useState('standard'); // 'standard' | 'premium'
  const [floors, setFloors] = useState([
    { id: 1, name: 'Ground Floor', area: 1200 },
    { id: 2, name: 'First Floor', area: 1000 },
    { id: 3, name: 'Second Floor', area: 900 },
  ]);
  const [parServerResult, setParServerResult] = useState(null);
  const [parCalculating, setParCalculating] = useState(false);

  // DSR Rate Calculator state
  const [dsrItems, setDsrItems] = useState(FALLBACK_DSR_ITEMS);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unitMode, setUnitMode] = useState('metric'); // 'metric' | 'imperial'
  const [expandedItems, setExpandedItems] = useState({});
  const [itemQuantities, setItemQuantities] = useState({});
  const [basket, setBasket] = useState([]);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Quote Modal state
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteForm, setQuoteForm] = useState({ name: '', email: '', phone: '', location: '', notes: '' });
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [quoteSuccess, setQuoteSuccess] = useState('');

  // Load dynamic calculator config + PAR metadata on mount
  useEffect(() => {
    let active = true;
    const loadConfig = async () => {
      try {
        const [cfgRes, parRes] = await Promise.all([
          api.get('/dsr/calculator-config').catch(() => null),
          api.get('/par/public-meta').catch(() => null),
        ]);
        if (!active) return;

        if (cfgRes?.data?.success && cfgRes.data?.data) {
          const cfg = cfgRes.data.data;
          setUi({ ...FALLBACK_UI, ...(cfg.uiContent || {}) });
          setRateMeta({
            rateSource: cfg.rateSource || 'Standard Construction Rate Schedule',
            rateVersion: cfg.rateVersion || 'Standard Edition',
            effectiveDate: cfg.effectiveDate || null,
            isEstimatorActive: Boolean(cfg.isEstimatorActive),
          });
          if (Array.isArray(cfg.categorySettings)) {
            setCategorySettings(cfg.categorySettings.filter((c) => c.isActive !== false));
          }
          if (Array.isArray(cfg.quickTemplates)) {
            setQuickTemplates(cfg.quickTemplates.filter((t) => t.isActive !== false));
          }
        }

        if (parRes?.data?.success && parRes.data?.data) {
          const pData = parRes.data.data;
          setParMeta(pData);
          if (pData.isEnabled && pData.availableRates?.length > 0 && pData.availableLocations?.length > 0) {
            setSelectedBuildingId(pData.availableRates[0]._id);
            setSelectedLocationId(pData.availableLocations[0]._id);
          } else {
            setSelectedBuildingId(FALLBACK_PAR_BUILDING_TYPES[0].id);
            setSelectedLocationId(FALLBACK_PAR_LOCATIONS[0].id);
          }
        } else {
          setSelectedBuildingId(FALLBACK_PAR_BUILDING_TYPES[0].id);
          setSelectedLocationId(FALLBACK_PAR_LOCATIONS[0].id);
        }
      } finally {
        if (active) setConfigLoading(false);
      }
    };
    loadConfig();
    return () => {
      active = false;
    };
  }, []);

  const usingLivePar = Boolean(
    parMeta?.isEnabled &&
      parMeta?.availableRates?.length > 0 &&
      parMeta?.availableLocations?.length > 0
  );

  // Sync live PAR calculation whenever Plinth Area inputs change and PAR backend is enabled
  useEffect(() => {
    if (!usingLivePar || !selectedBuildingId || !selectedLocationId) {
      return;
    }
    const validFloors = floors.filter((f) => (parseFloat(f.area) || 0) > 0);
    if (validFloors.length === 0) {
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setParCalculating(true);
      try {
        const res = await api.post('/par/estimate', {
          rateId: selectedBuildingId,
          locationId: selectedLocationId,
          floors: validFloors.map((f) => ({
            floorLevel: f.name,
            area: parseFloat(f.area) || 0,
            unit: areaUnit,
          })),
        });
        if (active && res.data?.success && res.data?.data) {
          setParServerResult(res.data.data);
        }
      } catch {
        if (active) setParServerResult(null);
      } finally {
        if (active) setParCalculating(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [usingLivePar, selectedBuildingId, selectedLocationId, floors, areaUnit]);

  // Search DSR Work Items (live backend when active, smooth fallback otherwise)
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError('');
      try {
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: '25',
        });
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (selectedCategory && selectedCategory !== 'ALL') params.set('category', selectedCategory);

        const res = await fetch(`/api/dsr/search?${params.toString()}`, {
          signal: controller.signal,
        });

        if (res.ok) {
          const json = await res.json();
          const list = json?.data || json?.items || [];
          setDsrItems(list);
          setTotalPages(json?.meta?.totalPages || 1);
          setIsSearching(false);
          return;
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setSearchError(ui.errorMessage);
      }

      const q = searchQuery.trim().toLowerCase();
      const filtered = FALLBACK_DSR_ITEMS.filter((item) => {
        const catOk = selectedCategory === 'ALL' || item.category === selectedCategory;
        if (!catOk) return false;
        if (!q) return true;
        return (
          item.itemNo?.toLowerCase().includes(q) ||
          item.title?.toLowerCase().includes(q) ||
          item.desc?.toLowerCase().includes(q)
        );
      });
      setDsrItems(filtered);
      setTotalPages(1);
      setIsSearching(false);
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [searchQuery, selectedCategory, currentPage, ui.errorMessage]);

  const categoryPills = useMemo(() => {
    if (categorySettings.length > 0) {
      return categorySettings.map((c) => ({ key: c.key, label: c.label || c.key, description: c.description || '' }));
    }
    return FALLBACK_CATEGORIES.filter((c) => c !== 'All Categories').map((c) => ({
      key: c,
      label: c,
      description: '',
    }));
  }, [categorySettings]);

  const activeCategoryMeta = useMemo(
    () => categoryPills.find((c) => c.key === selectedCategory) || null,
    [categoryPills, selectedCategory]
  );

  // Plinth Area Calculator Helpers & Formula Preservation
  const fallbackBuilding = useMemo(
    () =>
      FALLBACK_PAR_BUILDING_TYPES.find((b) => b.id === selectedBuildingId) ||
      FALLBACK_PAR_BUILDING_TYPES[0],
    [selectedBuildingId]
  );

  const fallbackLocation = useMemo(
    () =>
      FALLBACK_PAR_LOCATIONS.find((l) => l.id === selectedLocationId) ||
      FALLBACK_PAR_LOCATIONS[0],
    [selectedLocationId]
  );

  const totalRawArea = useMemo(
    () => floors.reduce((sum, f) => sum + (parseFloat(f.area) || 0), 0),
    [floors]
  );

  const totalPlinthAreaSqft = areaUnit === 'sqm' ? totalRawArea * 10.7639 : totalRawArea;
  const totalPlinthAreaSqm = areaUnit === 'sqm' ? totalRawArea : totalRawArea / 10.7639;
  const specMultiplier = specQuality === 'premium' ? 1.15 : 1.0;

  const plinthEstimate = useMemo(() => {
    if (totalRawArea <= 0) {
      return { min: 0, max: 0, rateLabel: '', sqft: 0, sqm: 0 };
    }

    if (usingLivePar && parServerResult) {
      const baseCost = parServerResult.totalEstimatedCost || 0;
      return {
        min: Math.round(baseCost * specMultiplier),
        max: Math.round(baseCost * specMultiplier),
        rateLabel:
          areaUnit === 'sqm'
            ? `${formatINR((parServerResult.rateSummary?.perSqm || 0) * specMultiplier)} / Sq. M.`
            : `${formatINR((parServerResult.rateSummary?.perSqft || 0) * specMultiplier)} / Sq. Ft.`,
        sqft: parServerResult.totalPlinthArea?.sqft || 0,
        sqm: parServerResult.totalPlinthArea?.sqm || 0,
      };
    }

    const locationMultiplier = (fallbackLocation.costIndex || 100) / 100;
    const rateMinSqft = Math.round(fallbackBuilding.baseRateSqft * locationMultiplier * specMultiplier);
    const rateMaxSqft = Math.round(fallbackBuilding.rateRangeMax * locationMultiplier * specMultiplier);

    return {
      min: Math.round(totalPlinthAreaSqft * rateMinSqft),
      max: Math.round(totalPlinthAreaSqft * rateMaxSqft),
      rateLabel: `${formatINR(rateMinSqft)} – ${formatINR(rateMaxSqft)} / Sq. Ft.`,
      sqft: Math.round(totalPlinthAreaSqft * 100) / 100,
      sqm: Math.round(totalPlinthAreaSqm * 100) / 100,
    };
  }, [
    totalRawArea,
    usingLivePar,
    parServerResult,
    specMultiplier,
    areaUnit,
    fallbackBuilding,
    fallbackLocation,
    totalPlinthAreaSqft,
    totalPlinthAreaSqm,
  ]);

  const handleFloorAreaChange = (id, newArea) => {
    const val = parseFloat(newArea);
    setFloors((prev) =>
      prev.map((f) => (f.id === id ? { ...f, area: Number.isNaN(val) || val < 0 ? 0 : val } : f))
    );
  };

  const handleAddFloor = () => {
    const nextNum = floors.length + 1;
    const name = nextNum === 4 ? 'Third Floor' : nextNum === 5 ? 'Fourth Floor' : `Floor ${nextNum}`;
    setFloors((prev) => [...prev, { id: Date.now(), name, area: areaUnit === 'sqm' ? 80 : 800 }]);
  };

  const handleRemoveFloor = (id) => {
    if (floors.length <= 1) return;
    setFloors((prev) => prev.filter((f) => f.id !== id));
  };

  const handleAreaUnitChange = (nextUnit) => {
    if (nextUnit === areaUnit) return;
    setFloors((prev) =>
      prev.map((f) => {
        const val = parseFloat(f.area) || 0;
        const converted = nextUnit === 'sqm' ? Math.round((val / 10.7639) * 10) / 10 : Math.round(val * 10.7639);
        return { ...f, area: converted };
      })
    );
    setAreaUnit(nextUnit);
  };

  // DSR Item Rate Helpers
  const getItemRateBounds = (item) => {
    const useSqft = unitMode === 'imperial' && (item.rateSqft || item.rateSqftRange?.max);
    if (useSqft) {
      const min = item.rateSqftRange?.min || item.rateSqft || 0;
      const max = item.rateSqftRange?.max || item.rateSqft || min;
      return { min, max, unitLabel: getActiveUnitLabel(item.unit, true, item.rateSqft || min) };
    }
    const min = item.rateRange?.min || item.rate || 0;
    const max = item.rateRange?.max || item.rate || min;
    return { min, max, unitLabel: item.unitLabel || item.unit || '' };
  };

  const handleAddToBasket = (item) => {
    const qty = Math.max(0.01, parseFloat(itemQuantities[item.itemNo] || '1') || 1);
    setBasket((prev) => {
      const exists = prev.find((b) => b.itemNo === item.itemNo);
      if (exists) {
        return prev.map((b) => (b.itemNo === item.itemNo ? { ...b, qty } : b));
      }
      return [...prev, { ...item, qty }];
    });
  };

  const handleUpdateBasketQty = (itemNo, deltaOrVal, isDirect = false) => {
    setBasket((prev) =>
      prev
        .map((b) => {
          if (b.itemNo !== itemNo) return b;
          const nextQty = isDirect ? parseFloat(deltaOrVal) || 0 : b.qty + deltaOrVal;
          return { ...b, qty: Math.round(nextQty * 100) / 100 };
        })
        .filter((b) => b.qty > 0)
    );
  };

  const handleRemoveFromBasket = (itemNo) => {
    setBasket((prev) => prev.filter((b) => b.itemNo !== itemNo));
  };

  const handleApplyTemplate = (tpl) => {
    const mapped = (tpl.items || [])
      .map((entry) => {
        const match =
          dsrItems.find((d) => d.itemNo === entry.itemNo) ||
          FALLBACK_DSR_ITEMS.find((d) => d.itemNo === entry.itemNo);
        if (!match) return null;
        return { ...match, qty: Number(entry.quantity) || 1 };
      })
      .filter(Boolean);

    if (mapped.length > 0) {
      setBasket(mapped);
    }
  };

  const basketTotals = useMemo(() => {
    return basket.reduce(
      (acc, item) => {
        const { min, max } = getItemRateBounds(item);
        return {
          min: acc.min + min * item.qty,
          max: acc.max + max * item.qty,
        };
      },
      { min: 0, max: 0 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basket, unitMode]);

  const handleExportDSRCSV = () => {
    if (basket.length === 0) return;
    const headers = ['Item Code', 'Category', 'Work Item', 'Unit', 'Rate (INR)', 'Quantity', 'Estimated Amount (INR)'];
    const rows = basket.map((item) => {
      const { max, unitLabel } = getItemRateBounds(item);
      const sub = max * item.qty;
      return [
        `"${item.itemNo}"`,
        `"${item.category || ''}"`,
        `"${(item.title || '').replace(/"/g, '""')}"`,
        `"${unitLabel}"`,
        max.toFixed(2),
        item.qty,
        sub.toFixed(2),
      ].join(',');
    });
    rows.push('', `"Estimated Total",,,,,,${basketTotals.max.toFixed(2)}`);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Neevevara_Cost_Estimate_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPlinthCSV = () => {
    const headers = ['Floor', 'Area (Sq. Ft.)', 'Area (Sq. M.)'];
    const rows = floors.map((f) => {
      const raw = parseFloat(f.area) || 0;
      const sqft = areaUnit === 'sqm' ? raw * 10.7639 : raw;
      const sqm = areaUnit === 'sqm' ? raw : raw / 10.7639;
      return [`"${f.name}"`, sqft.toFixed(1), sqm.toFixed(1)].join(',');
    });
    rows.push('', `"Total Plinth Area",${plinthEstimate.sqft},${plinthEstimate.sqm}`);
    rows.push(`"Estimated Cost Range",${plinthEstimate.min},${plinthEstimate.max}`);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Neevevara_Plinth_Area_Estimate_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyShareLink = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleOpenQuoteRequest = () => {
    if (activeTab === 'plinth') {
      const buildingName = usingLivePar
        ? parMeta.availableRates.find((r) => r._id === selectedBuildingId)?.title || 'Building'
        : fallbackBuilding.name;
      const locName = usingLivePar
        ? parMeta.availableLocations.find((l) => l._id === selectedLocationId)?.locationName || ''
        : fallbackLocation.name;
      const params = new URLSearchParams({
        service: 'dsr-estimate',
        items: `${buildingName} (${plinthEstimate.sqft} Sq.Ft.${locName ? `, ${locName}` : ''}, ${specQuality} finish)`,
        total: String(Math.round(plinthEstimate.min)),
      });
      navigate(`/enquiry?${params.toString()}`);
      return;
    }

    if (rateMeta.isEstimatorActive && basket.every((b) => b._id)) {
      setQuoteError('');
      setQuoteSuccess('');
      setQuoteModalOpen(true);
    } else {
      const summaryItems = basket.map((b) => `${b.title} (${b.qty} ${b.unit})`).join(', ');
      const params = new URLSearchParams({
        service: 'dsr-estimate',
        items: summaryItems || 'Item-Wise Cost Estimate',
        total: String(Math.round(basketTotals.max || basketTotals.min || 0)),
      });
      navigate(`/enquiry?${params.toString()}`);
    }
  };

  const handleQuotationSubmit = async (e) => {
    e.preventDefault();
    setQuoteError('');
    if (!quoteForm.name.trim() || !quoteForm.email.trim() || !quoteForm.phone.trim()) {
      setQuoteError('Please fill in your name, email address, and phone number.');
      return;
    }
    setQuoteSubmitting(true);
    try {
      await api.post('/dsr/quotation', {
        name: quoteForm.name.trim(),
        email: quoteForm.email.trim().toLowerCase(),
        phone: quoteForm.phone.trim(),
        pinCode: quoteForm.location.trim() || undefined,
        projectScope: quoteForm.notes.trim() || 'Cost Calculator Estimate Request',
        lines: basket.map((b) => ({ itemId: b._id, quantity: b.qty })),
      });
      setQuoteSuccess(ui.quotationSuccessMessage);
    } catch (err) {
      setQuoteError(err.response?.data?.error || 'Unable to submit quote request. Please try again.');
    } finally {
      setQuoteSubmitting(false);
    }
  };

  return (
    <div className="w-full bg-[#FAF9F6] text-[#111822] min-h-screen pb-24 lg:pb-16">
      <Helmet>
        <title>{ui.pageHeading} | Neevevara Private Limited</title>
        <meta name="description" content={ui.pageDescription} />
      </Helmet>

      {/* Compact Header */}
      <section className="bg-white border-b border-[#E2E8F0] py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0A2540] tracking-tight">
                {ui.pageHeading}
              </h1>
              <p className="text-sm sm:text-base text-[#475569] mt-2">
                {ui.pageDescription}
              </p>
            </div>

            {/* Two Clear Mode Tabs: DSR Rate Calculator & Plinth Area Calculator */}
            <div
              className="inline-flex bg-[#F1F5F9] p-1 rounded-lg border border-[#E2E8F0] self-start"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'dsr'}
                onClick={() => setActiveTab('dsr')}
                className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors ${
                  activeTab === 'dsr'
                    ? 'bg-[#0A2540] text-white shadow-2xs'
                    : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {ui.dsrTabLabel}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'plinth'}
                onClick={() => setActiveTab('plinth')}
                className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors ${
                  activeTab === 'plinth'
                    ? 'bg-[#0A2540] text-white shadow-2xs'
                    : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {ui.areaTabLabel}
              </button>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {configLoading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#64748B]">
            <FiLoader className="animate-spin" size={18} />
            <span>{ui.loadingMessage}</span>
          </div>
        ) : activeTab === 'plinth' ? (
          /* ── MODE 2: PLINTH AREA CALCULATOR (PAR) ── */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            <div className="lg:col-span-7 bg-white border border-[#D8D8D2] rounded-xl p-5 sm:p-8 space-y-6 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0A2540]">
                    {ui.areaSectionHeading}
                  </h2>
                </div>

                <div className="inline-flex bg-[#F1F5F9] p-1 rounded-lg border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => handleAreaUnitChange('sqft')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${
                      areaUnit === 'sqft' ? 'bg-white text-[#0A2540] shadow-2xs' : 'text-[#64748B]'
                    }`}
                  >
                    Sq. Ft.
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAreaUnitChange('sqm')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${
                      areaUnit === 'sqm' ? 'bg-white text-[#0A2540] shadow-2xs' : 'text-[#64748B]'
                    }`}
                  >
                    Sq. M.
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {ui.projectTypeLabel}
                  </label>
                  <select
                    value={selectedBuildingId}
                    onChange={(e) => setSelectedBuildingId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0A2540]"
                  >
                    {usingLivePar
                      ? parMeta.availableRates.map((r) => (
                          <option key={r._id} value={r._id}>
                            {r.title}
                          </option>
                        ))
                      : FALLBACK_PAR_BUILDING_TYPES.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {ui.locationLabel}
                  </label>
                  <select
                    value={selectedLocationId}
                    onChange={(e) => setSelectedLocationId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0A2540]"
                  >
                    {usingLivePar
                      ? parMeta.availableLocations.map((loc) => (
                          <option key={loc._id} value={loc._id}>
                            {loc.locationName}, {loc.state}
                          </option>
                        ))
                      : FALLBACK_PAR_LOCATIONS.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.name}
                          </option>
                        ))}
                  </select>
                </div>
              </div>

              {/* Floor-wise Plinth Area Inputs */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#334155]">
                    {ui.areaLabel} ({areaUnit === 'sqm' ? 'Sq. M.' : 'Sq. Ft.'})
                  </label>
                  <button
                    type="button"
                    onClick={handleAddFloor}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#07558F] hover:underline"
                  >
                    <FiPlus size={14} /> Add Floor
                  </button>
                </div>

                <div className="space-y-2.5">
                  {floors.map((floor) => (
                    <div
                      key={floor.id}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-3 bg-[#FAF9F6] border border-[#E2E8F0] rounded-lg"
                    >
                      <span className="text-sm font-medium text-[#0A2540]">{floor.name}</span>
                      <div className="flex items-center gap-2 ml-auto">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={floor.area}
                          onChange={(e) => handleFloorAreaChange(floor.id, e.target.value)}
                          placeholder={ui.areaPlaceholder}
                          className="w-28 px-3 py-1.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-right focus:outline-none focus:border-[#0A2540]"
                        />
                        <span className="text-xs text-[#64748B] w-12">
                          {areaUnit === 'sqm' ? 'Sq. M.' : 'Sq. Ft.'}
                        </span>
                        {floors.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveFloor(floor.id)}
                            aria-label={`Remove ${floor.name}`}
                            className="p-1 text-[#64748B] hover:text-red-600"
                          >
                            <FiTrash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Finish Quality */}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-2">
                  {ui.finishQualityLabel}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSpecQuality('standard')}
                    className={`p-3 rounded-lg border text-left text-xs transition-colors ${
                      specQuality === 'standard'
                        ? 'border-[#0A2540] bg-[#EFF6FF] text-[#0A2540] font-semibold'
                        : 'border-[#CBD5E1] bg-white text-[#475569]'
                    }`}
                  >
                    Standard Specification
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpecQuality('premium')}
                    className={`p-3 rounded-lg border text-left text-xs transition-colors ${
                      specQuality === 'premium'
                        ? 'border-[#0A2540] bg-[#EFF6FF] text-[#0A2540] font-semibold'
                        : 'border-[#CBD5E1] bg-white text-[#475569]'
                    }`}
                  >
                    Premium Finishes (+15%)
                  </button>
                </div>
              </div>
            </div>

            {/* Plinth Area Estimate Summary Card */}
            <div className="lg:col-span-5 bg-white border border-[#D8D8D2] rounded-xl p-6 sm:p-8 space-y-5 shadow-2xs lg:sticky lg:top-24">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                {ui.estimatedCostLabel}
              </div>

              {parCalculating ? (
                <div className="py-4 flex items-center gap-2 text-sm text-[#64748B]">
                  <FiLoader className="animate-spin" size={16} />
                  <span>Calculating...</span>
                </div>
              ) : plinthEstimate.min > 0 ? (
                <div className="space-y-2">
                  <div className="font-display text-3xl sm:text-4xl font-bold text-[#0A2540]">
                    {plinthEstimate.max > plinthEstimate.min
                      ? `${formatINR(plinthEstimate.min)} – ${formatINR(plinthEstimate.max)}`
                      : formatINR(plinthEstimate.min)}
                  </div>
                  <div className="text-xs text-[#64748B] space-y-0.5">
                    <div>
                      Total Plinth Area: {plinthEstimate.sqft.toLocaleString('en-IN')} Sq. Ft. ({plinthEstimate.sqm.toLocaleString('en-IN')} Sq. M.)
                    </div>
                    {plinthEstimate.rateLabel && <div>Effective Rate: {plinthEstimate.rateLabel}</div>}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#64748B]">Enter floor areas above to calculate an estimate.</p>
              )}

              <p className="text-xs text-[#64748B] leading-relaxed border-t border-[#E2E8F0] pt-4">
                {ui.areaDisclaimerText}
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleOpenQuoteRequest}
                  className="w-full py-3 bg-[#0A2540] hover:bg-[#073660] text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  {ui.requestQuoteLabel}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportPlinthCSV}
                    className="py-2 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-xs font-medium text-[#334155] rounded-lg inline-flex items-center justify-center gap-1.5"
                  >
                    <FiDownload size={13} /> Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="py-2 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-xs font-medium text-[#334155] rounded-lg inline-flex items-center justify-center gap-1.5"
                  >
                    <FiShare2 size={13} /> {copiedLink ? 'Copied!' : 'Share'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ── MODE 1: DSR RATE CALCULATOR ── */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left: Search, Filters & Work Items */}
            <div className="lg:col-span-8 space-y-5">
              {/* Compact Quick Templates (only if Admin has active templates) */}
              {quickTemplates.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#64748B] mr-1">
                    {ui.quickTemplatesHeading}:
                  </span>
                  {quickTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className="px-3 py-1.5 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-xs font-medium text-[#0A2540] rounded-lg transition-colors"
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              )}

              {/* Search & Compact Category Filters */}
              <div className="bg-white border border-[#D8D8D2] rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <FiSearch
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                      size={16}
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder={ui.searchPlaceholder}
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF9F6] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0A2540]"
                    />
                  </div>

                  <div className="inline-flex bg-[#F1F5F9] p-1 rounded-lg border border-[#E2E8F0] self-start sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => setUnitMode('metric')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                        unitMode === 'metric' ? 'bg-white text-[#0A2540] shadow-2xs' : 'text-[#64748B]'
                      }`}
                    >
                      Metric
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnitMode('imperial')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                        unitMode === 'imperial' ? 'bg-white text-[#0A2540] shadow-2xs' : 'text-[#64748B]'
                      }`}
                    >
                      Sq. Ft.
                    </button>
                  </div>
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      selectedCategory === 'ALL'
                        ? 'bg-[#0A2540] text-white'
                        : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] hover:text-[#0A2540]'
                    }`}
                  >
                    {ui.allCategoriesLabel}
                  </button>
                  {categoryPills.map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.key);
                        setCurrentPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        selectedCategory === cat.key
                          ? 'bg-[#0A2540] text-white'
                          : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] hover:text-[#0A2540]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {activeCategoryMeta?.description && (
                  <p className="text-xs text-[#64748B]">{activeCategoryMeta.description}</p>
                )}
              </div>

              {searchError && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-center gap-2">
                  <FiAlertCircle size={15} />
                  <span>{searchError}</span>
                </div>
              )}

              {/* Work Items List */}
              {isSearching ? (
                <div className="bg-white border border-[#D8D8D2] rounded-xl p-10 text-center text-sm text-[#64748B] flex items-center justify-center gap-2">
                  <FiLoader className="animate-spin" size={16} />
                  <span>{ui.loadingMessage}</span>
                </div>
              ) : dsrItems.length === 0 ? (
                <div className="bg-white border border-[#D8D8D2] rounded-xl p-10 text-center text-sm text-[#64748B]">
                  {ui.emptySearchMessage}
                </div>
              ) : (
                <div className="space-y-3">
                  {dsrItems.map((item) => {
                    const { min, max, unitLabel } = getItemRateBounds(item);
                    const inBasket = basket.find((b) => b.itemNo === item.itemNo);
                    const isExpanded = Boolean(expandedItems[item.itemNo]);
                    const localQty = itemQuantities[item.itemNo] ?? '1';
                    const previewCost = max * (parseFloat(localQty) || 1);

                    return (
                      <div
                        key={item._id || item.itemNo}
                        className="bg-white border border-[#D8D8D2] rounded-xl p-4 sm:p-5 space-y-3 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="space-y-1 flex-1 min-w-0">
                            <h3 className="font-display text-base font-bold text-[#0A2540] leading-snug">
                              {item.title}
                            </h3>
                            {item.desc && (
                              <p className="text-xs sm:text-sm text-[#475569] line-clamp-2">
                                {item.desc}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs">
                              <span className="font-semibold text-[#0A2540]">
                                {min !== max ? `${formatINR(min)} – ${formatINR(max)}` : formatINR(max)} / {unitLabel}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedItems((prev) => ({
                                    ...prev,
                                    [item.itemNo]: !prev[item.itemNo],
                                  }))
                                }
                                className="text-[#07558F] hover:underline font-medium inline-flex items-center gap-1"
                              >
                                <span>{isExpanded ? ui.hideDetailsButtonLabel : ui.detailsButtonLabel}</span>
                                {isExpanded ? <FiChevronUp size={13} /> : <FiChevronDown size={13} />}
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {inBasket ? (
                              <div className="inline-flex items-center border border-[#0A2540] rounded-lg overflow-hidden bg-[#F8FAFC]">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateBasketQty(item.itemNo, -1)}
                                  className="px-3 py-1.5 text-sm font-bold text-[#0A2540] hover:bg-[#E2E8F0]"
                                >
                                  −
                                </button>
                                <span className="px-3 py-1.5 text-xs font-semibold text-[#0A2540] bg-white">
                                  {inBasket.qty} {item.unit}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateBasketQty(item.itemNo, 1)}
                                  className="px-3 py-1.5 text-sm font-bold text-[#0A2540] hover:bg-[#E2E8F0]"
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center gap-1.5">
                                  <label className="text-xs text-[#64748B]">{ui.quantityLabel}:</label>
                                  <input
                                    type="number"
                                    min="0.1"
                                    step="any"
                                    value={localQty}
                                    onChange={(e) =>
                                      setItemQuantities((p) => ({ ...p, [item.itemNo]: e.target.value }))
                                    }
                                    className="w-20 px-2.5 py-1.5 text-sm bg-[#FAF9F6] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0A2540]"
                                  />
                                </div>
                                <div className="text-xs text-[#64748B] px-1">
                                  {ui.estimatedItemCostLabel}:{' '}
                                  <strong className="text-[#0A2540]">{formatINR(previewCost)}</strong>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleAddToBasket(item)}
                                  className="px-4 py-2 bg-[#0A2540] hover:bg-[#073660] text-white text-xs font-semibold rounded-lg transition-colors"
                                >
                                  {ui.addToEstimateLabel}
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="pt-3 border-t border-[#E2E8F0] text-xs text-[#475569] space-y-1 bg-[#FAF9F6] p-3 rounded-lg">
                            <div>
                              <strong>Item Code:</strong> {item.itemNo} • <strong>Category:</strong> {item.category}
                            </div>
                            {item.coverage && (
                              <div>
                                <strong>Coverage:</strong> {item.coverage}
                              </div>
                            )}
                            {item.typicalBrands && (
                              <div>
                                <strong>Reference Brands:</strong> {item.typicalBrands}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Simple Pagination if multiple pages */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3.5 py-1.5 bg-white border border-[#CBD5E1] rounded-lg text-xs font-semibold disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-[#64748B]">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3.5 py-1.5 bg-white border border-[#CBD5E1] rounded-lg text-xs font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            {/* Desktop Estimate Summary Panel */}
            <aside className="hidden lg:block lg:col-span-4 sticky top-24">
              <div className="bg-white border border-[#D8D8D2] rounded-xl p-6 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <h2 className="font-display text-lg font-bold text-[#0A2540]">
                    {ui.summaryHeading}
                  </h2>
                  {basket.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setBasket([])}
                      className="text-xs text-[#64748B] hover:text-red-600"
                    >
                      {ui.clearEstimateLabel}
                    </button>
                  )}
                </div>

                {basket.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-6 text-center leading-relaxed">
                    {ui.selectedItemsEmptyText}
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0] max-h-80 overflow-y-auto pr-1">
                    {basket.map((item) => {
                      const { min, max, unitLabel } = getItemRateBounds(item);
                      const subMin = min * item.qty;
                      const subMax = max * item.qty;
                      return (
                        <div key={item.itemNo} className="py-3 flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0A2540] truncate">{item.title}</div>
                            <div className="text-[#64748B] mt-0.5">
                              {item.qty} {unitLabel} × {formatINR(max)} ={' '}
                              <strong className="text-[#0A2540]">
                                {subMin !== subMax ? `${formatINR(subMin)} – ${formatINR(subMax)}` : formatINR(subMax)}
                              </strong>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveFromBasket(item.itemNo)}
                            aria-label={`Remove ${item.title}`}
                            className="text-[#64748B] hover:text-red-600 p-1"
                          >
                            <FiX size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-[#64748B]">{ui.totalLabel}</span>
                    <span className="font-display text-xl font-bold text-[#0A2540]">
                      {basket.length === 0
                        ? '₹0'
                        : basketTotals.min !== basketTotals.max
                        ? `${formatINR(basketTotals.min)} – ${formatINR(basketTotals.max)}`
                        : formatINR(basketTotals.max)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    {ui.dsrDisclaimerText}
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenQuoteRequest}
                    className="w-full py-3 bg-[#0A2540] hover:bg-[#073660] text-white text-sm font-semibold rounded-lg transition-colors"
                  >
                    {ui.requestQuoteLabel}
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={basket.length === 0}
                      onClick={handleExportDSRCSV}
                      className="py-2 bg-white border border-[#CBD5E1] hover:border-[#0A2540] disabled:opacity-40 text-xs font-medium text-[#334155] rounded-lg inline-flex items-center justify-center gap-1.5"
                    >
                      <FiDownload size={13} /> Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="py-2 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-xs font-medium text-[#334155] rounded-lg inline-flex items-center justify-center gap-1.5"
                    >
                      <FiShare2 size={13} /> {copiedLink ? 'Copied!' : 'Share'}
                    </button>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Mobile Compact Sticky Bottom Estimate Bar */}
      {activeTab === 'dsr' && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#CBD5E1] shadow-lg px-4 py-3">
          {mobileSummaryOpen && (
            <div className="mb-3 pb-3 border-b border-[#E2E8F0] max-h-60 overflow-y-auto space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0A2540]">{ui.summaryHeading}</span>
                {basket.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBasket([])}
                    className="text-xs text-red-600 font-medium"
                  >
                    {ui.clearEstimateLabel}
                  </button>
                )}
              </div>
              {basket.length === 0 ? (
                <p className="text-xs text-[#64748B]">{ui.selectedItemsEmptyText}</p>
              ) : (
                basket.map((item) => {
                  const { max, unitLabel } = getItemRateBounds(item);
                  return (
                    <div key={item.itemNo} className="flex items-center justify-between text-xs gap-2 py-1">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0A2540] truncate">{item.title}</div>
                        <div className="text-[#64748B]">
                          {item.qty} {unitLabel} • {formatINR(max * item.qty)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFromBasket(item.itemNo)}
                        className="text-red-600 p-1"
                      >
                        <FiX size={15} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileSummaryOpen((o) => !o)}
              className="text-left"
            >
              <div className="text-[11px] text-[#64748B] flex items-center gap-1">
                <span>{ui.totalLabel} ({basket.length})</span>
                {mobileSummaryOpen ? <FiChevronDown size={13} /> : <FiChevronUp size={13} />}
              </div>
              <div className="font-display text-base font-bold text-[#0A2540]">
                {basket.length === 0 ? '₹0' : formatINR(basketTotals.max)}
              </div>
            </button>

            <button
              type="button"
              onClick={handleOpenQuoteRequest}
              className="px-5 py-2.5 bg-[#0A2540] text-white text-xs font-semibold rounded-lg shrink-0"
            >
              {ui.requestQuoteLabel}
            </button>
          </div>
        </div>
      )}

      {/* Quotation Request Modal (when DSR estimator is active on backend) */}
      {quoteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
              <h3 className="font-display text-lg font-bold text-[#0A2540]">
                {ui.requestQuoteLabel}
              </h3>
              <button type="button" onClick={() => setQuoteModalOpen(false)}>
                <FiX size={18} />
              </button>
            </div>

            {quoteSuccess ? (
              <div className="py-6 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <FiCheck size={24} />
                </div>
                <p className="text-sm text-[#334155]">{quoteSuccess}</p>
                <button
                  type="button"
                  onClick={() => setQuoteModalOpen(false)}
                  className="px-5 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-lg"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleQuotationSubmit} className="space-y-3 text-sm">
                {quoteError && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                    {quoteError}
                  </div>
                )}
                <input
                  type="text"
                  required
                  value={quoteForm.name}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Your full name *"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg"
                />
                <input
                  type="email"
                  required
                  value={quoteForm.email}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="Email address *"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg"
                />
                <input
                  type="tel"
                  required
                  value={quoteForm.phone}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Phone number *"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg"
                />
                <input
                  type="text"
                  value={quoteForm.location}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, location: e.target.value }))}
                  placeholder="City or PIN code (Optional)"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg"
                />
                <textarea
                  rows={2}
                  value={quoteForm.notes}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Brief project notes (Optional)"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg"
                />
                <button
                  type="submit"
                  disabled={quoteSubmitting}
                  className="w-full py-2.5 bg-[#0A2540] text-white font-semibold rounded-lg disabled:opacity-50"
                >
                  {quoteSubmitting ? 'Submitting...' : 'Submit Quote Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
