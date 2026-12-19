import { useState, useEffect } from 'react';
import adminApi from '../../utils/adminApi';
import MediaLibrary from '../../components/admin/MediaLibrary';
import { useCompanyInfo } from '../../context/CompanyContextStore';
import { COMPANY_INFO } from '../../utils/companyInfo';

const API = '';

// ── Helpers ────────────────────────────────────────────────────

// Repeatable plain-string list (Values)
const StringListEditor = ({ label, items, onChange }) => {
  const add    = () => onChange([...items, '']);
  const update = (i, v) => { const n = [...items]; n[i] = v; onChange(n); };
  const remove = (i)    => onChange(items.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold uppercase tracking-wider text-graphite font-display">{label}</label>
        <button type="button" onClick={add}
          className="text-[10px] font-bold uppercase tracking-wider text-brand-blue border border-brand-blue/30 px-2 py-1 rounded-sm hover:bg-brand-blue/5 transition-colors font-display flex items-center gap-1">
          <span className="material-symbols-outlined text-[13px]">add</span> Add
        </button>
      </div>
      {items.length === 0 && (
        <p className="text-xs text-soft-grey italic">No entries yet. Click Add to begin.</p>
      )}
      {items.map((val, i) => (
        <div key={i} className="flex items-center gap-2">
          <input value={val} onChange={e => update(i, e.target.value)}
            className="flex-1 px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue focus:ring-1 focus:ring-brand-blue transition-colors"
            placeholder={`${label} item`} />
          <button type="button" onClick={() => remove(i)}
            className="text-soft-grey hover:text-red-500 transition-colors">
            <span className="material-symbols-outlined text-[18px]">remove_circle</span>
          </button>
        </div>
      ))}
    </div>
  );
};

