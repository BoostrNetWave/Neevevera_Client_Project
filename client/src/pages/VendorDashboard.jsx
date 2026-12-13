import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiCheck,
  FiClock,
  FiEdit2,
  FiLoader,
  FiLogOut,
  FiPlus,
  FiSearch,
  FiAlertCircle,
  FiLock,
  FiX,
} from 'react-icons/fi';
import {
  addVendorServices,
  fetchPublicDisciplines,
  fetchVendorMe,
  logoutVendor,
  updateVendorProfile,
} from '../services/vendor.api';
import {
  formatDateShort,
  getVendorStatusMeta,
  isValidPan,
  isValidPinCode,
  sanitizePanInput,
  sanitizePhoneInput,
  sanitizePinInput,
  toTitleCase,
} from '../utils/textFormat';

const VENDOR_TYPE_OPTIONS = [
  'Contractor',
  'Material Supplier',
  'Skilled Worker',
  'Engineer / Consultant',
  'Company / Firm',
  'Other',
];

const FIELD_LABELS = {
  contactPerson: 'Full Name',
  companyName: 'Business / Company Name',
  phone: 'Mobile Number',
  vendorType: 'Vendor Type',
  addressLine: 'House / Building / Street Address',
  city: 'City',
  state: 'State',
  pinCode: 'PIN Code',
  country: 'Country',
  panNumber: 'PAN Number',
  nomineeName: 'Nominee Name',
  nomineeRelationship: 'Relationship with Nominee',
};

