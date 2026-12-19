import { useCallback, useEffect, useState } from 'react';
import {
  FiCheck,
  FiClock,
  FiEdit2,
  FiEye,
  FiEyeOff,
  FiLoader,
  FiPlus,
  FiSearch,
  FiShield,
  FiSliders,
  FiX,
  FiAlertCircle,
} from 'react-icons/fi';
import {
  createAdminDiscipline,
  fetchAdminDisciplines,
  fetchAdminVendor,
  fetchAdminVendors,
  fetchVendorPortalSettings,
  revealVendorIdentity,
  reviewVendorChanges,
  seedDefaultDisciplines,
  toggleAdminDiscipline,
  updateAdminDiscipline,
  updateAdminVendorStatus,
  toggleAdminVendorInternal,
  updateVendorPortalSettings,
  updateVendorServiceStatus,
} from '../../services/vendor.api';
import { formatDateShort, getVendorStatusMeta, toTitleCase } from '../../utils/textFormat';

const VENDOR_TYPES = [
  'Contractor',
  'Supplier',
  'Material Supplier',
  'Skilled Worker',
  'Labour',
  'Engineer / Consultant',
  'Freelancer',
  'Company / Firm',
  'Other',
];

const STATUS_FILTERS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending-review', label: 'Pending Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'on-hold', label: 'On Hold' },
  { value: 'changes-pending-approval', label: 'Changes Pending Approval' },
  { value: 'changes-requested', label: 'Changes Requested' },
  { value: 'rejected', label: 'Rejected' },
];

const FIELD_LABELS = {
  contactPerson: 'Full Name',
  companyName: 'Business / Company Name',
  phone: 'Mobile Number',
  vendorType: 'Vendor Type',
  vendorTypes: 'Vendor Types',
  addressLine: 'Street Address',
  city: 'City',
  state: 'State',
  pinCode: 'PIN Code',
  country: 'Country',
  panNumber: 'PAN Number',
  gstNumber: 'GST Number',
  nomineeName: 'Nominee Name',
  nomineeRelationship: 'Nominee Relationship',
};