// Repeatable object list (Certifications, Awards) with optional image via MediaPicker
const ObjectListEditor = ({ label, items, fields, onChange }) => {
  const [pickerOpen, setPickerOpen] = useState(null); // index whose image is being picked

  const add    = () => onChange([...items, Object.fromEntries(fields.map(f => [f.key, '']))]);
  const remove = (i) => onChange(items.filter((_, idx) => idx !== i));
  const update = (i, key, val) => {
    const next = [...items];
    next[i] = { ...next[i], [key]: val };
    onChange(next);
  };
  const pickImage = (i, asset) => {
    update(i, 'imageUrl', asset.url);
    setPickerOpen(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold uppercase tracking-wider text-graphite font-display">{label}</label>
        <button type="button" onClick={add}
          className="text-[10px] font-bold uppercase tracking-wider text-brand-blue border border-brand-blue/30 px-2 py-1 rounded-sm hover:bg-brand-blue/5 transition-colors font-display flex items-center gap-1">
          <span className="material-symbols-outlined text-[13px]">add</span> Add
        </button>
      </div>
      {items.length === 0 && (
        <p className="text-xs text-soft-grey italic">No entries yet.</p>
      )}
      {items.map((item, i) => (
        <div key={i} className="border border-border-neutral rounded-sm p-4 space-y-3 bg-surface-white relative">
          <button type="button" onClick={() => remove(i)}
            className="absolute top-3 right-3 text-soft-grey hover:text-red-500 transition-colors">
            <span className="material-symbols-outlined text-[18px]">remove_circle</span>
          </button>
          {fields.map(f => f.key !== 'imageUrl' && (
            <div key={f.key} className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-soft-grey font-display">{f.label}</label>
              <input value={item[f.key] || ''} onChange={e => update(i, f.key, e.target.value)}
                type={f.type || 'text'}
                className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue focus:ring-1 focus:ring-brand-blue transition-colors"
                placeholder={f.placeholder || ''} />
            </div>
          ))}
          {/* Image field via MediaPicker */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-soft-grey font-display">Image (optional)</label>
            {item.imageUrl ? (
              <div className="flex items-center gap-3">
                <img src={item.imageUrl} alt="Selected" className="w-12 h-12 object-cover rounded-sm border border-border-neutral" />
                <button type="button" onClick={() => setPickerOpen(i)}
                  className="text-xs text-brand-blue hover:underline font-display font-bold">Change</button>
                <button type="button" onClick={() => update(i, 'imageUrl', '')}
                  className="text-xs text-soft-grey hover:text-red-500 transition-colors font-display">Remove</button>
              </div>
            ) : (
              <button type="button" onClick={() => setPickerOpen(i)}
                className="text-[10px] font-bold uppercase tracking-wider text-soft-grey border border-border-neutral px-3 py-1.5 rounded-sm hover:border-brand-blue hover:text-brand-blue transition-colors font-display flex items-center gap-1">
                <span className="material-symbols-outlined text-[13px]">add_photo_alternate</span> Select Image
              </button>
            )}
          </div>

          {/* Inline MediaPicker overlay */}
          {pickerOpen === i && (
            <div className="fixed inset-0 z-50 bg-graphite/60 flex items-center justify-center p-6">
              <div className="bg-white rounded-sm w-full max-w-4xl h-[70vh] flex flex-col overflow-hidden border border-border-neutral">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-neutral">
                  <h3 className="font-display font-bold text-sm uppercase tracking-wider text-graphite">Select Image</h3>
                  <button type="button" onClick={() => setPickerOpen(null)}
                    className="text-soft-grey hover:text-graphite transition-colors">
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>
                <div className="flex-1 min-h-0">
                  <MediaLibrary mode="select" onSelect={asset => pickImage(i, asset)} imageContext="serviceImage" />
                </div>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const EMPTY_COMPANY = {
  name: 'Neevevara Private Limited',
  shortName: 'NEEVEVARA',
  tagline: '',
  logoLight: '',
  logoDark: '',
  headquarters: 'Bhubaneswar Corporate Office',
  address: '2nd Floor, Snowdrop Building, Plot No. 4, Jharpada, Cuttack Road',
  city: 'Bhubaneswar',
  state: 'Odisha',
  pinCode: '751006',
  phone: '+91 8596911655',
  phones: ['+91 8596911655', '0674-4110763'],
  email: 'info@neevevara.com',
  secondaryEmail: '',
  whatsappNumber: '918596911655',
  website: 'https://www.neevevara.com',
  websiteLabel: 'www.neevevara.com',
  supportHours: 'Monday – Saturday, 9:00 AM – 6:30 PM IST',
  mapEmbedUrl: '',
  directionsUrl: '',
  footerDescription: '',
  copyrightText: '',
  social: {
    linkedin: '',
    instagram: '',
    facebook: '',
    youtube: '',
    twitter: '',
  },
  branches: COMPANY_INFO.branches.map((b) => ({
    id: b.id,
    badge: b.badge,
    title: b.title,
    fullAddress: b.fullAddress,
    description: b.description || '',
    email: b.email || '',
    directionsUrl: b.directionsUrl || '',
    phones: (b.phones || []).map((p) => ({ label: p.label || 'Phone', value: p.value || '' })),
  })),
  overview: '', mission: '', vision: '', history: '',
  values: [], certifications: [], awards: [],
};

// ── Main Component ─────────────────────────────────────────────
const AdminCompany = () => {
  const { refreshCompany } = useCompanyInfo();
  const [loading,     setLoading]     = useState(true);
  const [saving,      setSaving]      = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [apiError,    setApiError]    = useState('');
  const [logoPicker,  setLogoPicker]  = useState(false);

  const [form, setForm] = useState(EMPTY_COMPANY);

  // ── Load ───────────────────────────────────────────────────
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await adminApi.get(`${API}/company`);
        if (!active) return;
        const d = res.data.data || {};
        setForm({
          name: d.name || EMPTY_COMPANY.name,
          shortName: d.shortName || EMPTY_COMPANY.shortName,
          tagline: d.tagline || '',
          logoLight: d.logoLight || '',
          logoDark: d.logoDark || '',
          headquarters: d.headquarters || EMPTY_COMPANY.headquarters,
          address: d.address || EMPTY_COMPANY.address,
          city: d.city || EMPTY_COMPANY.city,
          state: d.state || EMPTY_COMPANY.state,
          pinCode: d.pinCode || EMPTY_COMPANY.pinCode,
          phone: d.phone || EMPTY_COMPANY.phone,
          phones: Array.isArray(d.phones) && d.phones.length > 0 ? d.phones : [d.phone || EMPTY_COMPANY.phone],
          email: d.email || EMPTY_COMPANY.email,
          secondaryEmail: d.secondaryEmail || '',
          whatsappNumber: d.whatsappNumber || EMPTY_COMPANY.whatsappNumber,
          website: d.website || EMPTY_COMPANY.website,
          websiteLabel: d.websiteLabel || EMPTY_COMPANY.websiteLabel,
          supportHours: d.supportHours || EMPTY_COMPANY.supportHours,
          mapEmbedUrl: d.mapEmbedUrl || '',
          directionsUrl: d.directionsUrl || '',
          footerDescription: d.footerDescription || '',
          copyrightText: d.copyrightText || '',
          social: {
            linkedin: d.social?.linkedin || '',
            instagram: d.social?.instagram || '',
            facebook: d.social?.facebook || '',
            youtube: d.social?.youtube || '',
            twitter: d.social?.twitter || '',
          },
          branches:
            Array.isArray(d.branches) && d.branches.length > 0
              ? d.branches.map((b) => ({
                  id: b.id || '',
                  badge: b.badge || '',
                  title: b.title || '',
                  fullAddress: b.fullAddress || '',
                  description: b.description || '',
                  email: b.email || '',
                  directionsUrl: b.directionsUrl || '',
                  phones: Array.isArray(b.phones)
                    ? b.phones.map((p) => ({ label: p.label || 'Phone', value: p.value || '' }))
                    : [],
                }))
              : EMPTY_COMPANY.branches,
          overview:       d.overview       || '',
          mission:        d.mission        || '',
          vision:         d.vision         || '',
          history:        d.history        || '',
          values:         (d.values || []).map(v => typeof v === 'string' ? v : (v.title || '')),
          certifications: d.certifications || [],
          awards:         d.awards         || [],
        });
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 404) {
          setForm(EMPTY_COMPANY);
        } else {
          setApiError('Failed to load company information. Please refresh.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  // ── Save ───────────────────────────────────────────────────
  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    setApiError('');
    try {
      const cleanedPhones = (form.phones || []).map((p) => String(p || '').trim()).filter(Boolean);
      const payload = {
        ...form,
        phones: cleanedPhones,
        phone: cleanedPhones[0] || form.phone || '',
        values: form.values.filter(v => v.trim()).map(v =>
          typeof v === 'string' ? { title: v, description: '' } : v
        ),
      };
      await adminApi.put(`${API}/company`, payload);
      await refreshCompany();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Save failed. Please try again.';
      setApiError(msg);
    } finally {
      setSaving(false);
    }
  };

  const set = (field, val) => setForm(prev => ({ ...prev, [field]: val }));
  const setSocial = (key, val) =>
    setForm(prev => ({ ...prev, social: { ...(prev.social || {}), [key]: val } }));
  const updateBranch = (idx, patch) =>
    setForm(prev => ({
      ...prev,
      branches: (prev.branches || []).map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  const addBranch = () =>
    setForm(prev => ({
      ...prev,
      branches: [
        ...(prev.branches || []),
        {
          id: `branch-${Date.now()}`,
          badge: 'REGIONAL OFFICE',
          title: '',
          fullAddress: '',
          description: '',
          email: '',
          directionsUrl: '',
          phones: [{ label: 'Phone', value: '' }],
        },
      ],
    }));
  const removeBranch = (idx) =>
    setForm(prev => ({
      ...prev,
      branches: (prev.branches || []).filter((_, i) => i !== idx),
    }));

  // ── Render ─────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 text-soft-grey gap-2 text-sm">
        <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
        Loading company information...
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full pb-24">

      {/* Header */}
      <div className="flex items-end justify-between border-b border-border-neutral pb-5">
        <div>
          <h1 className="font-display text-xl font-bold text-graphite uppercase tracking-tight">
            Company Information
          </h1>
          <p className="text-sm text-soft-grey mt-1">
            Corporate identity displayed across the public website.
          </p>
        </div>
      </div>

      {apiError && (
        <div className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-sm text-sm text-red-700">
          <span className="material-symbols-outlined text-[18px]">error</span>
          {apiError}
        </div>
      )}

      <form onSubmit={handleSave} className="flex flex-col gap-8 max-w-4xl">

        {/* Brand, Logo & Footer */}
        <section className="bg-white border border-border-neutral rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border-neutral bg-surface-warm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-graphite font-display">Brand, Logo &amp; Footer</h2>
          </div>
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Company Name</label>
                <input value={form.name} onChange={e => set('name', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                  placeholder="Neevevara Private Limited" />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Short Brand Label</label>
                <input value={form.shortName} onChange={e => set('shortName', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                  placeholder="NEEVEVARA" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Company Logo (Optional Override)</label>
              <div className="flex flex-wrap items-center gap-3">
                {form.logoLight && (
                  <img src={form.logoLight} alt="Company Logo" className="h-12 w-auto object-contain border border-border-neutral rounded-sm p-1 bg-white" />
                )}
                <button type="button" onClick={() => setLogoPicker(true)}
                  className="px-3.5 py-2 bg-surface-warm border border-border-neutral rounded-sm text-xs font-semibold text-graphite hover:border-brand-blue">
                  {form.logoLight ? 'Change Logo' : 'Upload / Select Logo'}
                </button>
                {form.logoLight && (
                  <button type="button" onClick={() => set('logoLight', '')}
                    className="text-xs text-red-600 hover:underline">
                    Reset to Default Logo
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Footer Description</label>
              <textarea value={form.footerDescription} onChange={e => set('footerDescription', e.target.value)} rows={2}
                className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                placeholder="Short company description shown in website footer..." />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Copyright Text</label>
              <input value={form.copyrightText} onChange={e => set('copyrightText', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                placeholder="© Neevevara Private Limited. All rights reserved." />
            </div>
          </div>
        </section>

        {/* Contact, Address, Maps & Hours */}
        <section className="bg-white border border-border-neutral rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border-neutral bg-surface-warm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-graphite font-display">Office Address, Contact &amp; Maps</h2>
          </div>
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Office Title</label>
                <input value={form.headquarters} onChange={e => set('headquarters', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Business / Call Hours</label>
                <input value={form.supportHours} onChange={e => set('supportHours', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                  placeholder="Monday – Saturday, 9:00 AM – 6:30 PM IST" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Street / Office Address</label>
              <input value={form.address} onChange={e => set('address', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">City</label>
                <input value={form.city} onChange={e => set('city', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">State</label>
                <input value={form.state} onChange={e => set('state', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">PIN Code</label>
                <input value={form.pinCode} onChange={e => set('pinCode', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue" />
              </div>
            </div>

            <StringListEditor label="Phone Numbers" items={form.phones} onChange={v => set('phones', v)} />

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">
                WhatsApp Business Number (with country code, digits only)
              </label>
              <input
                value={form.whatsappNumber}
                onChange={e => set('whatsappNumber', e.target.value.replace(/\D/g, ''))}
                className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                placeholder="918596911655"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Primary Email</label>
                <input type="email" value={form.email} onChange={e => set('email', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Secondary Email (Optional)</label>
                <input type="email" value={form.secondaryEmail} onChange={e => set('secondaryEmail', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Google Maps Embed URL</label>
                <input type="url" value={form.mapEmbedUrl} onChange={e => set('mapEmbedUrl', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                  placeholder="https://www.google.com/maps?...&output=embed" />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">Google Maps Directions Link</label>
                <input type="url" value={form.directionsUrl} onChange={e => set('directionsUrl', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                  placeholder="https://www.google.com/maps/dir/..." />
              </div>
            </div>
          </div>
        </section>

        {/* Regional & Branch Offices */}
        <section className="bg-white border border-border-neutral rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border-neutral bg-surface-warm flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-graphite font-display">Regional &amp; Branch Offices</h2>
              <p className="text-[11px] text-soft-grey mt-0.5">Branch addresses, phone numbers, and emails displayed in Footer, About, and Contact pages.</p>
            </div>
            <button
              type="button"
              onClick={addBranch}
              className="px-3 py-1.5 bg-brand-blue text-white text-xs font-bold rounded-sm hover:bg-brand-blue-hover shrink-0"
            >
              + Add Branch
            </button>
          </div>
          <div className="p-5 space-y-4">
            {(form.branches || []).map((branch, bIdx) => (
              <div key={branch.id || bIdx} className="p-4 border border-border-neutral rounded-sm bg-surface-warm/40 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-border-neutral pb-2">
                  <span className="text-xs font-bold uppercase text-graphite">Branch #{bIdx + 1}: {branch.title || 'New Office'}</span>
                  <button type="button" onClick={() => removeBranch(bIdx)} className="text-xs text-red-600 hover:underline">
                    Remove Branch
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-soft-grey mb-1">Office Title</label>
                    <input
                      type="text"
                      value={branch.title || ''}
                      onChange={(e) => updateBranch(bIdx, { title: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-border-neutral rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-soft-grey mb-1">Region Badge</label>
                    <input
                      type="text"
                      value={branch.badge || ''}
                      onChange={(e) => updateBranch(bIdx, { badge: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-border-neutral rounded-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-soft-grey mb-1">Full Office Address (comma separated lines)</label>
                    <input
                      type="text"
                      value={branch.fullAddress || ''}
                      onChange={(e) => updateBranch(bIdx, { fullAddress: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-border-neutral rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-soft-grey mb-1">Branch Email</label>
                    <input
                      type="email"
                      value={branch.email || ''}
                      onChange={(e) => updateBranch(bIdx, { email: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-border-neutral rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-soft-grey mb-1">Phone Number(s) (comma separated)</label>
                    <input
                      type="text"
                      value={(branch.phones || []).map((p) => p.value).filter(Boolean).join(', ')}
                      onChange={(e) => {
                        const vals = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                        updateBranch(bIdx, {
                          phones: vals.map((val, pi) => ({ label: pi === 0 ? 'Phone' : 'Mobile', value: val })),
                        });
                      }}
                      placeholder="+91 8596911655"
                      className="w-full px-3 py-2 text-sm bg-white border border-border-neutral rounded-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-soft-grey mb-1">Google Maps Directions URL</label>
                    <input
                      type="url"
                      value={branch.directionsUrl || ''}
                      onChange={(e) => updateBranch(bIdx, { directionsUrl: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-border-neutral rounded-sm"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Social Media Links */}
        <section className="bg-white border border-border-neutral rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border-neutral bg-surface-warm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-graphite font-display">Social Media Links</h2>
          </div>
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { key: 'linkedin', label: 'LinkedIn URL' },
              { key: 'facebook', label: 'Facebook URL' },
              { key: 'instagram', label: 'Instagram URL' },
              { key: 'youtube', label: 'YouTube URL' },
              { key: 'twitter', label: 'X (Twitter) URL' },
            ].map((item) => (
              <div key={item.key} className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">{item.label}</label>
                <input
                  type="url"
                  value={form.social?.[item.key] || ''}
                  onChange={e => setSocial(item.key, e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Core Identity */}
        <section className="bg-white border border-border-neutral rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border-neutral bg-surface-warm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-graphite font-display">Core Identity</h2>
          </div>
          <div className="p-5 space-y-5">
            {[
              { key: 'overview', label: 'Company Overview', rows: 4 },
              { key: 'mission',  label: 'Mission Statement', rows: 3 },
              { key: 'vision',   label: 'Vision Statement',  rows: 3 },
              { key: 'history',  label: 'Corporate History', rows: 5 },
            ].map(({ key, label, rows }) => (
              <div key={key} className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-graphite font-display">{label}</label>
                <textarea
                  value={form[key]}
                  onChange={e => set(key, e.target.value)}
                  rows={rows}
                  className="w-full px-3 py-2.5 text-sm bg-surface-white border border-border-neutral rounded-sm text-graphite outline-none focus:border-brand-blue focus:ring-1 focus:ring-brand-blue transition-colors resize-y"
                  placeholder={`Enter ${label.toLowerCase()}...`}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Values */}
        <section className="bg-white border border-border-neutral rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border-neutral bg-surface-warm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-graphite font-display">Core Values</h2>
          </div>
          <div className="p-5">
            <StringListEditor label="Values" items={form.values} onChange={v => set('values', v)} />
          </div>
        </section>

        {/* Certifications */}
        <section className="bg-white border border-border-neutral rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border-neutral bg-surface-warm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-graphite font-display">Certifications</h2>
          </div>
          <div className="p-5">
            <ObjectListEditor
              label="Certifications"
              items={form.certifications}
              fields={[
                { key: 'name',     label: 'Certification Name', placeholder: 'e.g. ISO 9001:2015' },
                { key: 'issuedBy', label: 'Issued By',          placeholder: 'e.g. Bureau Veritas' },
                { key: 'year',     label: 'Year',               type: 'number', placeholder: '2024' },
              ]}
              onChange={v => set('certifications', v)}
            />
          </div>
        </section>

        {/* Awards */}
        <section className="bg-white border border-border-neutral rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border-neutral bg-surface-warm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-graphite font-display">Awards & Recognition</h2>
          </div>
          <div className="p-5">
            <ObjectListEditor
              label="Awards"
              items={form.awards}
              fields={[
                { key: 'title',       label: 'Award Title',  placeholder: 'e.g. Best Emerging Contractor' },
                { key: 'issuedBy',    label: 'Issued By',    placeholder: 'e.g. CREDAI Odisha' },
                { key: 'year',        label: 'Year',         type: 'number', placeholder: '2024' },
                { key: 'description', label: 'Description',  placeholder: 'Brief note (optional)' },
              ]}
              onChange={v => set('awards', v)}
            />
          </div>
        </section>

        {/* Save Bar */}
        <div className="flex items-center justify-between pt-4 sticky bottom-0 bg-surface-body py-4 border-t border-border-neutral -mx-1 px-1">
          <div>
            {saveSuccess && (
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-green font-display">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                Changes saved successfully
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-brand-blue text-white text-sm font-bold uppercase tracking-wider rounded-sm hover:bg-brand-blue-hover transition-colors disabled:opacity-60 font-display flex items-center gap-2"
          >
            {saving ? (
              <><span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>Saving...</>
            ) : 'Save Changes'}
          </button>
        </div>

      </form>

      {logoPicker && (
        <div className="fixed inset-0 z-50 bg-graphite/60 flex items-center justify-center p-6">
          <div className="bg-white rounded-sm w-full max-w-4xl h-[70vh] flex flex-col overflow-hidden border border-border-neutral">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-neutral">
              <h3 className="font-display font-bold text-sm uppercase tracking-wider text-graphite">Select Company Logo</h3>
              <button type="button" onClick={() => setLogoPicker(false)} className="text-soft-grey hover:text-graphite">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <MediaLibrary
                mode="select"
                onSelect={(asset) => {
                  set('logoLight', asset.url);
                  setLogoPicker(false);
                }}
                imageContext="galleryMedia"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCompany;