const VendorDashboard = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [vendor, setVendor] = useState(null);
  const [portalSettings, setPortalSettings] = useState({
    nomineeEnabled: true,
    allowProfileEdits: true,
    requireApprovalForEdits: true,
    editableFields: [],
  });
  const [availableDisciplines, setAvailableDisciplines] = useState([]);

  const [banner, setBanner] = useState({ type: '', text: '' });
  const [showAddServices, setShowAddServices] = useState(false);
  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedNewIds, setSelectedNewIds] = useState([]);
  const [savingServices, setSavingServices] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    let mounted = true;
    const initDashboard = async () => {
      try {
        const meRes = await fetchVendorMe();
        if (!mounted) return;
        const vendorData = meRes?.data;
        setVendor(vendorData);
        if (meRes?.settings) setPortalSettings(meRes.settings);
        setAuthRequired(false);

        const discRes = await fetchPublicDisciplines(vendorData?.vendorType || '');
        if (!mounted) return;
        setAvailableDisciplines(Array.isArray(discRes?.data) ? discRes.data : []);
      } catch (err) {
        if (!mounted) return;
        if (err?.response?.status === 401) {
          setAuthRequired(true);
        } else {
          setBanner({
            type: 'error',
            text: err?.response?.data?.message || 'Unable to load your vendor dashboard.',
          });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initDashboard();
    return () => {
      mounted = false;
    };
  }, []);

  const editableSet = useMemo(
    () => new Set(portalSettings.editableFields || []),
    [portalSettings.editableFields]
  );

  const existingDisciplineMap = useMemo(() => {
    const map = new Map();
    for (const d of vendor?.disciplines || []) {
      map.set(String(d.disciplineId), d);
    }
    return map;
  }, [vendor?.disciplines]);

  const addableDisciplines = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return availableDisciplines.filter((d) => {
      const existing = existingDisciplineMap.get(String(d._id));
      const alreadyActiveOrPending =
        existing && (existing.status === 'approved' || existing.status === 'pending-review');
      if (alreadyActiveOrPending) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        (d.description && d.description.toLowerCase().includes(q))
      );
    });
  }, [availableDisciplines, existingDisciplineMap, serviceSearch]);

  const approvedServices = useMemo(
    () => (vendor?.disciplines || []).filter((d) => d.status === 'approved'),
    [vendor?.disciplines]
  );

  const pendingServices = useMemo(
    () => (vendor?.disciplines || []).filter((d) => d.status === 'pending-review'),
    [vendor?.disciplines]
  );

  const startEditMode = () => {
    if (!vendor) return;
    setEditForm({
      contactPerson: vendor.contactPerson || '',
      companyName: vendor.companyName || '',
      phone: vendor.phone || '',
      vendorType: vendor.vendorType || 'Contractor',
      addressLine: vendor.addressLine || '',
      city: vendor.city || '',
      state: vendor.state || '',
      pinCode: vendor.pinCode || '',
      country: vendor.country || 'India',
      panNumber: vendor.panNumber || '',
      nomineeName: vendor.nomineeName || '',
      nomineeRelationship: vendor.nomineeRelationship || '',
    });
    setIsEditing(true);
    setBanner({ type: '', text: '' });
  };

  const handleTitleBlurEdit = (field) => {
    setEditForm((prev) => ({
      ...prev,
      [field]: toTitleCase(prev[field] || ''),
    }));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setBanner({ type: '', text: '' });

    if (editForm.pinCode && !isValidPinCode(editForm.pinCode)) {
      setBanner({ type: 'error', text: 'PIN code must be 6 digits.' });
      return;
    }
    if (editForm.panNumber && !isValidPan(editForm.panNumber)) {
      setBanner({ type: 'error', text: 'Enter a valid 10-character PAN number (e.g. ABCDE1234F).' });
      return;
    }

    const payload = {};
    for (const key of Object.keys(FIELD_LABELS)) {
      if (!editableSet.has(key)) continue;
      if (key === 'panNumber') {
        payload[key] = sanitizePanInput(editForm[key] || '');
      } else if (key === 'phone' || key === 'pinCode' || key === 'vendorType') {
        payload[key] = String(editForm[key] || '').trim();
      } else {
        payload[key] = toTitleCase(editForm[key] || '');
      }
    }

    setSavingProfile(true);
    try {
      const res = await updateVendorProfile(payload);
      if (res?.success) {
        setVendor(res.data);
        setIsEditing(false);
        setBanner({
          type: 'success',
          text:
            res.message ||
            'Your changes have been submitted and are waiting for approval.',
        });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to save profile changes.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleNewServiceId = (id) => {
    setSelectedNewIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddServicesSubmit = async () => {
    if (selectedNewIds.length === 0) {
      setBanner({ type: 'error', text: 'Please select at least one service to add.' });
      return;
    }

    setSavingServices(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await addVendorServices(selectedNewIds);
      if (res?.success) {
        setVendor(res.data);
        setSelectedNewIds([]);
        setShowAddServices(false);
        setBanner({
          type: 'success',
          text: 'New services submitted. You can track their approval status below.',
        });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to add selected services.',
      });
    } finally {
      setSavingServices(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutVendor();
    } catch {
      // ignore
    }
    navigate('/vendors?mode=login');
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#FAF9F6] text-[#0A2540]">
        <div className="flex items-center gap-2 text-sm font-medium">
          <FiLoader className="animate-spin" size={18} />
          <span>Loading your vendor dashboard...</span>
        </div>
      </div>
    );
  }

  if (authRequired || !vendor) {
    return (
      <div className="min-h-[60vh] bg-[#FAF9F6] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-[#D8D8D2] rounded-sm p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#0A2540]">Vendor Sign In Required</h1>
          <p className="text-sm text-[#64748B]">
            Please sign in with your registered email and password to view your application status and manage services.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              to="/vendors?mode=login"
              className="px-5 py-2.5 bg-[#0A2540] text-white text-sm font-semibold rounded-xs"
            >
              Vendor Sign In
            </Link>
            <Link
              to="/vendors"
              className="px-5 py-2.5 bg-white border border-[#CBD5E1] text-[#334155] text-sm font-semibold rounded-xs"
            >
              New Registration
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const statusMeta = getVendorStatusMeta(vendor.status);
  const hasPendingEdits = Boolean(
    vendor.pendingChanges?.fields && Object.keys(vendor.pendingChanges.fields).length > 0
  );

  return (
    <div className="bg-[#FAF9F6] text-[#111822] min-h-screen pb-16">
      <Helmet>
        <title>Vendor Dashboard | Neevevara Private Limited</title>
      </Helmet>

      {/* Navy Corporate Header */}
      <section className="bg-[#0A2540] text-white py-8 sm:py-10 border-b border-[#163659]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                Vendor Dashboard
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Welcome, {vendor.contactPerson}
              </h1>
              <p className="text-sm text-slate-200 mt-1">
                {vendor.companyName ? `${vendor.companyName} • ` : ''}
                {vendor.vendorType} • Registered {formatDateShort(vendor.createdAt)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${statusMeta.classes}`}>
                {statusMeta.label}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3.5 py-2 bg-[#163659] hover:bg-[#1E4773] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <FiLogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {banner.text && (
          <div
            className={`p-4 rounded-xs border flex items-start justify-between gap-3 text-sm ${
              banner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === 'error' ? (
                <FiAlertCircle className="shrink-0 mt-0.5" size={16} />
              ) : (
                <FiCheck className="shrink-0 mt-0.5" size={16} />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner({ type: '', text: '' })}
              className="text-current opacity-70 hover:opacity-100"
            >
              <FiX size={16} />
            </button>
          </div>
        )}

        {/* Application Status & Admin Notes */}
        {(vendor.adminNotes || hasPendingEdits) && (
          <div className="space-y-3">
            {hasPendingEdits && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xs text-sm text-blue-900">
                <div className="font-semibold flex items-center gap-2">
                  <FiClock size={15} />
                  <span>Your changes have been submitted and are waiting for approval.</span>
                </div>
                <p className="text-xs text-blue-800 mt-1">
                  Your existing approved details remain active until Admin approves these edits:{' '}
                  {Object.keys(vendor.pendingChanges.fields)
                    .map((k) => FIELD_LABELS[k] || k)
                    .join(', ')}
                  .
                </p>
              </div>
            )}

            {vendor.adminNotes && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xs text-sm text-amber-900">
                <span className="font-semibold">Admin Review Note: </span>
                <span>{vendor.adminNotes}</span>
              </div>
            )}
          </div>
        )}

        {/* Quick Actions Bar */}
        <div className="bg-white border border-[#D8D8D2] rounded-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-[#64748B] block text-xs">Approved Services</span>
              <span className="font-bold text-lg text-[#0A2540]">{approvedServices.length}</span>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">Pending Review Services</span>
              <span className="font-bold text-lg text-amber-700">{pendingServices.length}</span>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">Application Status</span>
              <span className="font-semibold text-sm text-[#0A2540]">{statusMeta.label}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {portalSettings.allowProfileEdits && !isEditing && (
              <button
                type="button"
                onClick={startEditMode}
                className="px-4 py-2.5 bg-white border border-[#0A2540] text-[#0A2540] hover:bg-[#F1F5F9] text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <FiEdit2 size={14} />
                <span>Edit Profile</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowAddServices((prev) => !prev);
                setSelectedNewIds([]);
              }}
              className="px-4 py-2.5 bg-[#0A2540] hover:bg-[#073660] text-white text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <FiPlus size={15} />
              <span>Add More Services</span>
            </button>
          </div>
        </div>

        {/* Add More Services Panel */}
        {showAddServices && (
          <div className="bg-white border border-[#0A2540] rounded-sm p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0A2540]">Add More Services</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Select additional services you provide. Your existing approved services stay active.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddServices(false)}
                className="text-[#64748B] hover:text-[#0A2540]"
              >
                <FiX size={18} />
              </button>
            </div>

            {addableDisciplines.length > 0 && (
              <div className="relative">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" size={15} />
                <input
                  type="text"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  placeholder="Search additional services..."
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                />
              </div>
            )}

            {addableDisciplines.length === 0 ? (
              <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xs text-sm text-[#475569]">
                No additional eligible services are available to add right now.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {addableDisciplines.map((disc) => {
                  const selected = selectedNewIds.includes(disc._id);
                  return (
                    <button
                      key={disc._id}
                      type="button"
                      onClick={() => toggleNewServiceId(disc._id)}
                      className={`text-left p-3 rounded-xs border flex items-start gap-2.5 transition-colors ${
                        selected
                          ? 'bg-[#EFF6FF] border-[#0A2540] ring-1 ring-[#0A2540]'
                          : 'bg-white border-[#CBD5E1] hover:border-[#64748B]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-xs border flex items-center justify-center shrink-0 mt-0.5 ${
                          selected ? 'bg-[#0A2540] border-[#0A2540] text-white' : 'bg-white border-[#94A3B8]'
                        }`}
                      >
                        {selected && <FiCheck size={12} />}
                      </span>
                      <span className="text-sm font-medium text-[#0A2540]">{disc.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowAddServices(false)}
                className="px-4 py-2 bg-white border border-[#CBD5E1] text-sm font-medium text-[#334155] rounded-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingServices || selectedNewIds.length === 0}
                onClick={handleAddServicesSubmit}
                className="px-5 py-2 bg-[#0A2540] disabled:opacity-60 text-white text-sm font-semibold rounded-xs inline-flex items-center gap-2"
              >
                {savingServices && <FiLoader className="animate-spin" size={14} />}
                <span>Add Service</span>
              </button>
            </div>
          </div>
        )}

        {/* Services & Approval Status */}
        <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-[#0A2540] mb-1">Your Services</h2>
          <p className="text-xs text-[#64748B] mb-4">
            Each service shows whether it is Approved or Pending Review.
          </p>

          {(vendor.disciplines || []).length === 0 ? (
            <p className="text-sm text-[#64748B]">
              No services listed yet. Click &ldquo;Add More Services&rdquo; to select your services.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {vendor.disciplines.map((d) => {
                const meta = getVendorStatusMeta(d.status);
                return (
                  <div
                    key={String(d.disciplineId) || d.name}
                    className="p-3.5 border border-[#E2E8F0] bg-[#FAF9F6] rounded-xs flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#0A2540]">{d.name}</div>
                      {d.note && <div className="text-xs text-[#64748B] mt-0.5">{d.note}</div>}
                    </div>
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border shrink-0 ${meta.classes}`}>
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Profile Information / Edit Details */}
        {isEditing ? (
          <form onSubmit={handleSaveProfile} className="bg-white border border-[#0A2540] rounded-sm p-5 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0A2540]">Edit Details</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {portalSettings.requireApprovalForEdits
                    ? 'Edited fields are sent for Admin review without changing your approved profile until confirmed.'
                    : 'Update your details below and click Save Changes.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="text-[#64748B] hover:text-[#0A2540]"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Email — Always Locked */}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5 flex items-center gap-1.5">
                  <span>Email Address</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-normal text-[#64748B]">
                    <FiLock size={11} /> Cannot be edited
                  </span>
                </label>
                <input
                  type="text"
                  disabled
                  value={vendor.email}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1] rounded-xs cursor-not-allowed"
                />
              </div>

              {/* Aadhaar — Always Locked */}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5 flex items-center gap-1.5">
                  <span>Aadhaar Number</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-normal text-[#64748B]">
                    <FiLock size={11} /> Cannot be edited
                  </span>
                </label>
                <input
                  type="text"
                  disabled
                  value={vendor.aadhaarMasked || 'Not Provided'}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1] rounded-xs cursor-not-allowed"
                />
              </div>

              {Object.entries(FIELD_LABELS).map(([fieldKey, label]) => {
                if (fieldKey.startsWith('nominee') && !portalSettings.nomineeEnabled) return null;
                const canEdit = editableSet.has(fieldKey);
                const pendingVal = vendor.pendingChanges?.fields?.[fieldKey];

                return (
                  <div key={fieldKey} className={fieldKey === 'addressLine' ? 'sm:col-span-2' : ''}>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5 flex items-center justify-between gap-2">
                      <span>{label}</span>
                      {!canEdit && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-normal text-[#64748B]">
                          <FiLock size={11} /> Locked
                        </span>
                      )}
                      {pendingVal !== undefined && (
                        <span className="text-[11px] font-semibold text-blue-700">
                          Waiting Approval: {pendingVal}
                        </span>
                      )}
                    </label>

                    {fieldKey === 'vendorType' ? (
                      <select
                        disabled={!canEdit}
                        value={editForm[fieldKey] || ''}
                        onChange={(e) => setEditForm((p) => ({ ...p, [fieldKey]: e.target.value }))}
                        className={`w-full px-3.5 py-2.5 text-sm border rounded-xs focus:outline-none ${
                          canEdit
                            ? 'bg-white border-[#CBD5E1] focus:border-[#0A2540]'
                            : 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1] cursor-not-allowed'
                        }`}
                      >
                        {VENDOR_TYPE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        disabled={!canEdit}
                        inputMode={fieldKey === 'pinCode' ? 'numeric' : undefined}
                        value={editForm[fieldKey] || ''}
                        onChange={(e) => {
                          let val = e.target.value;
                          if (fieldKey === 'panNumber') val = sanitizePanInput(val);
                          else if (fieldKey === 'pinCode') val = sanitizePinInput(val);
                          else if (fieldKey === 'phone') val = sanitizePhoneInput(val);
                          setEditForm((p) => ({ ...p, [fieldKey]: val }));
                        }}
                        onBlur={() => {
                          if (!['panNumber', 'pinCode', 'phone'].includes(fieldKey)) {
                            handleTitleBlurEdit(fieldKey);
                          }
                        }}
                        className={`w-full px-3.5 py-2.5 text-sm border rounded-xs focus:outline-none ${
                          fieldKey === 'panNumber' ? 'uppercase' : ''
                        } ${
                          canEdit
                            ? 'bg-white border-[#CBD5E1] focus:border-[#0A2540]'
                            : 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1] cursor-not-allowed'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2.5 bg-white border border-[#CBD5E1] text-sm font-medium text-[#334155] rounded-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 bg-[#0A2540] hover:bg-[#073660] disabled:opacity-60 text-white text-sm font-semibold rounded-xs inline-flex items-center gap-2"
              >
                {savingProfile && <FiLoader className="animate-spin" size={14} />}
                <span>{savingProfile ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-3 text-sm">
              <h2 className="font-display text-base font-bold text-[#0A2540] border-b border-[#E2E8F0] pb-2.5">
                Basic & Identity Details
              </h2>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Full Name</span>
                <span className="font-medium text-[#0A2540]">{vendor.contactPerson}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Business / Company</span>
                <span className="font-medium text-[#0A2540]">{vendor.companyName || 'Individual'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Vendor Type</span>
                <span className="font-medium text-[#0A2540]">{vendor.vendorType}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Email Address</span>
                <span className="font-medium text-[#0A2540]">{vendor.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Mobile Number</span>
                <span className="font-medium text-[#0A2540]">{vendor.phone}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">PAN Number</span>
                <span className="font-medium text-[#0A2540]">{vendor.panNumber || 'Not Provided'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Aadhaar Number</span>
                <span className="font-medium text-[#0A2540]">{vendor.aadhaarMasked || 'Not Provided'}</span>
              </div>
            </div>

            <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-3 text-sm">
              <h2 className="font-display text-base font-bold text-[#0A2540] border-b border-[#E2E8F0] pb-2.5">
                Address & Nominee Details
              </h2>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Street Address</span>
                <span className="font-medium text-[#0A2540] text-right">{vendor.addressLine || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">City</span>
                <span className="font-medium text-[#0A2540]">{vendor.city}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">State</span>
                <span className="font-medium text-[#0A2540]">{vendor.state}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">PIN Code</span>
                <span className="font-medium text-[#0A2540]">{vendor.pinCode}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Country</span>
                <span className="font-medium text-[#0A2540]">{vendor.country || 'India'}</span>
              </div>
              {portalSettings.nomineeEnabled && (
                <>
                  <div className="pt-2 border-t border-[#F1F5F9] flex justify-between gap-2">
                    <span className="text-[#64748B]">Nominee Name</span>
                    <span className="font-medium text-[#0A2540]">{vendor.nomineeName || 'Not Provided'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">Relationship</span>
                    <span className="font-medium text-[#0A2540]">{vendor.nomineeRelationship || 'Not Provided'}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VendorDashboard;