const AdminVendors = () => {
  const [activeTab, setActiveTab] = useState('vendors'); // 'vendors' | 'disciplines' | 'settings'
  const [banner, setBanner] = useState({ type: '', text: '' });

  // Vendor listing state
  const [vendors, setVendors] = useState([]);
  const [loadingVendors, setLoadingVendors] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    disciplineId: '',
    vendorType: '',
    status: '',
    location: '',
    internalOnly: false,
  });

  // Vendor detail drawer state
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [revealedAadhaar, setRevealedAadhaar] = useState(null);
  const [revealingAadhaar, setRevealingAadhaar] = useState(false);
  const [adminNote, setAdminNote] = useState('');
  const [approveServicesToo, setApproveServicesToo] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmServiceDisable, setConfirmServiceDisable] = useState(null); // { disciplineId, name, nextStatus }

  // Discipline management state
  const [disciplines, setDisciplines] = useState([]);
  const [loadingDisciplines, setLoadingDisciplines] = useState(false);
  const [newDiscipline, setNewDiscipline] = useState({
    name: '',
    description: '',
    applicableTypes: ['all'],
  });
  const [editingDisciplineId, setEditingDisciplineId] = useState(null);
  const [editDisciplineForm, setEditDisciplineForm] = useState({
    name: '',
    description: '',
    applicableTypes: ['all'],
  });
  const [savingDiscipline, setSavingDiscipline] = useState(false);

  // Settings state
  const [portalSettings, setPortalSettings] = useState({
    nomineeEnabled: true,
    nomineeRequired: false,
    allowProfileEdits: true,
    requireApprovalForEdits: true,
    editableFields: [],
  });
  const [availableEditableFields, setAvailableEditableFields] = useState([]);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadDisciplines = useCallback(async () => {
    setLoadingDisciplines(true);
    try {
      const res = await fetchAdminDisciplines();
      setDisciplines(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to load services list.',
      });
    } finally {
      setLoadingDisciplines(false);
    }
  }, []);

  const loadVendors = useCallback(async () => {
    setLoadingVendors(true);
    try {
      const params = { limit: 100 };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.disciplineId) params.disciplineId = filters.disciplineId;
      if (filters.vendorType) params.vendorType = filters.vendorType;
      if (filters.status) params.status = filters.status;
      if (filters.location.trim()) params.location = filters.location.trim();
      if (filters.internalOnly) params.isInternalVendor = 'true';

      const res = await fetchAdminVendors(params);
      setVendors(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to load vendors.',
      });
    } finally {
      setLoadingVendors(false);
    }
  }, [filters]);

  useEffect(() => {
    let active = true;
    const initMeta = async () => {
      try {
        const [discRes, settingsRes] = await Promise.all([
          fetchAdminDisciplines(),
          fetchVendorPortalSettings(),
        ]);
        if (!active) return;
        setDisciplines(Array.isArray(discRes?.data) ? discRes.data : []);
        if (settingsRes?.data) setPortalSettings(settingsRes.data);
        if (Array.isArray(settingsRes?.availableEditableFields)) {
          setAvailableEditableFields(settingsRes.availableEditableFields);
        }
      } catch {
        // errors handled when interacting with tabs
      } finally {
        if (active) setLoadingDisciplines(false);
      }
    };
    initMeta();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const runFetchVendors = async () => {
      try {
        const params = { limit: 100 };
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.disciplineId) params.disciplineId = filters.disciplineId;
        if (filters.vendorType) params.vendorType = filters.vendorType;
        if (filters.status) params.status = filters.status;
        if (filters.location.trim()) params.location = filters.location.trim();

        const res = await fetchAdminVendors(params);
        if (!active) return;
        setVendors(Array.isArray(res?.data) ? res.data : []);
      } catch (err) {
        if (!active) return;
        setBanner({
          type: 'error',
          text: err?.response?.data?.message || 'Unable to load vendors.',
        });
      } finally {
        if (active) setLoadingVendors(false);
      }
    };
    runFetchVendors();
    return () => {
      active = false;
    };
  }, [filters]);

  const openVendorDetail = async (vendorId) => {
    setLoadingDetail(true);
    setRevealedAadhaar(null);
    setConfirmServiceDisable(null);
    try {
      const res = await fetchAdminVendor(vendorId);
      setSelectedVendor(res?.data || null);
      setAdminNote(res?.data?.adminNotes || '');
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to open vendor details.',
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const syncUpdatedVendor = (updated) => {
    setSelectedVendor(updated);
    setVendors((prev) => prev.map((v) => (v._id === updated._id ? updated : v)));
  };

  const handleApplicationStatus = async (status) => {
    if (!selectedVendor) return;
    setActionLoading(true);
    try {
      const res = await updateAdminVendorStatus(selectedVendor._id, {
        status,
        adminNotes: adminNote.trim(),
        approveAllPendingDisciplines: status === 'approved' ? approveServicesToo : false,
      });
      if (res?.data) {
        syncUpdatedVendor(res.data);
        setBanner({ type: 'success', text: `Application marked as ${getVendorStatusMeta(status).label}.` });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to update application status.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleInternalVendor = async () => {
    if (!selectedVendor) return;
    setActionLoading(true);
    try {
      const res = await toggleAdminVendorInternal(selectedVendor._id, !selectedVendor.isInternalVendor);
      if (res?.data) {
        syncUpdatedVendor(res.data);
        setBanner({ type: 'success', text: res.message || 'Official badge updated.' });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to update official partner badge.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handlePendingChangesDecision = async (decision) => {
    if (!selectedVendor) return;
    setActionLoading(true);
    try {
      const res = await reviewVendorChanges(selectedVendor._id, {
        decision,
        note: adminNote.trim(),
      });
      if (res?.data) {
        syncUpdatedVendor(res.data);
        setBanner({ type: 'success', text: res.message || 'Changes reviewed.' });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to process profile changes.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleServiceAction = async (disciplineId, status) => {
    if (!selectedVendor) return;
    setActionLoading(true);
    try {
      const res = await updateVendorServiceStatus(selectedVendor._id, disciplineId, { status });
      if (res?.data) {
        syncUpdatedVendor(res.data);
        setConfirmServiceDisable(null);
        setBanner({ type: 'success', text: res.message || 'Service status updated.' });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to update service status.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRevealAadhaar = async () => {
    if (!selectedVendor) return;
    if (revealedAadhaar) {
      setRevealedAadhaar(null);
      return;
    }
    setRevealingAadhaar(true);
    try {
      const res = await revealVendorIdentity(selectedVendor._id);
      setRevealedAadhaar(res?.data?.aadhaarNumber || 'Not Provided');
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to retrieve identity details.',
      });
    } finally {
      setRevealingAadhaar(false);
    }
  };

  // Discipline Management Handlers
  const handleCreateDiscipline = async (e) => {
    e.preventDefault();
    const cleanName = toTitleCase(newDiscipline.name);
    if (!cleanName) return;

    setSavingDiscipline(true);
    try {
      await createAdminDiscipline({
        name: cleanName,
        description: newDiscipline.description.trim(),
        applicableTypes: newDiscipline.applicableTypes,
      });
      setNewDiscipline({ name: '', description: '', applicableTypes: ['all'] });
      await loadDisciplines();
      setBanner({ type: 'success', text: `Service "${cleanName}" added.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to add service.',
      });
    } finally {
      setSavingDiscipline(false);
    }
  };

  const startEditDiscipline = (disc) => {
    setEditingDisciplineId(disc._id);
    setEditDisciplineForm({
      name: disc.name,
      description: disc.description || '',
      applicableTypes: Array.isArray(disc.applicableTypes) ? disc.applicableTypes : ['all'],
    });
  };

  const handleSaveDisciplineEdit = async (id) => {
    setSavingDiscipline(true);
    try {
      await updateAdminDiscipline(id, {
        name: toTitleCase(editDisciplineForm.name),
        description: editDisciplineForm.description.trim(),
        applicableTypes: editDisciplineForm.applicableTypes,
      });
      setEditingDisciplineId(null);
      await loadDisciplines();
      await loadVendors();
      setBanner({ type: 'success', text: 'Service updated.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to update service.',
      });
    } finally {
      setSavingDiscipline(false);
    }
  };

  const handleToggleDiscipline = async (id) => {
    try {
      await toggleAdminDiscipline(id);
      await loadDisciplines();
      setBanner({ type: 'success', text: 'Service availability updated.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to update availability.',
      });
    }
  };

  const handleSeedDefaults = async () => {
    setSavingDiscipline(true);
    try {
      const res = await seedDefaultDisciplines();
      await loadDisciplines();
      setBanner({
        type: 'success',
        text: res?.created ? `Loaded ${res.created} starter service(s).` : 'Starter services already exist.',
      });
    } catch {
      setBanner({ type: 'error', text: 'Unable to load starter services.' });
    } finally {
      setSavingDiscipline(false);
    }
  };

  // Portal Settings Handlers
  const toggleEditableField = (fieldKey) => {
    setPortalSettings((prev) => {
      const current = prev.editableFields || [];
      const exists = current.includes(fieldKey);
      return {
        ...prev,
        editableFields: exists ? current.filter((f) => f !== fieldKey) : [...current, fieldKey],
      };
    });
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await updateAdminVendorPortalSettingsSafe(portalSettings);
      if (res?.data) setPortalSettings(res.data);
      setBanner({ type: 'success', text: 'Vendor portal settings saved.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to save settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const updateAdminVendorPortalSettingsSafe = (payload) => updateVendorPortalSettings(payload);

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A2540]">Vendor Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Review vendors, approve requested services and profile changes, and manage available services.
          </p>
        </div>

        <div className="inline-flex bg-[#F1F5F9] p-1 rounded-xs border border-[#E2E8F0] self-start">
          <button
            type="button"
            onClick={() => setActiveTab('vendors')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xs transition-colors ${
              activeTab === 'vendors' ? 'bg-[#0A2540] text-white' : 'text-[#475569] hover:text-[#0A2540]'
            }`}
          >
            Vendors ({vendors.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('disciplines')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xs transition-colors ${
              activeTab === 'disciplines' ? 'bg-[#0A2540] text-white' : 'text-[#475569] hover:text-[#0A2540]'
            }`}
          >
            Services ({disciplines.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-xs transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'settings' ? 'bg-[#0A2540] text-white' : 'text-[#475569] hover:text-[#0A2540]'
            }`}
          >
            <FiSliders size={13} />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          className={`p-3.5 rounded-xs border flex items-center justify-between gap-3 text-sm ${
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

      {/* TAB 1: VENDORS LISTING */}
      {activeTab === 'vendors' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white border border-[#E2E8F0] rounded-sm p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" size={14} />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                placeholder="Search vendor name or email..."
                className="w-full pl-8 pr-3 py-2 text-xs sm:text-sm border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
              />
            </div>

            <select
              value={filters.disciplineId}
              onChange={(e) => setFilters((f) => ({ ...f, disciplineId: e.target.value }))}
              className="px-3 py-2 text-xs sm:text-sm border border-[#CBD5E1] rounded-xs bg-white focus:outline-none focus:border-[#0A2540]"
            >
              <option value="">All Services / Disciplines</option>
              {disciplines.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={filters.vendorType}
              onChange={(e) => setFilters((f) => ({ ...f, vendorType: e.target.value }))}
              className="px-3 py-2 text-xs sm:text-sm border border-[#CBD5E1] rounded-xs bg-white focus:outline-none focus:border-[#0A2540]"
            >
              <option value="">All Vendor Types</option>
              {VENDOR_TYPES.map((vt) => (
                <option key={vt} value={vt}>
                  {vt}
                </option>
              ))}
            </select>

            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              className="px-3 py-2 text-xs sm:text-sm border border-[#CBD5E1] rounded-xs bg-white focus:outline-none focus:border-[#0A2540]"
            >
              {STATUS_FILTERS.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={filters.location}
              onChange={(e) => setFilters((f) => ({ ...f, location: e.target.value }))}
              placeholder="Filter by City or PIN code..."
              className="px-3 py-2 text-xs sm:text-sm border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#92400E] bg-[#FEF3C7] border border-[#F59E0B] px-3 py-1.5 rounded-xs cursor-pointer">
              <input
                type="checkbox"
                checked={filters.internalOnly}
                onChange={(e) => setFilters((f) => ({ ...f, internalOnly: e.target.checked }))}
              />
              <span>★ Show Neevevara Official / In-House Vendors Only</span>
            </label>
          </div>

          {/* Vendor Table — ONE Row per Vendor */}
          <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
            {loadingVendors ? (
              <div className="p-10 flex items-center justify-center gap-2 text-sm text-[#64748B]">
                <FiLoader className="animate-spin" size={16} />
                <span>Loading vendors...</span>
              </div>
            ) : vendors.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#64748B]">
                No vendors match the selected filters.
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4">Vendor Type</th>
                    <th className="py-3 px-4">Services Offered</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {vendors.map((v) => {
                    const meta = getVendorStatusMeta(v.status);
                    const hasPendingEdits = Boolean(
                      v.pendingChanges?.fields && Object.keys(v.pendingChanges.fields).length > 0
                    );
                    const pendingSvcCount = (v.disciplines || []).filter(
                      (d) => d.status === 'pending-review'
                    ).length;

                    return (
                      <tr key={v._id} className="hover:bg-[#FAF9F6] transition-colors">
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-semibold text-[#0A2540] flex flex-wrap items-center gap-1.5">
                            <span>{v.companyName || v.contactPerson}</span>
                            {v.isInternalVendor && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] rounded-xs">
                                ★ Neevevara Official
                              </span>
                            )}
                          </div>
                          {v.companyName && (
                            <div className="text-xs text-[#475569]">{v.contactPerson}</div>
                          )}
                          <div className="text-xs text-[#64748B]">{v.email}</div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs sm:text-sm text-[#334155]">
                          {(Array.isArray(v.vendorTypes) && v.vendorTypes.length > 0 ? v.vendorTypes : [v.vendorType]).join(', ')}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          {Array.isArray(v.disciplines) && v.disciplines.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {v.disciplines.map((d) => {
                                const dMeta = getVendorStatusMeta(d.status);
                                return (
                                  <span
                                    key={String(d.disciplineId) || d.name}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-xs border ${dMeta.classes}`}
                                    title={`${d.name}: ${dMeta.label}`}
                                  >
                                    <span>{d.name}</span>
                                    {d.status === 'pending-review' && (
                                      <FiClock size={11} className="shrink-0" />
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-xs text-[#64748B]">
                              {v.tradeCategory?.replace(/-/g, ' ') || '—'}
                            </span>
                          )}
                          {pendingSvcCount > 0 && v.status === 'approved' && (
                            <div className="text-[11px] text-amber-700 font-medium mt-1">
                              {pendingSvcCount} new service request
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs sm:text-sm text-[#334155]">
                          <div>{v.city}, {v.state}</div>
                          <div className="text-xs text-[#64748B]">PIN: {v.pinCode}</div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <span className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded-full border ${meta.classes}`}>
                            {meta.label}
                          </span>
                          {hasPendingEdits && (
                            <div className="text-[11px] text-blue-700 font-medium mt-1">
                              Profile edits waiting
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right">
                          <button
                            type="button"
                            onClick={() => openVendorDetail(v._id)}
                            className="px-3 py-1.5 bg-[#0A2540] hover:bg-[#073660] text-white text-xs font-semibold rounded-xs transition-colors"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SERVICES & DISCIPLINES MANAGEMENT */}
      {activeTab === 'disciplines' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E2E8F0] rounded-sm p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0A2540]">Add Service</h2>
                <p className="text-xs text-[#64748B]">
                  Services added here appear in the Vendor Registration and Add More Services forms.
                </p>
              </div>
              {disciplines.length === 0 && (
                <button
                  type="button"
                  onClick={handleSeedDefaults}
                  disabled={savingDiscipline}
                  className="px-3.5 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs"
                >
                  Load Starter Services
                </button>
              )}
            </div>

            <form onSubmit={handleCreateDiscipline} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#334155] mb-1">Service Name *</label>
                <input
                  type="text"
                  required
                  value={newDiscipline.name}
                  onChange={(e) => setNewDiscipline((p) => ({ ...p, name: e.target.value }))}
                  onBlur={() => setNewDiscipline((p) => ({ ...p, name: toTitleCase(p.name) }))}
                  placeholder="e.g. Carpentry Work"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-[#334155] mb-1">Short Description</label>
                <input
                  type="text"
                  value={newDiscipline.description}
                  onChange={(e) => setNewDiscipline((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Brief description shown to vendors"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={savingDiscipline}
                  className="w-full py-2 px-4 bg-[#0A2540] hover:bg-[#073660] text-white text-sm font-semibold rounded-xs inline-flex items-center justify-center gap-1.5"
                >
                  <FiPlus size={15} />
                  <span>Add Service</span>
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
            {loadingDisciplines ? (
              <div className="p-8 text-center text-sm text-[#64748B]">Loading services...</div>
            ) : disciplines.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B]">
                No services configured yet. Add a service above or load starter services.
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    <th className="py-3 px-4">Service Name</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Vendors</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {disciplines.map((d) => {
                    const isEditingRow = editingDisciplineId === d._id;
                    return (
                      <tr key={d._id}>
                        <td className="py-3 px-4 font-medium text-[#0A2540]">
                          {isEditingRow ? (
                            <input
                              type="text"
                              value={editDisciplineForm.name}
                              onChange={(e) => setEditDisciplineForm((p) => ({ ...p, name: e.target.value }))}
                              className="w-full px-2.5 py-1.5 text-sm border border-[#0A2540] rounded-xs"
                            />
                          ) : (
                            d.name
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#64748B]">
                          {isEditingRow ? (
                            <input
                              type="text"
                              value={editDisciplineForm.description}
                              onChange={(e) =>
                                setEditDisciplineForm((p) => ({ ...p, description: e.target.value }))
                              }
                              className="w-full px-2.5 py-1.5 text-sm border border-[#CBD5E1] rounded-xs"
                            />
                          ) : (
                            d.description || '—'
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#334155]">{d.vendorCount || 0}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${
                              d.isActive
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-300'
                            }`}
                          >
                            {d.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          {isEditingRow ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSaveDisciplineEdit(d._id)}
                                className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                              >
                                Save Changes
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingDisciplineId(null)}
                                className="px-3 py-1 bg-white border border-[#CBD5E1] text-xs font-medium rounded-xs"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditDiscipline(d)}
                                className="px-2.5 py-1 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-xs font-medium rounded-xs inline-flex items-center gap-1"
                              >
                                <FiEdit2 size={12} /> Edit Details
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleDiscipline(d._id)}
                                className="px-2.5 py-1 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-xs font-medium rounded-xs"
                              >
                                {d.isActive ? 'Disable' : 'Enable'}
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SETTINGS (CONFIGURABLE NOMINEE & EDIT RULES) */}
      {activeTab === 'settings' && (
        <div className="bg-white border border-[#E2E8F0] rounded-sm p-6 max-w-3xl space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0A2540]">Registration & Profile Settings</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Configure nominee fields and control what vendors are allowed to edit.
            </p>
          </div>

          <div className="space-y-4">
            <label className="flex items-start gap-3 p-3.5 border border-[#E2E8F0] rounded-xs cursor-pointer">
              <input
                type="checkbox"
                checked={portalSettings.nomineeEnabled}
                onChange={(e) =>
                  setPortalSettings((p) => ({ ...p, nomineeEnabled: e.target.checked }))
                }
                className="mt-0.5"
              />
              <div>
                <div className="text-sm font-semibold text-[#0A2540]">Show Nominee Details Section</div>
                <div className="text-xs text-[#64748B]">Include Nominee Name and Relationship fields on registration and dashboard.</div>
              </div>
            </label>

            {portalSettings.nomineeEnabled && (
              <label className="flex items-start gap-3 p-3.5 border border-[#E2E8F0] rounded-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={portalSettings.nomineeRequired}
                  onChange={(e) =>
                    setPortalSettings((p) => ({ ...p, nomineeRequired: e.target.checked }))
                  }
                  className="mt-0.5"
                />
                <div>
                  <div className="text-sm font-semibold text-[#0A2540]">Make Nominee Details Mandatory</div>
                  <div className="text-xs text-[#64748B]">Require vendors to fill Nominee Name and Relationship before submitting.</div>
                </div>
              </label>
            )}

            <label className="flex items-start gap-3 p-3.5 border border-[#E2E8F0] rounded-xs cursor-pointer">
              <input
                type="checkbox"
                checked={portalSettings.allowProfileEdits}
                onChange={(e) =>
                  setPortalSettings((p) => ({ ...p, allowProfileEdits: e.target.checked }))
                }
                className="mt-0.5"
              />
              <div>
                <div className="text-sm font-semibold text-[#0A2540]">Allow Vendors to Edit Profile</div>
                <div className="text-xs text-[#64748B]">Let signed-in vendors submit updates to selected profile fields.</div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 border border-[#E2E8F0] rounded-xs cursor-pointer">
              <input
                type="checkbox"
                checked={portalSettings.requireApprovalForEdits}
                onChange={(e) =>
                  setPortalSettings((p) => ({ ...p, requireApprovalForEdits: e.target.checked }))
                }
                className="mt-0.5"
              />
              <div>
                <div className="text-sm font-semibold text-[#0A2540]">Require Admin Approval for Profile Edits</div>
                <div className="text-xs text-[#64748B]">Hold vendor profile edits as pending requests until Admin clicks Approve.</div>
              </div>
            </label>
          </div>

          {portalSettings.allowProfileEdits && availableEditableFields.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#334155] mb-2">Fields Vendors Can Edit:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableEditableFields.map((fieldKey) => (
                  <label
                    key={fieldKey}
                    className="flex items-center gap-2 text-xs sm:text-sm text-[#334155] p-2 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={(portalSettings.editableFields || []).includes(fieldKey)}
                      onChange={() => toggleEditableField(fieldKey)}
                    />
                    <span>{FIELD_LABELS[fieldKey] || fieldKey}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSaveSettings}
              className="px-6 py-2.5 bg-[#0A2540] hover:bg-[#073660] text-white text-sm font-semibold rounded-xs"
            >
              {savingSettings ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}

      {/* VENDOR DETAILS DRAWER / MODAL */}
      {(selectedVendor || loadingDetail) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="w-full max-w-3xl bg-white h-full overflow-y-auto shadow-xl border-l border-[#E2E8F0] flex flex-col">
            {loadingDetail ? (
              <div className="flex-1 flex items-center justify-center gap-2 text-sm text-[#64748B]">
                <FiLoader className="animate-spin" size={18} />
                <span>Loading vendor details...</span>
              </div>
            ) : selectedVendor ? (
              <div className="p-5 sm:p-7 space-y-6">
                {/* Drawer Header */}
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-xl font-bold text-[#0A2540]">
                        {selectedVendor.companyName || selectedVendor.contactPerson}
                      </h2>
                      {selectedVendor.isInternalVendor && (
                        <span className="px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
                          ★ Neevevara Official Partner
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${
                          getVendorStatusMeta(selectedVendor.status).classes
                        }`}
                      >
                        {getVendorStatusMeta(selectedVendor.status).label}
                      </span>
                    </div>
                    <div className="mt-2">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={handleToggleInternalVendor}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-xs border transition-colors ${
                          selectedVendor.isInternalVendor
                            ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E] hover:bg-amber-200'
                            : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#0A2540]'
                        }`}
                      >
                        {selectedVendor.isInternalVendor
                          ? '★ Official Neevevara Vendor (Click to Remove)'
                          : '☆ Mark as Neevevara Official Vendor'}
                      </button>
                    </div>
                    <p className="text-xs text-[#64748B] mt-1">
                      Submitted {formatDateShort(selectedVendor.createdAt)} •{' '}
                      {(Array.isArray(selectedVendor.vendorTypes) && selectedVendor.vendorTypes.length > 0
                        ? selectedVendor.vendorTypes
                        : [selectedVendor.vendorType]
                      ).join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVendor(null);
                      setRevealedAadhaar(null);
                    }}
                    className="p-1.5 text-[#64748B] hover:text-[#0A2540]"
                    aria-label="Close vendor details"
                  >
                    <FiX size={20} />
                  </button>
                </div>

                {/* Pending Profile Change Requests */}
                {selectedVendor.pendingChanges?.fields &&
                  Object.keys(selectedVendor.pendingChanges.fields).length > 0 && (
                    <div className="p-4 bg-blue-50 border border-blue-200 rounded-xs space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-blue-900">Pending Profile Changes</div>
                          <div className="text-xs text-blue-800">
                            Submitted {formatDateShort(selectedVendor.pendingChanges.submittedAt)}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handlePendingChangesDecision('approve')}
                            className="px-3.5 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handlePendingChangesDecision('reject')}
                            className="px-3.5 py-1.5 bg-white border border-red-300 text-red-700 text-xs font-semibold rounded-xs"
                          >
                            Reject
                          </button>
                        </div>
                      </div>

                      <div className="bg-white border border-blue-100 rounded-xs divide-y divide-slate-100 text-xs">
                        {Object.entries(selectedVendor.pendingChanges.fields).map(([key, newVal]) => (
                          <div key={key} className="p-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <span className="font-semibold text-[#334155]">
                              {FIELD_LABELS[key] || key}
                            </span>
                            <span className="text-[#64748B]">
                              Current: {selectedVendor[key] || '—'}
                            </span>
                            <span className="font-semibold text-blue-800">
                              Requested: {newVal || '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* 1-3 & 7-8. Basic, Contact, Address, Nominee & Restricted Identity */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-2">
                    <h3 className="font-semibold text-[#0A2540] border-b border-[#E2E8F0] pb-1.5">
                      Basic & Contact Details
                    </h3>
                    <div><span className="text-[#64748B]">Full Name:</span> {selectedVendor.contactPerson}</div>
                    <div><span className="text-[#64748B]">Business Name:</span> {selectedVendor.companyName || 'Individual'}</div>
                    <div><span className="text-[#64748B]">Vendor Types:</span> {(selectedVendor.vendorTypes || [selectedVendor.vendorType]).join(', ')}</div>
                    <div><span className="text-[#64748B]">Email:</span> {selectedVendor.email}</div>
                    <div><span className="text-[#64748B]">Mobile:</span> {selectedVendor.phone}</div>
                    {Array.isArray(selectedVendor.documents) && selectedVendor.documents.length > 0 && (
                      <div className="pt-2 border-t border-[#E2E8F0]">
                        <span className="text-xs font-semibold text-[#0A2540] block mb-1">Uploaded Documents:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedVendor.documents.map((doc, idx) => (
                            <a key={doc.url + idx} href={doc.url} target="_blank" rel="noopener noreferrer" className="text-xs text-[#07558F] underline bg-white px-2 py-0.5 border border-[#CBD5E1] rounded-xs">
                              {doc.label || 'View File'}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-2">
                    <h3 className="font-semibold text-[#0A2540] border-b border-[#E2E8F0] pb-1.5">
                      Complete Address
                    </h3>
                    <div>{selectedVendor.addressLine || '—'}</div>
                    <div>{selectedVendor.city}, {selectedVendor.state}</div>
                    <div>PIN: {selectedVendor.pinCode}</div>
                    <div>{selectedVendor.country || 'India'}</div>
                  </div>

                  <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-2">
                    <h3 className="font-semibold text-[#0A2540] border-b border-[#E2E8F0] pb-1.5 flex items-center gap-1.5">
                      <FiShield size={14} />
                      <span>Identity Information</span>
                    </h3>
                    <div><span className="text-[#64748B]">PAN Number:</span> {selectedVendor.panNumber || 'Not Provided'}</div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <span className="text-[#64748B]">Aadhaar:</span>{' '}
                        <span className="font-mono font-medium">
                          {revealedAadhaar || selectedVendor.aadhaarMasked || 'Not Provided'}
                        </span>
                      </div>
                      {selectedVendor.hasAadhaar && (
                        <button
                          type="button"
                          onClick={handleRevealAadhaar}
                          disabled={revealingAadhaar}
                          className="px-2.5 py-1 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-xs font-medium rounded-xs inline-flex items-center gap-1"
                        >
                          {revealedAadhaar ? <FiEyeOff size={12} /> : <FiEye size={12} />}
                          <span>{revealedAadhaar ? 'Hide Aadhaar' : 'View Aadhaar'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-2">
                    <h3 className="font-semibold text-[#0A2540] border-b border-[#E2E8F0] pb-1.5">
                      Nominee Information
                    </h3>
                    <div><span className="text-[#64748B]">Nominee Name:</span> {selectedVendor.nomineeName || 'Not Provided'}</div>
                    <div><span className="text-[#64748B]">Relationship:</span> {selectedVendor.nomineeRelationship || 'Not Provided'}</div>
                  </div>
                </div>

                {/* 4. Selected Services & Per-Service Approval / Removal */}
                <div className="border border-[#E2E8F0] rounded-xs p-4 space-y-3">
                  <div>
                    <h3 className="font-semibold text-sm text-[#0A2540]">Services / Disciplines</h3>
                    <p className="text-xs text-[#64748B]">Approve new services or disable/remove access individually.</p>
                  </div>

                  {confirmServiceDisable && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <span className="text-amber-900 font-medium">
                        Confirm updating access for <strong>{confirmServiceDisable.name}</strong>?
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() =>
                            handleServiceAction(
                              confirmServiceDisable.disciplineId,
                              confirmServiceDisable.nextStatus
                            )
                          }
                          className="px-3 py-1 bg-red-600 text-white font-semibold rounded-xs"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmServiceDisable(null)}
                          className="px-3 py-1 bg-white border border-[#CBD5E1] rounded-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {(selectedVendor.disciplines || []).length === 0 ? (
                    <p className="text-xs text-[#64748B]">No multi-discipline entries recorded.</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedVendor.disciplines.map((d) => {
                        const meta = getVendorStatusMeta(d.status);
                        return (
                          <div
                            key={String(d.disciplineId) || d.name}
                            className="p-3 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="text-sm font-semibold text-[#0A2540]">{d.name}</span>
                              <span className={`px-2 py-0.5 text-xs font-semibold rounded-full border ${meta.classes}`}>
                                {meta.label}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {d.status !== 'approved' && (
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => handleServiceAction(d.disciplineId, 'approved')}
                                  className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                                >
                                  Approve Service
                                </button>
                              )}
                              {d.status === 'pending-review' && (
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() =>
                                    setConfirmServiceDisable({
                                      disciplineId: d.disciplineId,
                                      name: d.name,
                                      nextStatus: 'rejected',
                                    })
                                  }
                                  className="px-3 py-1 bg-white border border-red-300 text-red-700 text-xs font-semibold rounded-xs"
                                >
                                  Reject
                                </button>
                              )}
                              {d.status === 'approved' && (
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() =>
                                    setConfirmServiceDisable({
                                      disciplineId: d.disciplineId,
                                      name: d.name,
                                      nextStatus: 'disabled',
                                    })
                                  }
                                  className="px-3 py-1 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-xs"
                                >
                                  Disable Access
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Overall Application Review Actions */}
                <div className="border border-[#E2E8F0] rounded-xs p-4 space-y-3">
                  <h3 className="font-semibold text-sm text-[#0A2540]">Application Review</h3>
                  <textarea
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Optional note or reason for the vendor..."
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                  />

                  <label className="flex items-center gap-2 text-xs text-[#334155]">
                    <input
                      type="checkbox"
                      checked={approveServicesToo}
                      onChange={(e) => setApproveServicesToo(e.target.checked)}
                    />
                    <span>When clicking Approve Application, also approve pending services</span>
                  </label>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleApplicationStatus('approved')}
                      className="px-4 py-2 bg-[#0A2540] hover:bg-[#073660] text-white text-xs sm:text-sm font-semibold rounded-xs"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleApplicationStatus('on-hold')}
                      className="px-4 py-2 bg-slate-100 border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold rounded-xs"
                    >
                      Put On Hold
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleApplicationStatus('changes-requested')}
                      className="px-4 py-2 bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm font-semibold rounded-xs"
                    >
                      Request Changes
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleApplicationStatus('rejected')}
                      className="px-4 py-2 bg-red-50 border border-red-300 text-red-700 text-xs sm:text-sm font-semibold rounded-xs"
                    >
                      Reject
                    </button>
                  </div>
                </div>

                {/* 9. Editing & Audit History */}
                <div className="border border-[#E2E8F0] rounded-xs p-4 space-y-3">
                  <h3 className="font-semibold text-sm text-[#0A2540]">Application Editing History</h3>
                  {(selectedVendor.editHistory || []).length === 0 ? (
                    <p className="text-xs text-[#64748B]">No activity recorded yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {[...(selectedVendor.editHistory || [])].reverse().map((item, idx) => (
                        <div key={idx} className="p-2.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-xs">
                          <div className="flex justify-between gap-2 font-semibold text-[#0A2540]">
                            <span>{item.action}</span>
                            <span className="text-[#64748B] font-normal">{formatDateShort(item.timestamp)}</span>
                          </div>
                          {item.summary && <div className="text-[#334155] mt-0.5">{item.summary}</div>}
                          {item.note && <div className="text-[#64748B] mt-0.5">Note: {item.note}</div>}
                          <div className="text-[11px] text-[#64748B] mt-0.5">
                            By {item.actorName || item.actorType}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminVendors;
