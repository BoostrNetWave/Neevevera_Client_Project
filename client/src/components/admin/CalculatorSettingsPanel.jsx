import { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';

const UI_FIELD_GROUPS = [
  {
    title: 'Header & Tabs',
    fields: [
      { key: 'pageHeading', label: 'Page Heading' },
      { key: 'pageDescription', label: 'Description Below Heading', multiline: true },
      { key: 'dsrTabLabel', label: 'Item-Wise Calculator Tab Name' },
      { key: 'areaTabLabel', label: 'Plinth Area Calculator Tab Name' },
    ],
  },
  {
    title: 'Plinth Area Calculator Labels',
    fields: [
      { key: 'areaSectionHeading', label: 'Section Heading' },
      { key: 'projectTypeLabel', label: 'Building / Project Type Label' },
      { key: 'areaLabel', label: 'Floor Area Input Label' },
      { key: 'areaPlaceholder', label: 'Area Placeholder' },
      { key: 'unitLabel', label: 'Unit Label' },
      { key: 'locationLabel', label: 'Location Label' },
      { key: 'finishQualityLabel', label: 'Finish Quality Label' },
      { key: 'estimatedCostLabel', label: 'Estimated Cost Heading' },
      { key: 'areaDisclaimerText', label: 'Plinth Area Explanatory Disclaimer', multiline: true },
    ],
  },
  {
    title: 'Item-Wise Calculator & Summary Labels',
    fields: [
      { key: 'workItemsSectionHeading', label: 'Section Heading' },
      { key: 'searchPlaceholder', label: 'Search Placeholder' },
      { key: 'allCategoriesLabel', label: 'All Categories Label' },
      { key: 'quantityLabel', label: 'Quantity Label' },
      { key: 'estimatedItemCostLabel', label: 'Item Estimated Cost Label' },
      { key: 'addToEstimateLabel', label: 'Add Button Label' },
      { key: 'detailsButtonLabel', label: 'Details Button Label' },
      { key: 'hideDetailsButtonLabel', label: 'Hide Details Button Label' },
      { key: 'rateSourcePrefix', label: 'Rate Source Prefix' },
      { key: 'quickTemplatesHeading', label: 'Quick Templates Label' },
      { key: 'summaryHeading', label: 'Summary Heading' },
      { key: 'totalLabel', label: 'Total Cost Label' },
      { key: 'requestQuoteLabel', label: 'Request Quote Button Text' },
      { key: 'clearEstimateLabel', label: 'Clear All Button Text' },
      { key: 'selectedItemsEmptyText', label: 'Empty Estimate Message', multiline: true },
      { key: 'emptySearchMessage', label: 'No Search Results Message', multiline: true },
      { key: 'loadingMessage', label: 'Loading Message' },
      { key: 'errorMessage', label: 'Error Message' },
      { key: 'quotationSuccessMessage', label: 'Quote Success Message', multiline: true },
      { key: 'dsrDisclaimerText', label: 'Work Items Disclaimer', multiline: true },
    ],
  },
];

const CalculatorSettingsPanel = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const [meta, setMeta] = useState({
    rateSource: 'Standard Construction Rate Schedule',
    rateVersion: 'Standard Edition',
    effectiveDate: '',
    disclaimerText: '',
    taxNotice: '',
  });
  const [uiContent, setUiContent] = useState({});
  const [categories, setCategories] = useState([]);
  const [templates, setTemplates] = useState([]);

  // Plinth Area Calculator rates/settings quick management
  const [parSettings, setParSettings] = useState(null);
  const [parRates, setParRates] = useState([]);
  const [parLocations, setParLocations] = useState([]);
  const [newParRate, setNewParRate] = useState({ code: '', category: 'Residential', title: '', structuralSystem: 'RCC Framed Structure', baseRate: '', unit: 'sqm', sourceReference: 'Standard Edition' });

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      try {
        const [dsrRes, parSettRes, parRateRes, parLocRes] = await Promise.all([
          adminApi.get('/dsr/admin/settings'),
          adminApi.get('/par/settings').catch(() => null),
          adminApi.get('/par/rates').catch(() => null),
          adminApi.get('/par/locations').catch(() => null),
        ]);
        if (!active) return;

        const d = dsrRes.data?.data || {};
        setMeta({
          rateSource: d.rateSource || 'Standard Construction Rate Schedule',
          rateVersion: d.rateVersion || 'Standard Edition',
          effectiveDate: d.effectiveDate ? String(d.effectiveDate).slice(0, 10) : '',
          disclaimerText: d.disclaimerText || '',
          taxNotice: d.taxNotice || '',
        });
        setUiContent(d.uiContent || {});
        setCategories(Array.isArray(d.categorySettings) ? d.categorySettings : []);
        setTemplates(Array.isArray(d.quickTemplates) ? d.quickTemplates : []);

        if (parSettRes?.data?.data) setParSettings(parSettRes.data.data);
        if (parRateRes?.data?.data) setParRates(parRateRes.data.data);
        if (parLocRes?.data?.data) setParLocations(parLocRes.data.data);
      } catch (err) {
        if (active) {
          setBanner({
            type: 'error',
            text: err?.response?.data?.error || 'Unable to load calculator settings.',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAll();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      await adminApi.put('/dsr/admin/settings', {
        ...meta,
        uiContent,
        categorySettings: categories,
        quickTemplates: templates,
      });
      if (parSettings) {
        await adminApi.put('/par/settings', {
          isEnabled: Boolean(parSettings.isEnabled),
          activeEdition: parSettings.activeEdition,
          customerDisclaimer: uiContent.areaDisclaimerText || parSettings.customerDisclaimer,
        }).catch(() => {});
      }
      setBanner({ type: 'success', text: 'Calculator settings and templates saved.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.error || 'Failed to save calculator settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const addTemplate = () => {
    setTemplates((prev) => [
      ...prev,
      {
        id: `tpl-${Date.now()}`,
        name: 'New Estimate Template',
        description: '',
        isActive: true,
        items: [{ itemNo: '', quantity: 10 }],
      },
    ]);
  };

  const addCategory = () => {
    setCategories((prev) => [
      ...prev,
      { key: `Category ${prev.length + 1}`, label: `Category ${prev.length + 1}`, description: '', isActive: true },
    ]);
  };

  const handleCreateParRate = async (e) => {
    e.preventDefault();
    if (!newParRate.code.trim() || !newParRate.title.trim() || !newParRate.baseRate) return;
    try {
      const res = await adminApi.post('/par/rates', {
        ...newParRate,
        baseRate: Number(newParRate.baseRate),
        isVerified: true,
        isActive: true,
      });
      if (res.data?.data) {
        setParRates((prev) => [...prev, res.data.data]);
        setNewParRate({ code: '', category: 'Residential', title: '', structuralSystem: 'RCC Framed Structure', baseRate: '', unit: 'sqm', sourceReference: 'Standard Edition' });
        setBanner({ type: 'success', text: 'Area project type rate added.' });
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || 'Unable to add Area rate.' });
    }
  };

  const handleToggleParRate = async (rate) => {
    try {
      const res = await adminApi.put(`/par/rates/${rate._id}`, { isActive: !rate.isActive });
      if (res.data?.data) {
        setParRates((prev) => prev.map((r) => (r._id === rate._id ? res.data.data : r)));
      }
    } catch {
      setBanner({ type: 'error', text: 'Unable to update Area rate.' });
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-soft-grey">Loading Calculator Settings...</div>;
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0A2540]">Calculator Settings &amp; Content</h2>
          <p className="text-xs text-[#64748B]">
            Customize all headings, labels, messages, categories, rate source notes, and quick templates on the Cost Calculator page.
          </p>
        </div>
        <a
          href="/estimate"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs hover:bg-[#EFF6FF]"
        >
          Preview Live Calculator ↗
        </a>
      </div>

      {banner.text && (
        <div
          className={`p-3 rounded-xs border text-sm ${
            banner.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Approved Rate Source & Dates */}
        <section className="bg-white border border-[#E2E8F0] rounded-sm p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0A2540] border-b border-[#E2E8F0] pb-2">
            Approved Rate Source &amp; Applicability
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Approved Rate Source</label>
              <input
                type="text"
                value={meta.rateSource}
                onChange={(e) => setMeta((p) => ({ ...p, rateSource: e.target.value }))}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Rate Version / Edition</label>
              <input
                type="text"
                value={meta.rateVersion}
                onChange={(e) => setMeta((p) => ({ ...p, rateVersion: e.target.value }))}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Applicable Rate Date</label>
              <input
                type="date"
                value={meta.effectiveDate}
                onChange={(e) => setMeta((p) => ({ ...p, effectiveDate: e.target.value }))}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-xs"
              />
            </div>
          </div>

          {parSettings && (
            <label className="flex items-center gap-2.5 text-xs text-[#334155] pt-2">
              <input
                type="checkbox"
                checked={Boolean(parSettings.isEnabled)}
                onChange={(e) => setParSettings((p) => ({ ...p, isEnabled: e.target.checked }))}
              />
              <span>Enable live backend rate engine for Plinth Area Calculator</span>
            </label>
          )}
        </section>

        {/* UI Text Field Groups */}
        {UI_FIELD_GROUPS.map((grp) => (
          <section key={grp.title} className="bg-white border border-[#E2E8F0] rounded-sm p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#0A2540] border-b border-[#E2E8F0] pb-2">
              {grp.title}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {grp.fields.map((f) => (
                <div key={f.key} className={f.multiline ? 'md:col-span-2' : ''}>
                  <label className="block font-semibold text-[#334155] mb-1">{f.label}</label>
                  {f.multiline ? (
                    <textarea
                      rows={2}
                      value={uiContent[f.key] || ''}
                      onChange={(e) => setUiContent((p) => ({ ...p, [f.key]: e.target.value }))}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-xs"
                    />
                  ) : (
                    <input
                      type="text"
                      value={uiContent[f.key] || ''}
                      onChange={(e) => setUiContent((p) => ({ ...p, [f.key]: e.target.value }))}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-xs"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}

        {/* Category Names & Visibility */}
        <section className="bg-white border border-[#E2E8F0] rounded-sm p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
            <h3 className="font-display text-sm font-bold text-[#0A2540]">Category Display Settings</h3>
            <button
              type="button"
              onClick={addCategory}
              className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
            >
              + Add Category
            </button>
          </div>
          <div className="space-y-2.5 text-xs">
            {categories.map((cat, idx) => (
              <div key={cat.key + idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-[#FAF9F6] p-3 border border-[#E2E8F0] rounded-xs">
                <input
                  type="text"
                  value={cat.key}
                  onChange={(e) =>
                    setCategories((prev) => prev.map((c, i) => (i === idx ? { ...c, key: e.target.value } : c)))
                  }
                  placeholder="Category key"
                  className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-[#CBD5E1] rounded-xs"
                />
                <input
                  type="text"
                  value={cat.label}
                  onChange={(e) =>
                    setCategories((prev) => prev.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c)))
                  }
                  placeholder="Display name"
                  className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-[#CBD5E1] rounded-xs"
                />
                <input
                  type="text"
                  value={cat.description || ''}
                  onChange={(e) =>
                    setCategories((prev) => prev.map((c, i) => (i === idx ? { ...c, description: e.target.value } : c)))
                  }
                  placeholder="Short description"
                  className="sm:col-span-4 px-2.5 py-1.5 bg-white border border-[#CBD5E1] rounded-xs"
                />
                <label className="sm:col-span-2 flex items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={cat.isActive !== false}
                    onChange={(e) =>
                      setCategories((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, isActive: e.target.checked } : c))
                      )
                    }
                  />
                  <span>Visible</span>
                </label>
              </div>
            ))}
          </div>
        </section>

        {/* Quick Estimate Templates */}
        <section className="bg-white border border-[#E2E8F0] rounded-sm p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
            <h3 className="font-display text-sm font-bold text-[#0A2540]">Quick Estimate Templates</h3>
            <button
              type="button"
              onClick={addTemplate}
              className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
            >
              + Add Template
            </button>
          </div>

          <div className="space-y-3 text-xs">
            {templates.map((tpl, idx) => (
              <div key={tpl.id} className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                  <input
                    type="text"
                    value={tpl.name}
                    onChange={(e) =>
                      setTemplates((prev) => prev.map((t, i) => (i === idx ? { ...t, name: e.target.value } : t)))
                    }
                    placeholder="Template name"
                    className="sm:col-span-5 px-2.5 py-1.5 bg-white border border-[#CBD5E1] rounded-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={tpl.description || ''}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, description: e.target.value } : t))
                      )
                    }
                    placeholder="Short description"
                    className="sm:col-span-4 px-2.5 py-1.5 bg-white border border-[#CBD5E1] rounded-xs"
                  />
                  <label className="sm:col-span-2 flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={tpl.isActive !== false}
                      onChange={(e) =>
                        setTemplates((prev) =>
                          prev.map((t, i) => (i === idx ? { ...t, isActive: e.target.checked } : t))
                        )
                      }
                    />
                    <span>Active</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setTemplates((prev) => prev.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 text-red-600 hover:underline text-right"
                  >
                    Remove
                  </button>
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">
                    Items (format: itemNo:quantity, separated by commas — e.g. 13.80.1:350, 13.43.1:350)
                  </label>
                  <input
                    type="text"
                    value={(tpl.items || []).map((it) => `${it.itemNo}:${it.quantity}`).join(', ')}
                    onChange={(e) => {
                      const parsed = e.target.value
                        .split(',')
                        .map((part) => {
                          const [itemNo, qtyStr] = part.split(':').map((s) => s.trim());
                          if (!itemNo) return null;
                          return { itemNo, quantity: Math.max(1, Number(qtyStr) || 1) };
                        })
                        .filter(Boolean);
                      setTemplates((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, items: parsed } : t))
                      );
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#CBD5E1] rounded-xs font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-[#0A2540] hover:bg-[#073660] text-white text-sm font-semibold rounded-xs disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Calculator Settings'}
          </button>
        </div>
      </form>

      {/* Area / Plinth Rates Library Quick Management */}
      <section className="bg-white border border-[#E2E8F0] rounded-sm p-5 space-y-4">
        <div className="border-b border-[#E2E8F0] pb-2">
          <h3 className="font-display text-sm font-bold text-[#0A2540]">Plinth Area Calculator Rates</h3>
          <p className="text-xs text-[#64748B]">
            Project types ({parRates.length}) and locations ({parLocations.length}) used when live plinth area calculation is enabled.
          </p>
        </div>

        <form onSubmit={handleCreateParRate} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs">
          <input
            type="text"
            placeholder="Code (e.g. AREA-1.1)"
            value={newParRate.code}
            onChange={(e) => setNewParRate((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
            className="sm:col-span-2 px-2.5 py-2 border border-[#CBD5E1] rounded-xs"
          />
          <input
            type="text"
            placeholder="Project Type Title"
            value={newParRate.title}
            onChange={(e) => setNewParRate((p) => ({ ...p, title: e.target.value }))}
            className="sm:col-span-4 px-2.5 py-2 border border-[#CBD5E1] rounded-xs"
          />
          <input
            type="number"
            placeholder="Base Rate (INR/sqm)"
            value={newParRate.baseRate}
            onChange={(e) => setNewParRate((p) => ({ ...p, baseRate: e.target.value }))}
            className="sm:col-span-3 px-2.5 py-2 border border-[#CBD5E1] rounded-xs"
          />
          <button
            type="submit"
            className="sm:col-span-3 py-2 px-3 bg-[#0A2540] text-white font-semibold rounded-xs"
          >
            + Add Area Project Type
          </button>
        </form>

        {parRates.length > 0 && (
          <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xs text-xs">
            {parRates.map((r) => (
              <div key={r._id} className="p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#0A2540]">{r.title} ({r.code})</div>
                  <div className="text-[#64748B]">₹{r.baseRate} / {r.unit} • {r.sourceReference}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleParRate(r)}
                  className="px-3 py-1 bg-white border border-[#CBD5E1] rounded-xs font-medium"
                >
                  {r.isActive ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default CalculatorSettingsPanel;
