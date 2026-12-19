import { useCallback, useEffect, useState } from 'react';
import {
  FiArrowDown,
  FiArrowUp,
  FiCheck,
  FiEdit2,
  FiEye,
  FiImage,
  FiLoader,
  FiNavigation,
  FiPlus,
  FiTrash2,
  FiX,
  FiAlertCircle,
} from 'react-icons/fi';
import adminApi from '../../utils/adminApi';
import MediaLibrary from '../../components/admin/MediaLibrary';
import DynamicPageRenderer from '../../components/DynamicPageRenderer';

const SECTION_TYPES = [
  { type: 'hero', label: 'Hero' },
  { type: 'text', label: 'Text' },
  { type: 'image_text', label: 'Image + Text' },
  { type: 'gallery', label: 'Gallery' },
  { type: 'cards', label: 'Cards' },
  { type: 'cta', label: 'Call to Action' },
  { type: 'form', label: 'Custom Form' },
];

const FORM_FIELD_TYPES = [
  { value: 'text', label: 'Short Text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone Number' },
  { value: 'number', label: 'Number' },
  { value: 'textarea', label: 'Long Message / Textarea' },
  { value: 'select', label: 'Dropdown Select' },
];

const INTERNAL_ROUTES = [
  { value: '/', label: 'Home (/)' },
  { value: '/about', label: 'About Us (/about)' },
  { value: '/services', label: 'Services (/services)' },
  { value: '/projects', label: 'Projects (/projects)' },
  { value: '/book-inspection', label: 'Book Site Inspection (/book-inspection)' },
  { value: '/estimate', label: 'Cost Estimator (/estimate)' },
  { value: '/vendors', label: 'Vendor Portal (/vendors)' },
  { value: '/partners', label: 'Marketing Partners (/partners)' },
  { value: '/investor-enquiry', label: 'Investor Enquiry (/investor-enquiry)' },
  { value: '/careers', label: 'Careers (/careers)' },
  { value: '/contact', label: 'Contact (/contact)' },
  { value: '/enquiry', label: 'Enquiry Page (/enquiry)' },
];

function toSlug(val) {
  return String(val || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function createEmptySection(type) {
  const id = `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    type,
    heading: '',
    subheading: '',
    body: '',
    imageUrl: '',
    imageAlt: '',
    imagePosition: 'left',
    images: type === 'gallery' ? [] : [],
    cards:
      type === 'cards'
        ? [{ title: '', description: '', imageUrl: '', button: { label: '', linkType: 'internal', target: '' } }]
        : [],
    formFields:
      type === 'form'
        ? [
            { id: `fld_${Date.now()}_1`, label: 'Full Name', type: 'text', placeholder: 'Enter your name', required: true, options: [] },
            { id: `fld_${Date.now()}_2`, label: 'Email Address', type: 'email', placeholder: 'Enter your email', required: true, options: [] },
            { id: `fld_${Date.now()}_3`, label: 'Phone Number', type: 'phone', placeholder: 'Enter your phone number', required: true, options: [] },
            { id: `fld_${Date.now()}_4`, label: 'Message / Details', type: 'textarea', placeholder: 'Share your details...', required: false, options: [] },
          ]
        : [],
    submitLabel: type === 'form' ? 'Submit Enquiry' : '',
    successMessage:
      type === 'form'
        ? 'Thank you! Your submission has been received. Our team will get back to you.'
        : '',
    button: { label: '', linkType: 'internal', target: '' },
    secondaryButton: { label: '', linkType: 'enquiry', target: '/enquiry' },
  };
}

const ButtonConfigEditor = ({ title = 'Button', value = {}, onChange }) => {
  const linkType = value.linkType || 'internal';
  const target = value.target || '';
  const label = value.label || '';

  return (
    <div className="p-3 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-2.5">
      <div className="text-xs font-semibold text-[#0A2540]">{title}</div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-[#475569] mb-1">Button Text</label>
          <input
            type="text"
            value={label}
            onChange={(e) => onChange({ ...value, linkType, label: e.target.value })}
            placeholder="e.g. Learn More"
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#475569] mb-1">Destination Type</label>
          <select
            value={linkType}
            onChange={(e) => {
              const nextType = e.target.value;
              const nextTarget =
                nextType === 'enquiry' ? '/enquiry' : nextType === 'internal' ? '/' : 'https://';
              onChange({ ...value, label, linkType: nextType, target: nextTarget });
            }}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
          >
            <option value="internal">Internal Page</option>
            <option value="enquiry">Enquiry Page</option>
            <option value="external">External URL</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#475569] mb-1">
            {linkType === 'external' ? 'External URL (https://...)' : linkType === 'enquiry' ? 'Enquiry Route' : 'Internal Route'}
          </label>
          {linkType === 'internal' ? (
            <select
              value={INTERNAL_ROUTES.some((r) => r.value === target) ? target : '__custom'}
              onChange={(e) => {
                if (e.target.value !== '__custom') {
                  onChange({ ...value, label, linkType, target: e.target.value });
                }
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
            >
              <option value="">Select page...</option>
              {INTERNAL_ROUTES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
              {!INTERNAL_ROUTES.some((r) => r.value === target) && target && (
                <option value="__custom">{target}</option>
              )}
            </select>
          ) : linkType === 'enquiry' ? (
            <input
              type="text"
              value={target || '/enquiry'}
              onChange={(e) => onChange({ ...value, label, linkType, target: e.target.value })}
              placeholder="/enquiry"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
            />
          ) : (
            <input
              type="url"
              value={target}
              onChange={(e) => onChange({ ...value, label, linkType, target: e.target.value })}
              placeholder="https://example.com"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
            />
          )}
        </div>
      </div>
    </div>
  );
};

const EMPTY_PAGE = {
  title: '',
  slug: '',
  metaDescription: '',
  status: 'draft',
  navPlacement: 'none',
  navLabel: '',
  navDescription: '',
  navOrder: 0,
  sections: [],
};

const AdminPages = () => {
  const [activeTab, setActiveTab] = useState('pages'); // 'pages' | 'navigation'
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: '', text: '' });

  // Editor state
  const [editingPageId, setEditingPageId] = useState(null); // null = list view, 'new' or id = editor view
  const [form, setForm] = useState(EMPTY_PAGE);
  const [slugLocked, setSlugLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewModalPage, setPreviewModalPage] = useState(null);

  // Media Picker target
  const [mediaTarget, setMediaTarget] = useState(null); // { sectionIndex, mode: 'single'|'gallery'|'card', cardIndex? }

  // Full dynamic Website Navigation Management
  const [navItems, setNavItems] = useState([]);
  const [navDrafts, setNavDrafts] = useState({});
  const [savingNavId, setSavingNavId] = useState(null);
  const [newNavForm, setNewNavForm] = useState({
    label: '',
    path: '',
    description: '',
    placement: 'more',
    order: 20,
  });

  const loadPages = useCallback(async () => {
    try {
      const [pagesRes, navRes] = await Promise.all([
        adminApi.get('/pages/admin'),
        adminApi.get('/pages/admin/nav-items'),
      ]);
      const list = Array.isArray(pagesRes.data?.data) ? pagesRes.data.data : [];
      const navList = Array.isArray(navRes.data?.data) ? navRes.data.data : [];
      setPages(list);
      setNavItems(navList);

      const drafts = {};
      for (const item of navList) {
        drafts[item._id] = {
          label: item.label || '',
          description: item.description || '',
          path: item.path || '/',
          placement: item.placement || 'more',
          order: item.order ?? 0,
          isVisible: item.isVisible ?? true,
        };
      }
      setNavDrafts(drafts);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to load pages.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [pagesRes, navRes] = await Promise.all([
          adminApi.get('/pages/admin'),
          adminApi.get('/pages/admin/nav-items'),
        ]);
        if (!active) return;
        const list = Array.isArray(pagesRes.data?.data) ? pagesRes.data.data : [];
        const navList = Array.isArray(navRes.data?.data) ? navRes.data.data : [];
        setPages(list);
        setNavItems(navList);

        const drafts = {};
        for (const item of navList) {
          drafts[item._id] = {
            label: item.label || '',
            description: item.description || '',
            path: item.path || '/',
            placement: item.placement || 'more',
            order: item.order ?? 0,
            isVisible: item.isVisible ?? true,
          };
        }
        setNavDrafts(drafts);
      } catch (err) {
        if (active) {
          setBanner({
            type: 'error',
            text: err?.response?.data?.message || 'Unable to load pages.',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const startNewPage = () => {
    setForm(EMPTY_PAGE);
    setEditingPageId('new');
    setSlugLocked(false);
    setPreviewMode(false);
    setBanner({ type: '', text: '' });
  };

  const openEditor = async (pageId) => {
    try {
      const res = await adminApi.get(`/pages/admin/${pageId}`);
      const p = res.data?.data;
      if (!p) return;
      setForm({
        title: p.title || '',
        slug: p.slug || '',
        metaDescription: p.metaDescription || '',
        status: p.status || 'draft',
        navPlacement: p.navPlacement || 'none',
        navLabel: p.navLabel || '',
        navDescription: p.navDescription || '',
        navOrder: p.navOrder || 0,
        sections: Array.isArray(p.sections) ? p.sections : [],
      });
      setEditingPageId(p._id);
      setSlugLocked(true);
      setPreviewMode(false);
      setBanner({ type: '', text: '' });
    } catch {
      setBanner({ type: 'error', text: 'Failed to open page editor.' });
    }
  };

  const updateSection = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const moveSection = (idx, dir) => {
    const nextIdx = idx + dir;
    setForm((prev) => {
      if (nextIdx < 0 || nextIdx >= prev.sections.length) return prev;
      const copy = [...prev.sections];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return { ...prev, sections: copy };
    });
  };

  const removeSection = (idx) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== idx),
    }));
  };

  const addSection = (type) => {
    setForm((prev) => ({
      ...prev,
      sections: [...prev.sections, createEmptySection(type)],
    }));
  };

  const handleSavePage = async (targetStatus) => {
    if (!form.title.trim()) {
      setBanner({ type: 'error', text: 'Page title is required.' });
      return;
    }

    setSaving(true);
    setBanner({ type: '', text: '' });
    const payload = {
      ...form,
      title: form.title.trim(),
      slug: toSlug(form.slug || form.title),
      status: targetStatus || form.status,
    };

    try {
      if (editingPageId === 'new') {
        const res = await adminApi.post('/pages/admin', payload);
        setEditingPageId(res.data?.data?._id || null);
      } else {
        await adminApi.put(`/pages/admin/${editingPageId}`, payload);
      }
      await loadPages();
      setForm((prev) => ({ ...prev, status: payload.status, slug: payload.slug }));
      setBanner({
        type: 'success',
        text: payload.status === 'published' ? 'Page saved and published.' : 'Draft saved.',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to save page.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (page) => {
    const nextStatus = page.status === 'published' ? 'draft' : 'published';
    try {
      await adminApi.patch(`/pages/admin/${page._id}/publish`, { status: nextStatus });
      await loadPages();
      setBanner({
        type: 'success',
        text: nextStatus === 'published' ? `"${page.title}" published.` : `"${page.title}" moved to draft.`,
      });
    } catch {
      setBanner({ type: 'error', text: 'Failed to update page status.' });
    }
  };

  const handleDeletePage = async (page) => {
    if (!window.confirm(`Delete page "${page.title}"?`)) return;
    try {
      await adminApi.delete(`/pages/admin/${page._id}`);
      await loadPages();
      setBanner({ type: 'success', text: `"${page.title}" deleted.` });
    } catch {
      setBanner({ type: 'error', text: 'Unable to delete page.' });
    }
  };

  const handleSaveNavItem = async (navId) => {
    const draft = navDrafts[navId];
    if (!draft) return;
    setSavingNavId(navId);
    try {
      await adminApi.put(`/pages/admin/nav-items/${navId}`, draft);
      await loadPages();
      setBanner({ type: 'success', text: 'Navigation menu item updated.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to update navigation.',
      });
    } finally {
      setSavingNavId(null);
    }
  };

  const handleAddCustomNavItem = async (e) => {
    e.preventDefault();
    if (!newNavForm.label.trim() || !newNavForm.path.trim()) return;
    setSavingNavId('new');
    try {
      await adminApi.post('/pages/admin/nav-items', newNavForm);
      setNewNavForm({ label: '', path: '', description: '', placement: 'more', order: 20 });
      await loadPages();
      setBanner({ type: 'success', text: 'Navigation link added.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to add navigation link.',
      });
    } finally {
      setSavingNavId(null);
    }
  };

  const handleDeleteNavItem = async (item) => {
    if (!window.confirm(`Remove "${item.label}" from website navigation? You can re-add it anytime.`)) return;
    try {
      await adminApi.delete(`/pages/admin/nav-items/${item._id}`);
      await loadPages();
      setBanner({ type: 'success', text: `"${item.label}" removed from navigation.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to delete link.',
      });
    }
  };

  const handleMoveNavItem = async (groupItems, idx, direction) => {
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= groupItems.length) return;
    const reordered = [...groupItems];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    const payload = reordered.map((it, i) => ({
      id: it._id,
      order: i + 1,
      placement: it.placement,
    }));

    setSavingNavId(moved._id);
    try {
      await adminApi.put('/pages/admin/nav-items/reorder', { items: payload });
      await loadPages();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to reorder navigation.',
      });
    } finally {
      setSavingNavId(null);
    }
  };

  const handleRestoreDefaultNav = async () => {
    setSavingNavId('restore');
    try {
      const res = await adminApi.post('/pages/admin/nav-items/restore-defaults');
      await loadPages();
      setBanner({ type: 'success', text: res.data?.message || 'Default navigation items restored.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to restore defaults.',
      });
    } finally {
      setSavingNavId(null);
    }
  };

  const handleMediaSelect = (asset) => {
    if (!mediaTarget || !asset?.url) return;
    const { sectionIndex, mode, cardIndex } = mediaTarget;
    setForm((prev) => {
      const nextSections = prev.sections.map((sec, idx) => {
        if (idx !== sectionIndex) return sec;
        if (mode === 'single') {
          return { ...sec, imageUrl: asset.url };
        }
        if (mode === 'gallery') {
          return { ...sec, images: [...(sec.images || []), { url: asset.url, caption: '' }] };
        }
        if (mode === 'card') {
          const nextCards = (sec.cards || []).map((c, ci) =>
            ci === cardIndex ? { ...c, imageUrl: asset.url } : c
          );
          return { ...sec, cards: nextCards };
        }
        return sec;
      });
      return { ...prev, sections: nextSections };
    });
    setMediaTarget(null);
  };

  // EDITOR VIEW
  if (editingPageId !== null) {
    return (
      <div className="space-y-6 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <button
              type="button"
              onClick={() => setEditingPageId(null)}
              className="text-xs font-semibold text-[#07558F] hover:underline mb-1"
            >
              ← Back to Pages
            </button>
            <h1 className="font-display text-2xl font-bold text-[#0A2540]">
              {editingPageId === 'new' ? 'Create New Page' : `Edit Page: ${form.title || 'Untitled'}`}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className="px-4 py-2 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-1.5"
            >
              <FiEye size={14} />
              <span>{previewMode ? 'Back to Editor' : 'Preview Page'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSavePage('draft')}
              className="px-4 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs sm:text-sm font-semibold rounded-xs"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSavePage('published')}
              className="px-5 py-2 bg-[#0A2540] hover:bg-[#073660] text-white text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-1.5"
            >
              {saving && <FiLoader className="animate-spin" size={14} />}
              <span>Publish</span>
            </button>
          </div>
        </div>

        {banner.text && (
          <div
            className={`p-3.5 rounded-xs border flex items-center justify-between text-sm ${
              banner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner({ type: '', text: '' })}>
              <FiX size={16} />
            </button>
          </div>
        )}

        {previewMode ? (
          <div className="bg-white border border-[#CBD5E1] rounded-sm overflow-hidden">
            <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#475569] flex items-center justify-between">
              <span>Live Page Preview (/{form.slug || toSlug(form.title) || 'preview'})</span>
              <button
                type="button"
                onClick={() => setPreviewMode(false)}
                className="text-[#07558F] hover:underline"
              >
                Close Preview
              </button>
            </div>
            <DynamicPageRenderer sections={form.sections} preview />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Page Details & Connected Nav Placement */}
            <div className="bg-white border border-[#E2E8F0] rounded-sm p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Page Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setForm((p) => ({
                      ...p,
                      title: nextTitle,
                      slug: slugLocked ? p.slug : toSlug(nextTitle),
                    }));
                  }}
                  placeholder="e.g. Structural Audit Overview"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Page URL Slug *</label>
                <div className="flex items-center">
                  <span className="px-2.5 py-2 text-sm bg-[#F1F5F9] border border-r-0 border-[#CBD5E1] text-[#64748B] rounded-l-xs">
                    /
                  </span>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugLocked(true);
                      setForm((p) => ({ ...p, slug: toSlug(e.target.value) }));
                    }}
                    placeholder="structural-audit-overview"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-r-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">SEO Summary (Optional)</label>
                <input
                  type="text"
                  value={form.metaDescription}
                  onChange={(e) => setForm((p) => ({ ...p, metaDescription: e.target.value }))}
                  placeholder="Brief page summary"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Navbar Placement</label>
                  <select
                    value={form.navPlacement}
                    onChange={(e) => setForm((p) => ({ ...p, navPlacement: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  >
                    <option value="none">Not in Navbar</option>
                    <option value="main">Main Navbar</option>
                    <option value="more">More Dropdown</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Menu Label</label>
                  <input
                    type="text"
                    value={form.navLabel}
                    onChange={(e) => setForm((p) => ({ ...p, navLabel: e.target.value }))}
                    placeholder={form.title || 'Menu text'}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                  />
                </div>
              </div>
            </div>

            {/* Sections List */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#0A2540]">
                  Page Sections ({form.sections.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  {SECTION_TYPES.map((st) => (
                    <button
                      key={st.type}
                      type="button"
                      onClick={() => addSection(st.type)}
                      className="px-3 py-1.5 bg-white border border-[#0A2540] text-[#0A2540] hover:bg-[#EFF6FF] text-xs font-semibold rounded-xs inline-flex items-center gap-1"
                    >
                      <FiPlus size={13} />
                      <span>{st.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {form.sections.length === 0 ? (
                <div className="bg-white border border-dashed border-[#CBD5E1] rounded-sm p-10 text-center text-sm text-[#64748B]">
                  Add a section above (Hero, Text, Image + Text, Gallery, Cards, Call to Action, or Custom Form) to build your page.
                </div>
              ) : (
                form.sections.map((sec, idx) => {
                  const typeLabel = SECTION_TYPES.find((s) => s.type === sec.type)?.label || sec.type;
                  return (
                    <div key={sec.id || idx} className="bg-white border border-[#D8D8D2] rounded-sm p-5 space-y-4">
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 text-xs font-bold bg-[#0A2540] text-white rounded-xs">
                            {idx + 1}. {typeLabel}
                          </span>
                          <span className="text-xs text-[#64748B] truncate max-w-xs">
                            {sec.heading || 'Untitled Section'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSection(idx, -1)}
                            className="p-1.5 border border-[#CBD5E1] rounded-xs disabled:opacity-40"
                            title="Move Up"
                          >
                            <FiArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === form.sections.length - 1}
                            onClick={() => moveSection(idx, 1)}
                            className="p-1.5 border border-[#CBD5E1] rounded-xs disabled:opacity-40"
                            title="Move Down"
                          >
                            <FiArrowDown size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSection(idx)}
                            className="p-1.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-xs"
                            title="Remove Section"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Common Heading / Subheading / Body */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">Heading</label>
                          <input
                            type="text"
                            value={sec.heading || ''}
                            onChange={(e) => updateSection(idx, { heading: e.target.value })}
                            placeholder="Section heading"
                            className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">Subheading / Label</label>
                          <input
                            type="text"
                            value={sec.subheading || ''}
                            onChange={(e) => updateSection(idx, { subheading: e.target.value })}
                            placeholder="Optional subheading"
                            className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                          />
                        </div>
                      </div>

                      {['hero', 'text', 'image_text', 'cards', 'cta', 'form'].includes(sec.type) && (
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">
                            {sec.type === 'form' ? 'Form Intro / Supporting Text' : 'Body Text'}
                          </label>
                          <textarea
                            rows={sec.type === 'text' ? 5 : 3}
                            value={sec.body || ''}
                            onChange={(e) => updateSection(idx, { body: e.target.value })}
                            placeholder={sec.type === 'form' ? 'Short note displayed above the form...' : 'Write plain text content...'}
                            className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                          />
                        </div>
                      )}

                      {/* Single Image Picker for Hero / Image + Text */}
                      {(sec.type === 'hero' || sec.type === 'image_text') && (
                        <div className="p-3 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#0A2540]">Section Image</span>
                            <div className="flex items-center gap-2">
                              {sec.type === 'image_text' && (
                                <select
                                  value={sec.imagePosition || 'left'}
                                  onChange={(e) => updateSection(idx, { imagePosition: e.target.value })}
                                  className="px-2.5 py-1 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                                >
                                  <option value="left">Image on Left</option>
                                  <option value="right">Image on Right</option>
                                </select>
                              )}
                              <button
                                type="button"
                                onClick={() => setMediaTarget({ sectionIndex: idx, mode: 'single' })}
                                className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1"
                              >
                                <FiImage size={13} />
                                <span>{sec.imageUrl ? 'Change Image' : 'Upload / Select Image'}</span>
                              </button>
                              {sec.imageUrl && (
                                <button
                                  type="button"
                                  onClick={() => updateSection(idx, { imageUrl: '' })}
                                  className="px-2.5 py-1 bg-white border border-red-200 text-red-600 text-xs rounded-xs"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>
                          {sec.imageUrl && (
                            <img src={sec.imageUrl} alt="" className="h-32 w-56 object-cover rounded-xs border border-[#CBD5E1]" />
                          )}
                        </div>
                      )}

                      {/* Gallery Images Editor */}
                      {sec.type === 'gallery' && (
                        <div className="p-3 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#0A2540]">
                              Gallery Images ({(sec.images || []).length})
                            </span>
                            <button
                              type="button"
                              onClick={() => setMediaTarget({ sectionIndex: idx, mode: 'gallery' })}
                              className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1"
                            >
                              <FiPlus size={13} />
                              <span>Add Image</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {(sec.images || []).map((img, imgIdx) => (
                              <div key={imgIdx} className="bg-white border border-[#CBD5E1] rounded-xs p-2 space-y-2">
                                <img src={img.url} alt="" className="w-full h-28 object-cover rounded-xs" />
                                <input
                                  type="text"
                                  value={img.caption || ''}
                                  onChange={(e) => {
                                    const next = sec.images.map((item, ii) =>
                                      ii === imgIdx ? { ...item, caption: e.target.value } : item
                                    );
                                    updateSection(idx, { images: next });
                                  }}
                                  placeholder="Optional caption"
                                  className="w-full px-2 py-1 text-xs border border-[#CBD5E1] rounded-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSection(idx, {
                                      images: sec.images.filter((_, ii) => ii !== imgIdx),
                                    })
                                  }
                                  className="text-xs text-red-600 hover:underline"
                                >
                                  Remove Image
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Cards Editor */}
                      {sec.type === 'cards' && (
                        <div className="p-3 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#0A2540]">
                              Cards ({(sec.cards || []).length})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSection(idx, {
                                  cards: [
                                    ...(sec.cards || []),
                                    { title: '', description: '', imageUrl: '', button: { label: '', linkType: 'internal', target: '' } },
                                  ],
                                })
                              }
                              className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1"
                            >
                              <FiPlus size={13} />
                              <span>Add Card</span>
                            </button>
                          </div>

                          <div className="space-y-3">
                            {(sec.cards || []).map((card, cIdx) => (
                              <div key={cIdx} className="bg-white border border-[#CBD5E1] rounded-xs p-3.5 space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-[#0A2540]">Card #{cIdx + 1}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSection(idx, {
                                        cards: sec.cards.filter((_, ci) => ci !== cIdx),
                                      })
                                    }
                                    className="text-xs text-red-600 hover:underline"
                                  >
                                    Remove Card
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <input
                                    type="text"
                                    value={card.title || ''}
                                    onChange={(e) => {
                                      const next = sec.cards.map((item, ci) =>
                                        ci === cIdx ? { ...item, title: e.target.value } : item
                                      );
                                      updateSection(idx, { cards: next });
                                    }}
                                    placeholder="Card title"
                                    className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-xs"
                                  />
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMediaTarget({ sectionIndex: idx, mode: 'card', cardIndex: cIdx })
                                      }
                                      className="px-2.5 py-1.5 bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-medium rounded-xs"
                                    >
                                      {card.imageUrl ? 'Change Card Image' : 'Select Card Image'}
                                    </button>
                                    {card.imageUrl && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = sec.cards.map((item, ci) =>
                                            ci === cIdx ? { ...item, imageUrl: '' } : item
                                          );
                                          updateSection(idx, { cards: next });
                                        }}
                                        className="text-xs text-red-600"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <textarea
                                  rows={2}
                                  value={card.description || ''}
                                  onChange={(e) => {
                                    const next = sec.cards.map((item, ci) =>
                                      ci === cIdx ? { ...item, description: e.target.value } : item
                                    );
                                    updateSection(idx, { cards: next });
                                  }}
                                  placeholder="Card description"
                                  className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-xs"
                                />
                                <ButtonConfigEditor
                                  title="Card Button (Optional)"
                                  value={card.button}
                                  onChange={(nextBtn) => {
                                    const next = sec.cards.map((item, ci) =>
                                      ci === cIdx ? { ...item, button: nextBtn } : item
                                    );
                                    updateSection(idx, { cards: next });
                                  }}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Custom Form Builder */}
                      {sec.type === 'form' && (
                        <div className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-[#334155] mb-1">
                                Submit Button Label
                              </label>
                              <input
                                type="text"
                                value={sec.submitLabel || ''}
                                onChange={(e) => updateSection(idx, { submitLabel: e.target.value })}
                                placeholder="e.g. Submit Request"
                                className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#334155] mb-1">
                                Confirmation Message After Submit
                              </label>
                              <input
                                type="text"
                                value={sec.successMessage || ''}
                                onChange={(e) => updateSection(idx, { successMessage: e.target.value })}
                                placeholder="Thank you! Our team will contact you shortly."
                                className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-xs font-semibold text-[#0A2540]">
                              Form Fields ({(sec.formFields || []).length}) — submissions go to Enquiries &amp; email Admin
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSection(idx, {
                                  formFields: [
                                    ...(sec.formFields || []),
                                    {
                                      id: `fld_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                                      label: 'New Field',
                                      type: 'text',
                                      placeholder: '',
                                      required: false,
                                      options: [],
                                    },
                                  ],
                                })
                              }
                              className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1"
                            >
                              <FiPlus size={13} />
                              <span>Add Field</span>
                            </button>
                          </div>

                          <div className="space-y-2.5">
                            {(sec.formFields || []).map((field, fIdx) => (
                              <div key={field.id || fIdx} className="bg-white border border-[#CBD5E1] rounded-xs p-3 space-y-2.5">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                                  <div className="sm:col-span-4">
                                    <label className="block text-[11px] text-[#64748B] mb-0.5">Field Label *</label>
                                    <input
                                      type="text"
                                      value={field.label || ''}
                                      onChange={(e) => {
                                        const next = sec.formFields.map((it, fi) =>
                                          fi === fIdx ? { ...it, label: e.target.value } : it
                                        );
                                        updateSection(idx, { formFields: next });
                                      }}
                                      placeholder="e.g. Plot Location"
                                      className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-xs"
                                    />
                                  </div>

                                  <div className="sm:col-span-3">
                                    <label className="block text-[11px] text-[#64748B] mb-0.5">Input Type</label>
                                    <select
                                      value={field.type || 'text'}
                                      onChange={(e) => {
                                        const next = sec.formFields.map((it, fi) =>
                                          fi === fIdx ? { ...it, type: e.target.value } : it
                                        );
                                        updateSection(idx, { formFields: next });
                                      }}
                                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                                    >
                                      {FORM_FIELD_TYPES.map((ft) => (
                                        <option key={ft.value} value={ft.value}>
                                          {ft.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="sm:col-span-3">
                                    <label className="block text-[11px] text-[#64748B] mb-0.5">Placeholder</label>
                                    <input
                                      type="text"
                                      value={field.placeholder || ''}
                                      onChange={(e) => {
                                        const next = sec.formFields.map((it, fi) =>
                                          fi === fIdx ? { ...it, placeholder: e.target.value } : it
                                        );
                                        updateSection(idx, { formFields: next });
                                      }}
                                      placeholder="Helper hint..."
                                      className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-xs"
                                    />
                                  </div>

                                  <div className="sm:col-span-2 flex items-center justify-between pt-4 sm:pt-0 gap-2">
                                    <label className="inline-flex items-center gap-1.5 text-xs text-[#334155] cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(field.required)}
                                        onChange={(e) => {
                                          const next = sec.formFields.map((it, fi) =>
                                            fi === fIdx ? { ...it, required: e.target.checked } : it
                                          );
                                          updateSection(idx, { formFields: next });
                                        }}
                                      />
                                      <span>Required</span>
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateSection(idx, {
                                          formFields: sec.formFields.filter((_, fi) => fi !== fIdx),
                                        })
                                      }
                                      className="text-red-600 hover:underline text-xs"
                                      title="Remove Field"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>

                                {field.type === 'select' && (
                                  <div>
                                    <label className="block text-[11px] text-[#64748B] mb-0.5">
                                      Dropdown Options (comma separated)
                                    </label>
                                    <input
                                      type="text"
                                      value={Array.isArray(field.options) ? field.options.join(', ') : field.options || ''}
                                      onChange={(e) => {
                                        const opts = e.target.value
                                          .split(',')
                                          .map((s) => s.trim())
                                          .filter(Boolean);
                                        const next = sec.formFields.map((it, fi) =>
                                          fi === fIdx ? { ...it, options: opts } : it
                                        );
                                        updateSection(idx, { formFields: next });
                                      }}
                                      placeholder="e.g. Residential, Commercial, Renovation"
                                      className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-xs"
                                    />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Section Primary Button */}
                      {['hero', 'text', 'image_text', 'cta'].includes(sec.type) && (
                        <ButtonConfigEditor
                          title="Primary Action Button (Optional)"
                          value={sec.button}
                          onChange={(nextBtn) => updateSection(idx, { button: nextBtn })}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Media Picker Modal */}
        {mediaTarget && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 sm:p-6">
            <div className="bg-white rounded-sm w-full max-w-5xl h-[80vh] flex flex-col overflow-hidden border border-[#CBD5E1] shadow-xl">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <h3 className="font-display font-bold text-sm text-[#0A2540]">Upload or Select Image</h3>
                <button type="button" onClick={() => setMediaTarget(null)}>
                  <FiX size={18} />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <MediaLibrary mode="select" onSelect={handleMediaSelect} imageContext="galleryMedia" />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A2540]">Pages &amp; Navigation</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Create section-based pages without coding and choose whether they appear in the Main Navbar or More Dropdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#F1F5F9] p-1 rounded-xs border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setActiveTab('pages')}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xs ${
                activeTab === 'pages' ? 'bg-[#0A2540] text-white' : 'text-[#475569]'
              }`}
            >
              Pages ({pages.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('navigation')}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-1.5 ${
                activeTab === 'navigation' ? 'bg-[#0A2540] text-white' : 'text-[#475569]'
              }`}
            >
              <FiNavigation size={13} />
              <span>Navigation Management</span>
            </button>
          </div>

          <button
            type="button"
            onClick={startNewPage}
            className="px-4 py-2 bg-[#0A2540] hover:bg-[#073660] text-white text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-1.5"
          >
            <FiPlus size={15} />
            <span>Create Page</span>
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          className={`p-3.5 rounded-xs border flex items-center justify-between text-sm ${
            banner.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'error' ? <FiAlertCircle size={16} /> : <FiCheck size={16} />}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner({ type: '', text: '' })}>
            <FiX size={16} />
          </button>
        </div>
      )}

      {activeTab === 'pages' && (
        <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#64748B]">Loading pages...</div>
          ) : pages.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              No dynamic pages created yet. Click &ldquo;Create Page&rdquo; to build your first page.
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#475569]">
                  <th className="py-3 px-4">Page Title &amp; URL</th>
                  <th className="py-3 px-4">Sections</th>
                  <th className="py-3 px-4">Navigation</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {pages.map((p) => (
                  <tr key={p._id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0A2540]">{p.title}</div>
                      <div className="text-xs font-mono text-[#64748B]">/{p.slug}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#334155]">
                      {(p.sections || []).length} section(s)
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className="px-2 py-0.5 bg-[#F1F5F9] border border-[#CBD5E1] rounded-xs text-[#334155]">
                        {p.navPlacement === 'main'
                          ? 'Main Navbar'
                          : p.navPlacement === 'more'
                          ? 'More Dropdown'
                          : 'Hidden'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${
                          p.status === 'published'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {p.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setPreviewModalPage(p)}
                        className="px-2.5 py-1 bg-white border border-[#CBD5E1] text-xs font-medium rounded-xs"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditor(p._id)}
                        className="px-2.5 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1"
                      >
                        <FiEdit2 size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(p)}
                        className="px-2.5 py-1 bg-white border border-[#CBD5E1] text-xs font-medium rounded-xs"
                      >
                        {p.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePage(p)}
                        className="px-2.5 py-1 bg-white border border-red-200 text-red-600 text-xs font-medium rounded-xs"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'navigation' && (
        <div className="space-y-6">
          {/* Add Custom Navigation Link */}
          <form onSubmit={handleAddCustomNavItem} className="bg-white border border-[#E2E8F0] rounded-sm p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0A2540]">Add Navigation Link</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Every website menu item (core links and dynamic pages) is editable below. You can also add custom links here.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Menu Label *</label>
                <input
                  type="text"
                  required
                  value={newNavForm.label}
                  onChange={(e) => setNewNavForm((p) => ({ ...p, label: e.target.value }))}
                  placeholder="e.g. Investor Desk"
                  className="w-full px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-xs"
                />
              </div>
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Path / URL *</label>
                <input
                  type="text"
                  required
                  value={newNavForm.path}
                  onChange={(e) => setNewNavForm((p) => ({ ...p, path: e.target.value }))}
                  placeholder="/investor-enquiry"
                  className="w-full px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-xs"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Subtitle (More Menu)</label>
                <input
                  type="text"
                  value={newNavForm.description}
                  onChange={(e) => setNewNavForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Short description"
                  className="w-full px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-xs"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Placement</label>
                <select
                  value={newNavForm.placement}
                  onChange={(e) => setNewNavForm((p) => ({ ...p, placement: e.target.value }))}
                  className="w-full px-2.5 py-2 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                >
                  <option value="main">Main Navbar</option>
                  <option value="more">More Dropdown</option>
                  <option value="hidden">Hidden</option>
                </select>
              </div>
              <div className="lg:col-span-2">
                <button
                  type="submit"
                  disabled={savingNavId === 'new'}
                  className="w-full py-2 px-3 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center justify-center gap-1"
                >
                  <FiPlus size={14} />
                  <span>Add Link</span>
                </button>
              </div>
            </div>
          </form>

          {/* All Editable Website Navigation Items */}
          <div className="bg-white border border-[#E2E8F0] rounded-sm p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0A2540]">Website Navigation Items ({navItems.length})</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Rename any link, change its destination URL, reorder with ↑ / ↓ arrows, move between Main Navbar &amp; More Dropdown, or hide / remove it.
                </p>
              </div>
              <button
                type="button"
                disabled={savingNavId === 'restore'}
                onClick={handleRestoreDefaultNav}
                className="px-3.5 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs hover:bg-[#EFF6FF] shrink-0"
              >
                {savingNavId === 'restore' ? 'Restoring...' : 'Restore Missing Default Links'}
              </button>
            </div>

            {[
              { placementKey: 'main', heading: 'Main Navbar Links' },
              { placementKey: 'more', heading: 'More Dropdown Links' },
              { placementKey: 'hidden', heading: 'Hidden / Disabled Links' },
            ].map((group) => {
              const groupItems = navItems
                .filter((it) => (it.placement || 'more') === group.placementKey)
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

              return (
                <div key={group.placementKey} className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#07558F]">
                    {group.heading} ({groupItems.length})
                  </h3>

                  {groupItems.length === 0 ? (
                    <p className="text-xs text-[#94A3B8] py-2">No links in {group.heading}.</p>
                  ) : (
                    groupItems.map((item, idx) => {
                      const draft = navDrafts[item._id] || {
                        label: item.label || '',
                        description: item.description || '',
                        path: item.path || '/',
                        placement: item.placement || 'more',
                        order: item.order ?? 0,
                        isVisible: item.isVisible ?? true,
                      };
                      return (
                        <div
                          key={item._id}
                          className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
                        >
                          <div className="lg:col-span-2">
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">Menu Name</label>
                            <input
                              type="text"
                              value={draft.label}
                              onChange={(e) =>
                                setNavDrafts((prev) => ({
                                  ...prev,
                                  [item._id]: { ...draft, label: e.target.value },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                            />
                          </div>

                          <div className="lg:col-span-2">
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">Points To (URL / Route)</label>
                            <input
                              type="text"
                              disabled={Boolean(item.pageRef)}
                              value={draft.path}
                              onChange={(e) =>
                                setNavDrafts((prev) => ({
                                  ...prev,
                                  [item._id]: { ...draft, path: e.target.value },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#CBD5E1] rounded-xs disabled:bg-[#F1F5F9]"
                            />
                          </div>

                          <div className="lg:col-span-2">
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">Placement</label>
                            <select
                              value={draft.placement}
                              onChange={(e) =>
                                setNavDrafts((prev) => ({
                                  ...prev,
                                  [item._id]: {
                                    ...draft,
                                    placement: e.target.value,
                                    isVisible: e.target.value !== 'hidden',
                                  },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                            >
                              <option value="main">Main Navbar</option>
                              <option value="more">More Dropdown</option>
                              <option value="hidden">Hidden (Off)</option>
                            </select>
                          </div>

                          <div className="lg:col-span-2">
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">Subtitle (More Menu)</label>
                            <input
                              type="text"
                              value={draft.description}
                              onChange={(e) =>
                                setNavDrafts((prev) => ({
                                  ...prev,
                                  [item._id]: { ...draft, description: e.target.value },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                            />
                          </div>

                          <div className="lg:col-span-1">
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">Order</label>
                            <input
                              type="number"
                              value={draft.order}
                              onChange={(e) =>
                                setNavDrafts((prev) => ({
                                  ...prev,
                                  [item._id]: { ...draft, order: Number(e.target.value) || 0 },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                            />
                          </div>

                          <div className="lg:col-span-3 flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={idx === 0 || savingNavId === item._id}
                              onClick={() => handleMoveNavItem(groupItems, idx, -1)}
                              title="Move Up"
                              className="px-2 py-1.5 bg-white border border-[#CBD5E1] disabled:opacity-40 text-xs font-bold rounded-xs"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={idx === groupItems.length - 1 || savingNavId === item._id}
                              onClick={() => handleMoveNavItem(groupItems, idx, 1)}
                              title="Move Down"
                              className="px-2 py-1.5 bg-white border border-[#CBD5E1] disabled:opacity-40 text-xs font-bold rounded-xs"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              disabled={savingNavId === item._id}
                              onClick={() => handleSaveNavItem(item._id)}
                              className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                            >
                              {savingNavId === item._id ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteNavItem(item)}
                              className="px-2.5 py-1.5 bg-white border border-red-200 text-red-600 text-xs font-medium rounded-xs"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Preview Modal from List */}
      {previewModalPage && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-sm w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden border border-[#CBD5E1] shadow-xl">
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <span className="text-sm font-bold text-[#0A2540]">
                Preview: {previewModalPage.title} (/{previewModalPage.slug})
              </span>
              <button type="button" onClick={() => setPreviewModalPage(null)}>
                <FiX size={18} />
              </button>
            </div>
            <div className="overflow-y-auto flex-1">
              <DynamicPageRenderer sections={previewModalPage.sections} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPages;
