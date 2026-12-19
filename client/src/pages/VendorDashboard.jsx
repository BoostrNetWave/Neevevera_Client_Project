import { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiCheck,
  FiClock,
  FiEdit2,
  FiLoader,
  FiLogOut,
  FiPlus,
  FiAlertCircle,
  FiLock,
  FiX,
  FiBriefcase,
  FiFileText,
  FiMessageSquare,
  FiCreditCard,
  FiUpload,
  FiDownload,
  FiArrowLeft,
  FiMapPin,
  FiCalendar,
  FiSend,
  FiFolder,
  FiUser,
  FiHome,
} from 'react-icons/fi';
import {
  addVendorProjectDocument,
  addVendorServices,
  applyToVendorTender,
  fetchMyVendorApplications,
  fetchMyVendorPayments,
  fetchMyVendorProjectDetail,
  fetchMyVendorProjects,
  fetchPublicDisciplines,
  fetchVendorAvailableTenders,
  fetchVendorMe,
  logoutVendor,
  postVendorProjectMessage,
  updateVendorProfile,
  uploadVendorPortalFile,
} from '../services/vendor.api';
import {
  formatDateShort,
  formatInr,
  getPortalStatusMeta,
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
  'Supplier',
  'Material Supplier',
  'Skilled Worker',
  'Labour',
  'Engineer / Consultant',
  'Freelancer',
  'Company / Firm',
  'Other',
];

const FIELD_LABELS = {
  contactPerson: 'Full Name',
  companyName: 'Business / Company Name',
  phone: 'Mobile Number',
  vendorTypes: 'Vendor Types',
  addressLine: 'House / Building / Street Address',
  city: 'City',
  state: 'State',
  pinCode: 'PIN Code',
  country: 'Country',
  panNumber: 'PAN Number',
  nomineeName: 'Nominee Name',
  nomineeRelationship: 'Relationship with Nominee',
};

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: FiHome },
  { id: 'tenders', label: 'Available Tenders', icon: FiBriefcase },
  { id: 'applications', label: 'My Applications', icon: FiFileText },
  { id: 'projects', label: 'My Projects', icon: FiFolder },
  { id: 'messages', label: 'Messages', icon: FiMessageSquare },
  { id: 'documents', label: 'Agreements & Documents', icon: FiUpload },
  { id: 'payments', label: 'Payments', icon: FiCreditCard },
  { id: 'profile', label: 'My Profile', icon: FiUser },
];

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

  // Portal sections data
  const [activeTab, setActiveTab] = useState('dashboard');
  const [tenders, setTenders] = useState([]);
  const [applications, setApplications] = useState([]);
  const [projects, setProjects] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentSummary, setPaymentSummary] = useState({ totalPaid: 0, totalTransactions: 0 });

  // Selected Tender & Quote modal/panel
  const [selectedTender, setSelectedTender] = useState(null);
  const [quoteForm, setQuoteForm] = useState({
    quotationAmount: '',
    completionTime: '',
    proposedStartDate: '',
    workIncluded: '',
    workExcluded: '',
    message: '',
    attachments: [],
  });
  const [uploadingQuoteFile, setUploadingQuoteFile] = useState(false);
  const [submittingQuote, setSubmittingQuote] = useState(false);

  // Selected Project Workspace
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [workspaceData, setWorkspaceData] = useState(null); // { project, payments, totalPaid }
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceSubTab, setWorkspaceSubTab] = useState('overview'); // 'overview' | 'messages' | 'documents' | 'updates' | 'payments'

  // Workspace Message form
  const [msgText, setMsgText] = useState('');
  const [msgFiles, setMsgFiles] = useState([]);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Workspace Agreement / Document upload
  const [docForm, setDocForm] = useState({ projectId: '', title: '', category: 'agreement', url: '', mimeType: '' });
  const [uploadingProjectDoc, setUploadingProjectDoc] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);

  // Profile / Add Services
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [showAddServices, setShowAddServices] = useState(false);
  const [selectedNewIds, setSelectedNewIds] = useState([]);
  const [savingServices, setSavingServices] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const loadPortalOverview = useCallback(async () => {
    const [tendersRes, appsRes, projRes, payRes] = await Promise.allSettled([
      fetchVendorAvailableTenders(),
      fetchMyVendorApplications(),
      fetchMyVendorProjects(),
      fetchMyVendorPayments(),
    ]);

    if (tendersRes.status === 'fulfilled') {
      setTenders(Array.isArray(tendersRes.value?.data) ? tendersRes.value.data : []);
    }
    if (appsRes.status === 'fulfilled') {
      setApplications(Array.isArray(appsRes.value?.data) ? appsRes.value.data : []);
    }
    if (projRes.status === 'fulfilled') {
      setProjects(Array.isArray(projRes.value?.data) ? projRes.value.data : []);
    }
    if (payRes.status === 'fulfilled') {
      setPayments(Array.isArray(payRes.value?.data) ? payRes.value.data : []);
      setPaymentSummary(payRes.value?.summary || { totalPaid: 0, totalTransactions: 0 });
    }
  }, []);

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

        const typesParam = Array.isArray(vendorData?.vendorTypes) && vendorData.vendorTypes.length > 0
          ? vendorData.vendorTypes
          : vendorData?.vendorType || '';

        const [discRes] = await Promise.all([
          fetchPublicDisciplines(typesParam),
          loadPortalOverview(),
        ]);
        if (!mounted) return;
        setAvailableDisciplines(Array.isArray(discRes?.data) ? discRes.data : []);
      } catch (err) {
        if (!mounted) return;
        if (err?.response?.status === 401) {
          setAuthRequired(true);
        } else {
          setBanner({
            type: 'error',
            text: err?.response?.data?.message || 'Unable to load your vendor portal.',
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
  }, [loadPortalOverview]);

  const openProjectWorkspace = async (projectId, preferredSubTab = 'overview') => {
    setActiveTab('projects');
    setActiveProjectId(projectId);
    setWorkspaceSubTab(preferredSubTab);
    setLoadingWorkspace(true);
    try {
      const res = await fetchMyVendorProjectDetail(projectId);
      setWorkspaceData(res?.data || null);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to open project workspace.',
      });
    } finally {
      setLoadingWorkspace(false);
    }
  };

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
    return availableDisciplines.filter((d) => {
      const existing = existingDisciplineMap.get(String(d._id));
      const alreadyActiveOrPending =
        existing && (existing.status === 'approved' || existing.status === 'pending-review');
      return !alreadyActiveOrPending;
    });
  }, [availableDisciplines, existingDisciplineMap]);

  const approvedServices = useMemo(
    () => (vendor?.disciplines || []).filter((d) => d.status === 'approved'),
    [vendor?.disciplines]
  );

  const pendingServices = useMemo(
    () => (vendor?.disciplines || []).filter((d) => d.status === 'pending-review'),
    [vendor?.disciplines]
  );

  // All documents across all projects
  const allProjectDocuments = useMemo(() => {
    const list = [];
    for (const p of projects) {
      for (const doc of p.documents || []) {
        list.push({
          ...doc,
          projectId: p._id,
          projectCode: p.projectCode,
          projectTitle: p.title,
        });
      }
    }
    return list.sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
  }, [projects]);

  const openQuoteModal = (tender) => {
    setSelectedTender(tender);
    setQuoteForm({
      quotationAmount: '',
      completionTime: '',
      proposedStartDate: '',
      workIncluded: '',
      workExcluded: '',
      message: '',
      attachments: [],
    });
    setBanner({ type: '', text: '' });
  };

  const handleQuoteFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Quotation file exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    setUploadingQuoteFile(true);
    try {
      const res = await uploadVendorPortalFile(file, 'vendorDocument');
      if (res?.url) {
        setQuoteForm((prev) => ({
          ...prev,
          attachments: [
            ...prev.attachments,
            { title: file.name, url: res.url, publicId: res.publicId || '', mimeType: res.mimeType || file.type },
          ],
        }));
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.error || err?.response?.data?.message || 'Upload failed (PDF, JPG, PNG up to 10 MB).',
      });
    } finally {
      setUploadingQuoteFile(false);
      e.target.value = '';
    }
  };

  const handleSubmitQuotation = async (e) => {
    e.preventDefault();
    if (!selectedTender) return;
    if (!quoteForm.quotationAmount || Number(quoteForm.quotationAmount) <= 0) {
      setBanner({ type: 'error', text: 'Please enter your quotation amount in rupees.' });
      return;
    }
    if (!quoteForm.completionTime.trim()) {
      setBanner({ type: 'error', text: 'Please mention how much time you need to finish the work.' });
      return;
    }

    setSubmittingQuote(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await applyToVendorTender(selectedTender._id, {
        quotationAmount: Number(quoteForm.quotationAmount),
        completionTime: quoteForm.completionTime.trim(),
        proposedStartDate: quoteForm.proposedStartDate || undefined,
        workIncluded: quoteForm.workIncluded.trim(),
        workExcluded: quoteForm.workExcluded.trim(),
        message: quoteForm.message.trim(),
        attachments: quoteForm.attachments,
      });
      if (res?.success) {
        setBanner({ type: 'success', text: 'Your quotation has been sent to Neevevara Admin.' });
        setSelectedTender(null);
        await loadPortalOverview();
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to send your quotation. Please try again.',
      });
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleUploadMsgAttachment = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Attachment exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    try {
      const res = await uploadVendorPortalFile(file, 'projectDocument');
      if (res?.url) {
        setMsgFiles((prev) => [
          ...prev,
          { title: file.name, url: res.url, publicId: res.publicId || '', mimeType: res.mimeType || file.type },
        ]);
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.error || err?.response?.data?.message || 'Could not attach file (PDF/JPG/PNG up to 10 MB).',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!activeProjectId || (!msgText.trim() && msgFiles.length === 0)) return;
    setSendingMsg(true);
    try {
      const res = await postVendorProjectMessage(activeProjectId, {
        text: msgText.trim(),
        attachments: msgFiles,
      });
      if (res?.success) {
        setMsgText('');
        setMsgFiles([]);
        setWorkspaceData((prev) =>
          prev
            ? { ...prev, project: { ...prev.project, messages: res.messages || [] } }
            : prev
        );
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to send message.' });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleProjectDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (['agreement', 'contract'].includes(docForm.category) && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setBanner({ type: 'error', text: 'Agreements and contracts must be uploaded as a PDF file only.' });
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Document exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    setUploadingProjectDoc(true);
    try {
      const res = await uploadVendorPortalFile(file, 'projectDocument');
      if (res?.url) {
        setDocForm((prev) => ({
          ...prev,
          title: prev.title || file.name,
          url: res.url,
          publicId: res.publicId || '',
          mimeType: res.mimeType || file.type,
        }));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'File upload failed.' });
    } finally {
      setUploadingProjectDoc(false);
      e.target.value = '';
    }
  };

  const handleSaveProjectDocument = async (e) => {
    e.preventDefault();
    const targetProjectId = activeProjectId || docForm.projectId || projects[0]?._id;
    if (!targetProjectId || !docForm.title.trim() || !docForm.url) {
      setBanner({ type: 'error', text: 'Please select a project, enter a document name, and upload a file first.' });
      return;
    }
    setSavingDoc(true);
    try {
      const res = await addVendorProjectDocument(targetProjectId, {
        title: docForm.title,
        category: docForm.category,
        url: docForm.url,
        publicId: docForm.publicId,
        mimeType: docForm.mimeType,
      });
      if (res?.success) {
        if (activeProjectId === targetProjectId) {
          setWorkspaceData((prev) =>
            prev ? { ...prev, project: { ...prev.project, documents: res.documents || [] } } : prev
          );
        }
        setDocForm({ projectId: targetProjectId, title: '', category: 'agreement', url: '', mimeType: '' });
        setBanner({ type: 'success', text: 'Agreement / Document saved to your project.' });
        await loadPortalOverview();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Could not save document.' });
    } finally {
      setSavingDoc(false);
    }
  };

  // Profile Editing
  const startEditMode = () => {
    if (!vendor) return;
    const types = Array.isArray(vendor.vendorTypes) && vendor.vendorTypes.length > 0
      ? vendor.vendorTypes
      : [vendor.vendorType || 'Contractor'];
    setEditForm({
      contactPerson: vendor.contactPerson || '',
      companyName: vendor.companyName || '',
      phone: vendor.phone || '',
      vendorTypes: types,
      addressLine: vendor.addressLine || '',
      city: vendor.city || '',
      state: vendor.state || '',
      pinCode: vendor.pinCode || '',
      country: vendor.country || 'India',
      panNumber: vendor.panNumber || '',
      nomineeName: vendor.nomineeName || '',
      nomineeRelationship: vendor.nomineeRelationship || '',
    });
    setActiveTab('profile');
    setIsEditing(true);
    setBanner({ type: '', text: '' });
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
      if (key === 'vendorTypes') {
        payload.vendorTypes = editForm.vendorTypes || [];
      } else if (key === 'panNumber') {
        payload[key] = sanitizePanInput(editForm[key] || '');
      } else if (key === 'phone' || key === 'pinCode') {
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
          text: res.message || 'Your changes have been submitted and are waiting for approval.',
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
          text: 'New services submitted. Admin will review and approve them.',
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
          <span>Loading your Vendor Portal...</span>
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
            Please sign in with your registered email and password to view tenders, manage your projects, and check payments.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link to="/vendors?mode=login" className="px-5 py-2.5 bg-[#0A2540] text-white text-sm font-semibold rounded-xs">
              Vendor Sign In
            </Link>
            <Link to="/vendors" className="px-5 py-2.5 bg-white border border-[#CBD5E1] text-[#334155] text-sm font-semibold rounded-xs">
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
  const vendorTypesList = Array.isArray(vendor.vendorTypes) && vendor.vendorTypes.length > 0
    ? vendor.vendorTypes
    : [vendor.vendorType || 'Contractor'];

  return (
    <div className="bg-[#FAF9F6] text-[#111822] min-h-screen pb-16">
      <Helmet>
        <title>Vendor Portal | Neevevara Private Limited</title>
      </Helmet>

      {/* Navy Corporate Header */}
      <section className="bg-[#0A2540] text-white py-7 sm:py-9 border-b border-[#163659]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Neevevara Vendor Portal
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Welcome, {vendor.contactPerson}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-1">
                {vendor.companyName ? `${vendor.companyName} • ` : ''}
                {vendorTypesList.join(', ')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {vendor.isInternalVendor && (
                <span className="px-3 py-1 text-xs font-bold uppercase tracking-wide rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
                  ★ Neevevara Official Partner
                </span>
              )}
              <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${statusMeta.classes}`}>
                {statusMeta.label}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3.5 py-2 bg-[#163659] hover:bg-[#1E4773] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1.5"
              >
                <FiLogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Horizontal Portal Navigation */}
          <div className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== 'projects') setActiveProjectId(null);
                    setSelectedTender(null);
                  }}
                  className={`px-3.5 py-2 rounded-xs text-xs sm:text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 transition-colors ${
                    isActive
                      ? 'bg-white text-[#0A2540] font-semibold'
                      : 'text-slate-200 hover:bg-[#163659] hover:text-white'
                  }`}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                  {tab.id === 'tenders' && tenders.length > 0 && (
                    <span className={`px-1.5 py-0.5 text-[10px] rounded-full ${isActive ? 'bg-[#0A2540] text-white' : 'bg-amber-400 text-[#0A2540] font-bold'}`}>
                      {tenders.length}
                    </span>
                  )}
                  {tab.id === 'projects' && projects.length > 0 && (
                    <span className={`px-1.5 py-0.5 text-[10px] rounded-full ${isActive ? 'bg-[#0A2540] text-white' : 'bg-white/20 text-white'}`}>
                      {projects.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {banner.text && (
          <div
            className={`p-4 rounded-xs border flex items-start justify-between gap-3 text-sm ${
              banner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === 'error' ? <FiAlertCircle className="shrink-0 mt-0.5" size={16} /> : <FiCheck className="shrink-0 mt-0.5" size={16} />}
              <span>{banner.text}</span>
            </div>
            <button type="button" onClick={() => setBanner({ type: '', text: '' })} className="text-current opacity-70 hover:opacity-100">
              <FiX size={16} />
            </button>
          </div>
        )}

        {/* Account pending notice */}
        {vendor.status !== 'approved' && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xs text-sm text-amber-900">
            <strong>Account Approval Status: {statusMeta.label}.</strong>{' '}
            {vendor.status === 'pending-review' && 'Our team is checking your registration details. Once approved, matching tenders will appear in Available Tenders.'}
            {vendor.status === 'on-hold' && 'Your account is currently on hold. Please contact Neevevara Admin for details.'}
            {vendor.adminNotes && <span className="block mt-1"><strong>Admin Note:</strong> {vendor.adminNotes}</span>}
          </div>
        )}

        {hasPendingEdits && (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-xs text-sm text-blue-900">
            <div className="font-semibold flex items-center gap-2">
              <FiClock size={15} />
              <span>Your profile changes have been submitted and are waiting for approval.</span>
            </div>
          </div>
        )}

        {/* ── 1. DASHBOARD OVERVIEW ─────────────────────────────────────────── */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Simple Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('tenders')}
                className="text-left bg-white border border-[#D8D8D2] hover:border-[#0A2540] rounded-sm p-5 transition-colors"
              >
                <div className="text-xs font-semibold text-[#64748B] uppercase">Open Tenders</div>
                <div className="text-2xl font-bold text-[#0A2540] mt-1">{tenders.length}</div>
                <div className="text-xs text-[#07558F] mt-2 font-medium">View &amp; send quotation →</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('applications')}
                className="text-left bg-white border border-[#D8D8D2] hover:border-[#0A2540] rounded-sm p-5 transition-colors"
              >
                <div className="text-xs font-semibold text-[#64748B] uppercase">My Applications</div>
                <div className="text-2xl font-bold text-[#0A2540] mt-1">{applications.length}</div>
                <div className="text-xs text-[#07558F] mt-2 font-medium">Track quotation status →</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className="text-left bg-white border border-[#D8D8D2] hover:border-[#0A2540] rounded-sm p-5 transition-colors"
              >
                <div className="text-xs font-semibold text-[#64748B] uppercase">Active Projects</div>
                <div className="text-2xl font-bold text-[#0A2540] mt-1">{projects.length}</div>
                <div className="text-xs text-[#07558F] mt-2 font-medium">Open project workspace →</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="text-left bg-white border border-[#D8D8D2] hover:border-[#0A2540] rounded-sm p-5 transition-colors"
              >
                <div className="text-xs font-semibold text-[#64748B] uppercase">Payments Received</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">{formatInr(paymentSummary.totalPaid)}</div>
                <div className="text-xs text-[#07558F] mt-2 font-medium">{paymentSummary.totalTransactions} payment records →</div>
              </button>
            </div>

            {/* Approved & Pending Services Summary */}
            <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0A2540]">Your Registered Services</h2>
                  <p className="text-xs text-[#64748B]">
                    {approvedServices.length} Approved • {pendingServices.length} Pending Review
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {portalSettings.allowProfileEdits && (
                    <button
                      type="button"
                      onClick={startEditMode}
                      className="px-3.5 py-2 bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0A2540] rounded-xs inline-flex items-center gap-1.5"
                    >
                      <FiEdit2 size={13} /> Edit Profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAddServices((prev) => !prev)}
                    className="px-3.5 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1.5"
                  >
                    <FiPlus size={14} /> Add More Services
                  </button>
                </div>
              </div>

              {showAddServices && (
                <div className="mb-5 p-4 bg-[#F8FAFC] border border-[#0A2540] rounded-xs space-y-3">
                  <div className="text-sm font-semibold text-[#0A2540]">Choose additional services you provide:</div>
                  {addableDisciplines.length === 0 ? (
                    <p className="text-xs text-[#64748B]">All eligible services are already listed on your profile.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {addableDisciplines.map((d) => {
                        const selected = selectedNewIds.includes(d._id);
                        return (
                          <button
                            key={d._id}
                            type="button"
                            onClick={() =>
                              setSelectedNewIds((prev) =>
                                prev.includes(d._id) ? prev.filter((id) => id !== d._id) : [...prev, d._id]
                              )
                            }
                            className={`text-left p-2.5 rounded-xs border text-xs font-medium flex items-center gap-2 ${
                              selected ? 'bg-[#EFF6FF] border-[#0A2540] text-[#0A2540]' : 'bg-white border-[#CBD5E1]'
                            }`}
                          >
                            <span className={`w-4 h-4 rounded-xs border flex items-center justify-center ${selected ? 'bg-[#0A2540] text-white border-[#0A2540]' : 'border-[#94A3B8]'}`}>
                              {selected && <FiCheck size={11} />}
                            </span>
                            <span>{d.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowAddServices(false)} className="px-3 py-1.5 bg-white border border-[#CBD5E1] text-xs rounded-xs">
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingServices || selectedNewIds.length === 0}
                      onClick={handleAddServicesSubmit}
                      className="px-4 py-1.5 bg-[#0A2540] disabled:opacity-60 text-white text-xs font-semibold rounded-xs"
                    >
                      {savingServices ? 'Saving...' : 'Save Services'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(vendor.disciplines || []).map((d) => {
                  const meta = getVendorStatusMeta(d.status);
                  return (
                    <div key={String(d.disciplineId) || d.name} className="p-3 border border-[#E2E8F0] bg-[#FAF9F6] rounded-xs flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#0A2540]">{d.name}</span>
                      <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${meta.classes}`}>{meta.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Recent Projects & Open Tenders */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#0A2540]">Recent Open Tenders</h3>
                  <button type="button" onClick={() => setActiveTab('tenders')} className="text-xs font-semibold text-[#07558F] hover:underline">
                    View All
                  </button>
                </div>
                {tenders.length === 0 ? (
                  <p className="text-sm text-[#64748B] py-4">No open tenders assigned to your services right now.</p>
                ) : (
                  tenders.slice(0, 3).map((t) => (
                    <div key={t._id} className="p-3.5 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#0A2540] truncate">{t.title}</div>
                        <div className="text-xs text-[#64748B]">{t.location} • Last Date: {formatDateShort(t.deadline)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('tenders');
                          openQuoteModal(t);
                        }}
                        className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs shrink-0"
                      >
                        {t.myApplication ? 'Applied' : 'View'}
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#0A2540]">Your Awarded Projects</h3>
                  <button type="button" onClick={() => setActiveTab('projects')} className="text-xs font-semibold text-[#07558F] hover:underline">
                    View All
                  </button>
                </div>
                {projects.length === 0 ? (
                  <p className="text-sm text-[#64748B] py-4">When Admin selects your quotation for a tender, your project workspace appears here.</p>
                ) : (
                  projects.slice(0, 3).map((p) => {
                    const pMeta = getPortalStatusMeta(p.status);
                    return (
                      <div key={p._id} className="p-3.5 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#0A2540] truncate">{p.title}</div>
                          <div className="text-xs text-[#64748B]">
                            Agreed: {formatInr(p.agreedAmount)} • Paid: {formatInr(p.totalPaid)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${pMeta.classes}`}>{pMeta.label}</span>
                          <button
                            type="button"
                            onClick={() => openProjectWorkspace(p._id)}
                            className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                          >
                            Open
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── 2. AVAILABLE TENDERS ──────────────────────────────────────────── */}
        {activeTab === 'tenders' && (
          <div className="space-y-5">
            {selectedTender ? (
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 space-y-6">
                <button
                  type="button"
                  onClick={() => setSelectedTender(null)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#07558F] hover:underline"
                >
                  <FiArrowLeft size={15} /> Back to Available Tenders
                </button>

                <div className="border-b border-[#E2E8F0] pb-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-1">
                    <span className="font-semibold text-[#0A2540]">{selectedTender.tenderRef}</span>
                    <span>•</span>
                    <span>Deadline: {formatDateShort(selectedTender.deadline)}</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#0A2540]">{selectedTender.title}</h2>
                  <p className="text-sm text-[#475569] mt-2 whitespace-pre-line">{selectedTender.description}</p>
                  {selectedTender.requirements && (
                    <div className="mt-4 p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-sm text-[#334155]">
                      <div className="font-semibold text-[#0A2540] mb-1">Work Requirements:</div>
                      <p className="whitespace-pre-line">{selectedTender.requirements}</p>
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap gap-4 text-xs sm:text-sm text-[#334155]">
                    <span className="inline-flex items-center gap-1.5"><FiMapPin size={14} /> <strong>Location:</strong> {selectedTender.location}</span>
                    {selectedTender.projectArea && <span><strong>Project Area:</strong> {selectedTender.projectArea}</span>}
                    {selectedTender.estimatedBudgetRange && <span><strong>Budget Range:</strong> {selectedTender.estimatedBudgetRange}</span>}
                  </div>
                  {selectedTender.attachments?.length > 0 && (
                    <div className="mt-4">
                      <div className="text-xs font-semibold text-[#0A2540] mb-2">Drawings &amp; Tender Files:</div>
                      <div className="flex flex-wrap gap-2">
                        {selectedTender.attachments.map((att, idx) => (
                          <a
                            key={att._id || idx}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xs text-xs font-medium text-[#07558F] inline-flex items-center gap-1.5 hover:bg-[#EFF6FF]"
                          >
                            <FiDownload size={13} /> {att.title || 'Download File'}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {selectedTender.myApplication ? (
                  <div className="p-5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-[#0A2540]">You Have Already Sent Your Quotation</h3>
                      <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${getPortalStatusMeta(selectedTender.myApplication.status).classes}`}>
                        {getPortalStatusMeta(selectedTender.myApplication.status).label}
                      </span>
                    </div>
                    <p className="text-sm text-[#334155]">
                      <strong>Your Quoted Amount:</strong> {formatInr(selectedTender.myApplication.quotationAmount)} •{' '}
                      <strong>Estimated Time:</strong> {selectedTender.myApplication.completionTime}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitQuotation} className="space-y-4">
                    <h3 className="font-display text-lg font-bold text-[#0A2540]">Send Your Quotation</h3>
                    <p className="text-xs text-[#64748B]">Other vendors cannot see your quotation price or details.</p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                          Quotation Amount (₹) <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={quoteForm.quotationAmount}
                          onChange={(e) => setQuoteForm((p) => ({ ...p, quotationAmount: e.target.value }))}
                          placeholder="e.g. 1250000"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                          Estimated Completion Time <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={quoteForm.completionTime}
                          onChange={(e) => setQuoteForm((p) => ({ ...p, completionTime: e.target.value }))}
                          placeholder="e.g. 4 Months / 120 Days"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                          When Can You Start? (Optional)
                        </label>
                        <input
                          type="date"
                          value={quoteForm.proposedStartDate}
                          onChange={(e) => setQuoteForm((p) => ({ ...p, proposedStartDate: e.target.value }))}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#334155] mb-1.5">Work Included in This Price</label>
                        <textarea
                          rows={3}
                          value={quoteForm.workIncluded}
                          onChange={(e) => setQuoteForm((p) => ({ ...p, workIncluded: e.target.value }))}
                          placeholder="List labour, materials, or items included..."
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#334155] mb-1.5">Work Not Included (Excluded)</label>
                        <textarea
                          rows={3}
                          value={quoteForm.workExcluded}
                          onChange={(e) => setQuoteForm((p) => ({ ...p, workExcluded: e.target.value }))}
                          placeholder="Mention anything excluded (e.g. electricity, water, taxes)..."
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">Note for Neevevara Team</label>
                      <textarea
                        rows={2}
                        value={quoteForm.message}
                        onChange={(e) => setQuoteForm((p) => ({ ...p, message: e.target.value }))}
                        placeholder="Any extra information you want to share..."
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Upload Quotation Sheet / Rate Card (PDF or Image, optional)
                      </label>
                      <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer">
                        {uploadingQuoteFile ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                        <span>{uploadingQuoteFile ? 'Uploading...' : 'Attach File'}</span>
                        <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={uploadingQuoteFile} onChange={handleQuoteFileUpload} className="hidden" />
                      </label>

                      {quoteForm.attachments.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {quoteForm.attachments.map((att, idx) => (
                            <span key={att.url + idx} className="px-2.5 py-1 bg-[#F1F5F9] border border-[#CBD5E1] rounded-xs text-xs inline-flex items-center gap-2">
                              <span>{att.title}</span>
                              <button
                                type="button"
                                onClick={() => setQuoteForm((p) => ({ ...p, attachments: p.attachments.filter((_, i) => i !== idx) }))}
                                className="text-red-600"
                              >
                                <FiX size={13} />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        disabled={submittingQuote}
                        className="px-6 py-3 bg-[#0A2540] hover:bg-[#073660] disabled:opacity-60 text-white text-sm font-semibold rounded-xs inline-flex items-center gap-2"
                      >
                        {submittingQuote && <FiLoader className="animate-spin" size={15} />}
                        <span>{submittingQuote ? 'Sending Quotation...' : 'Submit Quotation'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0A2540]">Available Tenders</h2>
                  <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                    Open work tenders matching your approved account and services. Click a tender to view details and send your quotation.
                  </p>
                </div>

                {tenders.length === 0 ? (
                  <div className="p-8 text-center bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-sm text-[#64748B]">
                    {vendor.status === 'approved'
                      ? 'No tenders are open for your services right now. Check back soon.'
                      : 'Tenders become visible once Admin approves your vendor account and services.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tenders.map((t) => {
                      const tMeta = getPortalStatusMeta(t.status);
                      return (
                        <div key={t._id} className="p-4 sm:p-5 border border-[#E2E8F0] rounded-xs hover:border-[#0A2540] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[#07558F]">{t.tenderRef}</span>
                              <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${tMeta.classes}`}>{tMeta.label}</span>
                              {t.myApplication && (
                                <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(t.myApplication.status).classes}`}>
                                  Quote: {getPortalStatusMeta(t.myApplication.status).label}
                                </span>
                              )}
                            </div>
                            <h3 className="font-display text-lg font-bold text-[#0A2540]">{t.title}</h3>
                            <p className="text-xs sm:text-sm text-[#475569] line-clamp-2">{t.description}</p>
                            <div className="flex flex-wrap gap-4 text-xs text-[#64748B] pt-1">
                              <span><FiMapPin className="inline mr-1" />{t.location}</span>
                              {t.projectArea && <span>Area: {t.projectArea}</span>}
                              <span><FiCalendar className="inline mr-1" />Last Date: {formatDateShort(t.deadline)}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openQuoteModal(t)}
                            className="px-5 py-2.5 bg-[#0A2540] hover:bg-[#073660] text-white text-xs sm:text-sm font-semibold rounded-xs shrink-0"
                          >
                            {t.myApplication ? 'View My Quote' : 'View & Apply'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── 3. MY APPLICATIONS ────────────────────────────────────────────── */}
        {activeTab === 'applications' && (
          <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0A2540]">My Tender Applications</h2>
              <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                Track every quotation you sent: Submitted → Under Review → Shortlisted → Selected / Not Selected.
              </p>
            </div>

            {applications.length === 0 ? (
              <div className="p-8 text-center bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-sm text-[#64748B]">
                You have not applied to any tender yet.
              </div>
            ) : (
              <div className="space-y-3">
                {applications.map((appItem) => {
                  const meta = getPortalStatusMeta(appItem.status);
                  const tenderInfo = appItem.tenderId || {};
                  return (
                    <div key={appItem._id} className="p-4 border border-[#E2E8F0] rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#07558F]">{tenderInfo.tenderRef || 'Tender'}</span>
                          <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${meta.classes}`}>{meta.label}</span>
                        </div>
                        <div className="font-semibold text-[#0A2540]">{tenderInfo.title || 'Tender Work'}</div>
                        <div className="text-xs text-[#64748B]">
                          Your Quote: <strong className="text-[#0A2540]">{formatInr(appItem.quotationAmount)}</strong> •{' '}
                          Time: {appItem.completionTime} • Submitted: {formatDateShort(appItem.createdAt)}
                        </div>
                        {appItem.adminNote && (
                          <div className="text-xs text-[#475569] bg-[#FAF9F6] p-2 rounded-xs border border-[#E2E8F0] mt-1">
                            <strong>Admin Note:</strong> {appItem.adminNote}
                          </div>
                        )}
                      </div>

                      {appItem.status === 'selected' && tenderInfo.projectId && (
                        <button
                          type="button"
                          onClick={() => openProjectWorkspace(tenderInfo.projectId)}
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xs shrink-0"
                        >
                          Open Project Workspace →
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── 4. MY PROJECTS & PRIVATE WORKSPACE ────────────────────────────── */}
        {activeTab === 'projects' && (
          <div className="space-y-5">
            {activeProjectId ? (
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId(null);
                    setWorkspaceData(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#07558F] hover:underline"
                >
                  <FiArrowLeft size={15} /> Back to My Projects
                </button>

                {loadingWorkspace || !workspaceData?.project ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#64748B]">
                    <FiLoader className="animate-spin" size={16} /> Loading project workspace...
                  </div>
                ) : (
                  <>
                    {/* Project Header */}
                    <div className="border-b border-[#E2E8F0] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-[#07558F]">{workspaceData.project.projectCode}</div>
                        <h2 className="font-display text-2xl font-bold text-[#0A2540]">{workspaceData.project.title}</h2>
                        <div className="text-xs sm:text-sm text-[#64748B] mt-1">
                          {workspaceData.project.location} {workspaceData.project.projectArea ? `• ${workspaceData.project.projectArea}` : ''}
                        </div>
                      </div>
                      <span className={`px-3 py-1 text-xs font-semibold rounded-full border self-start ${getPortalStatusMeta(workspaceData.project.status).classes}`}>
                        {getPortalStatusMeta(workspaceData.project.status).label}
                      </span>
                    </div>

                    {/* Workspace Sub-tabs */}
                    <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
                      {[
                        { id: 'overview', label: 'Overview' },
                        { id: 'messages', label: `Messages (${workspaceData.project.messages?.length || 0})` },
                        { id: 'documents', label: `Agreements & Docs (${workspaceData.project.documents?.length || 0})` },
                        { id: 'updates', label: `Project Updates (${workspaceData.project.updates?.length || 0})` },
                        { id: 'payments', label: `Payments (${workspaceData.payments?.length || 0})` },
                      ].map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setWorkspaceSubTab(sub.id)}
                          className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xs transition-colors ${
                            workspaceSubTab === sub.id
                              ? 'bg-[#0A2540] text-white'
                              : 'bg-[#FAF9F6] text-[#334155] border border-[#E2E8F0] hover:border-[#0A2540]'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>

                    {/* Subtab 1: Overview */}
                    {workspaceSubTab === 'overview' && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                          <div className="text-xs text-[#64748B]">Agreed Contract Value</div>
                          <div className="text-xl font-bold text-[#0A2540] mt-1">{formatInr(workspaceData.project.agreedAmount)}</div>
                        </div>
                        <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                          <div className="text-xs text-[#64748B]">Total Paid So Far</div>
                          <div className="text-xl font-bold text-emerald-700 mt-1">{formatInr(workspaceData.totalPaid)}</div>
                        </div>
                        <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                          <div className="text-xs text-[#64748B]">Completion Time</div>
                          <div className="text-xl font-bold text-[#0A2540] mt-1">{workspaceData.project.completionTime || 'As agreed'}</div>
                        </div>
                        <div className="md:col-span-3 p-4 border border-[#E2E8F0] rounded-xs space-y-2 text-sm">
                          <div className="font-semibold text-[#0A2540]">Project Scope &amp; Details</div>
                          <p className="text-[#475569] whitespace-pre-line">{workspaceData.project.description}</p>
                        </div>
                      </div>
                    )}

                    {/* Subtab 2: Private Messages */}
                    {workspaceSubTab === 'messages' && (
                      <div className="space-y-4">
                        <div className="max-h-96 overflow-y-auto space-y-3 p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                          {(workspaceData.project.messages || []).length === 0 ? (
                            <p className="text-sm text-[#64748B] text-center py-6">
                              No messages yet. Write a message below to talk directly with Neevevara Admin for this project.
                            </p>
                          ) : (
                            workspaceData.project.messages.map((m, idx) => {
                              const isVendor = m.senderRole === 'vendor';
                              return (
                                <div key={m._id || idx} className={`flex flex-col ${isVendor ? 'items-end' : 'items-start'}`}>
                                  <div className={`max-w-[85%] rounded-sm p-3 text-sm ${isVendor ? 'bg-[#0A2540] text-white' : 'bg-white border border-[#CBD5E1] text-[#111822]'}`}>
                                    <div className={`text-[11px] font-semibold mb-1 ${isVendor ? 'text-amber-300' : 'text-[#07558F]'}`}>
                                      {m.senderName || (isVendor ? 'You' : 'Neevevara Admin')} • {formatDateShort(m.createdAt)}
                                    </div>
                                    {m.text && <p className="whitespace-pre-line">{m.text}</p>}
                                    {m.attachments?.length > 0 && (
                                      <div className="mt-2 space-y-1">
                                        {m.attachments.map((att, aIdx) => (
                                          <a
                                            key={att.url + aIdx}
                                            href={att.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`inline-flex items-center gap-1.5 text-xs underline ${isVendor ? 'text-blue-200' : 'text-[#07558F]'}`}
                                          >
                                            <FiDownload size={12} /> {att.title || 'Attachment'}
                                          </a>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>

                        <form onSubmit={handleSendMessage} className="space-y-2.5">
                          <textarea
                            rows={3}
                            value={msgText}
                            onChange={(e) => setMsgText(e.target.value)}
                            placeholder="Write a message to Neevevara Admin..."
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                          />
                          {msgFiles.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {msgFiles.map((f, i) => (
                                <span key={f.url + i} className="px-2.5 py-1 bg-[#F1F5F9] rounded-xs text-xs inline-flex items-center gap-1.5">
                                  <span>{f.title}</span>
                                  <button type="button" onClick={() => setMsgFiles((p) => p.filter((_, idx) => idx !== i))} className="text-red-600"><FiX size={12} /></button>
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="px-3.5 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xs text-xs font-semibold text-[#0A2540] cursor-pointer inline-flex items-center gap-1.5">
                              <FiUpload size={13} /> Attach Photo / PDF
                              <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={handleUploadMsgAttachment} className="hidden" />
                            </label>
                            <button
                              type="submit"
                              disabled={sendingMsg}
                              className="px-5 py-2 bg-[#0A2540] hover:bg-[#073660] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-2"
                            >
                              <FiSend size={13} /> {sendingMsg ? 'Sending...' : 'Send Message'}
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Subtab 3: Agreements & Documents */}
                    {workspaceSubTab === 'documents' && (
                      <div className="space-y-5">
                        <form onSubmit={handleSaveProjectDocument} className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
                          <div className="text-sm font-semibold text-[#0A2540]">Upload Agreement, Signed Contract, or Bill</div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                              type="text"
                              value={docForm.title}
                              onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                              placeholder="Document Name (e.g. Signed Agreement)"
                              className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                            />
                            <select
                              value={docForm.category}
                              onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                              className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                            >
                              <option value="agreement">Agreement (PDF Only)</option>
                              <option value="contract">Signed Contract (PDF Only)</option>
                              <option value="quotation">Revised Quotation</option>
                              <option value="drawing">Drawing / Plan</option>
                              <option value="other">Other Document</option>
                            </select>
                            <label className="px-3.5 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer inline-flex items-center justify-center gap-2">
                              {uploadingProjectDoc ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                              <span>
                                {docForm.url
                                  ? 'File Ready (Change)'
                                  : ['agreement', 'contract'].includes(docForm.category)
                                    ? 'Choose PDF Only'
                                    : 'Choose PDF / Image'}
                              </span>
                              <input
                                type="file"
                                accept={['agreement', 'contract'].includes(docForm.category) ? 'application/pdf,.pdf' : '.pdf,image/jpeg,image/png,image/webp'}
                                disabled={uploadingProjectDoc}
                                onChange={handleProjectDocUpload}
                                className="hidden"
                              />
                            </label>
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={savingDoc || !docForm.url}
                              className="px-4 py-2 bg-[#0A2540] disabled:opacity-50 text-white text-xs font-semibold rounded-xs"
                            >
                              {savingDoc ? 'Saving...' : 'Save Document'}
                            </button>
                          </div>
                        </form>

                        {(workspaceData.project.documents || []).length === 0 ? (
                          <p className="text-sm text-[#64748B]">No documents uploaded yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {workspaceData.project.documents.map((doc, idx) => (
                              <div key={doc._id || idx} className="p-3.5 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-3">
                                <div>
                                  <div className="text-sm font-semibold text-[#0A2540]">{doc.title}</div>
                                  <div className="text-xs text-[#64748B] capitalize">
                                    {doc.category} • Added by {doc.uploadedByName} on {formatDateShort(doc.uploadedAt)}
                                  </div>
                                </div>
                                <a
                                  href={doc.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3.5 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1.5 shrink-0"
                                >
                                  <FiDownload size={13} /> View / Download
                                </a>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Subtab 4: Dated Project Updates */}
                    {workspaceSubTab === 'updates' && (
                      <div className="space-y-3">
                        {(workspaceData.project.updates || []).length === 0 ? (
                          <p className="text-sm text-[#64748B]">No work updates posted yet.</p>
                        ) : (
                          [...workspaceData.project.updates].reverse().map((u, idx) => {
                            const uMeta = getPortalStatusMeta(u.status);
                            return (
                              <div key={u._id || idx} className="p-4 border border-[#E2E8F0] bg-[#FAF9F6] rounded-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                  <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${uMeta.classes}`}>{uMeta.label}</span>
                                  <span className="text-xs text-[#64748B]">{formatDateShort(u.createdAt)} • {u.updatedByName}</span>
                                </div>
                                <div className="font-semibold text-sm text-[#0A2540]">{u.title}</div>
                                {u.note && <p className="text-sm text-[#475569] mt-1">{u.note}</p>}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    {/* Subtab 5: Project Payments */}
                    {workspaceSubTab === 'payments' && (
                      <div className="space-y-3">
                        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xs flex flex-wrap justify-between gap-2 text-sm">
                          <span className="text-emerald-900"><strong>Total Paid for This Project:</strong> {formatInr(workspaceData.totalPaid)}</span>
                          <span className="text-emerald-900"><strong>Agreed Amount:</strong> {formatInr(workspaceData.project.agreedAmount)}</span>
                        </div>
                        {(workspaceData.payments || []).length === 0 ? (
                          <p className="text-sm text-[#64748B] py-4">No payment instalments recorded for this project yet.</p>
                        ) : (
                          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xs">
                            <table className="w-full text-left text-xs sm:text-sm">
                              <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                                <tr>
                                  <th className="p-3">Date</th>
                                  <th className="p-3">Description</th>
                                  <th className="p-3">Method &amp; UTR / Ref</th>
                                  <th className="p-3">Amount</th>
                                  <th className="p-3">Status</th>
                                  <th className="p-3">Receipt / Slip</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#E2E8F0]">
                                {workspaceData.payments.map((pay) => (
                                  <tr key={pay._id} className="hover:bg-[#FAF9F6]">
                                    <td className="p-3 whitespace-nowrap">{formatDateShort(pay.paymentDate)}</td>
                                    <td className="p-3">
                                      <div className="font-medium text-[#0A2540]">{pay.description}</div>
                                      <div className="text-[11px] text-[#64748B]">{pay.paymentRef}</div>
                                    </td>
                                    <td className="p-3">
                                      <div>{pay.paymentMethod}</div>
                                      {pay.transactionRef && <div className="text-xs text-[#64748B]">Ref: {pay.transactionRef}</div>}
                                    </td>
                                    <td className="p-3 font-bold text-[#0A2540] whitespace-nowrap">{formatInr(pay.amount)}</td>
                                    <td className="p-3">
                                      <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(pay.status).classes}`}>
                                        {getPortalStatusMeta(pay.status).label}
                                      </span>
                                    </td>
                                    <td className="p-3">
                                      {pay.receiptUrl ? (
                                        <a href={pay.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-[#07558F] font-semibold hover:underline inline-flex items-center gap-1">
                                          <FiDownload size={13} /> View Slip
                                        </a>
                                      ) : (
                                        <span className="text-[#94A3B8]">—</span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0A2540]">My Projects</h2>
                  <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                    Open any awarded project to message Neevevara Admin, upload agreements, check updates, and view payment slips.
                  </p>
                </div>

                {projects.length === 0 ? (
                  <div className="p-8 text-center bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-sm text-[#64748B]">
                    No awarded projects yet. Apply for available tenders to win work with Neevevara.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {projects.map((p) => {
                      const pMeta = getPortalStatusMeta(p.status);
                      return (
                        <div key={p._id} className="p-5 border border-[#E2E8F0] rounded-xs flex flex-col justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#07558F]">{p.projectCode}</span>
                              <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${pMeta.classes}`}>{pMeta.label}</span>
                            </div>
                            <h3 className="font-display text-lg font-bold text-[#0A2540]">{p.title}</h3>
                            <p className="text-xs text-[#64748B]">{p.location}</p>
                            <div className="pt-2 flex flex-wrap gap-4 text-xs">
                              <span><strong>Agreed Amount:</strong> {formatInr(p.agreedAmount)}</span>
                              <span className="text-emerald-700"><strong>Paid:</strong> {formatInr(p.totalPaid)}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openProjectWorkspace(p._id)}
                            className="w-full py-2.5 bg-[#0A2540] hover:bg-[#073660] text-white text-xs sm:text-sm font-semibold rounded-xs"
                          >
                            Open Project Workspace →
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── 5. MESSAGES SHORTCUT ──────────────────────────────────────────── */}
        {activeTab === 'messages' && (
          <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0A2540]">Project Messages</h2>
            <p className="text-xs sm:text-sm text-[#64748B]">Select a project below to open your private chat with Neevevara Admin.</p>
            {projects.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4">Messages become available once a tender is awarded to you.</p>
            ) : (
              <div className="space-y-2.5">
                {projects.map((p) => (
                  <div key={p._id} className="p-4 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-[#0A2540]">{p.title} ({p.projectCode})</div>
                      <div className="text-xs text-[#64748B]">{(p.messages || []).length} messages</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openProjectWorkspace(p._id, 'messages')}
                      className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                    >
                      Open Chat
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── 6. AGREEMENTS & DOCUMENTS ─────────────────────────────────────── */}
        {activeTab === 'documents' && (
          <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0A2540]">Agreements &amp; Documents</h2>
              <p className="text-xs sm:text-sm text-[#64748B]">
                Upload signed agreements, contracts, or bills for your awarded projects, and view everything shared by Neevevara.
              </p>
            </div>

            {projects.length === 0 ? (
              <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-xs sm:text-sm text-[#475569]">
                Project agreements can be uploaded once Admin selects your quotation for a tender and opens your project workspace.
              </div>
            ) : (
              <form onSubmit={handleSaveProjectDocument} className="p-4 bg-[#FAF9F6] border border-[#0A2540] rounded-xs space-y-3">
                <div className="text-sm font-bold text-[#0A2540]">Upload Signed Agreement or Document</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <select
                    value={docForm.projectId || projects[0]?._id || ''}
                    onChange={(e) => setDocForm((p) => ({ ...p, projectId: e.target.value }))}
                    className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  >
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.projectCode} — {p.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={docForm.title}
                    onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Agreement / Document Name"
                    className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                  <select
                    value={docForm.category}
                    onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                    className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  >
                    <option value="agreement">Signed Agreement (PDF Only)</option>
                    <option value="contract">Contract Copy (PDF Only)</option>
                    <option value="quotation">Revised Quotation</option>
                    <option value="drawing">Drawing / Plan</option>
                    <option value="other">Other / Bill</option>
                  </select>
                  <label className="px-3.5 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer inline-flex items-center justify-center gap-2">
                    {uploadingProjectDoc ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                    <span>
                      {docForm.url
                        ? 'File Attached (Change)'
                        : ['agreement', 'contract'].includes(docForm.category)
                          ? 'Choose PDF Only'
                          : 'Choose PDF / Image'}
                    </span>
                    <input
                      type="file"
                      accept={['agreement', 'contract'].includes(docForm.category) ? 'application/pdf,.pdf' : '.pdf,image/jpeg,image/png,image/webp'}
                      disabled={uploadingProjectDoc}
                      onChange={handleProjectDocUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#64748B]">
                    {['agreement', 'contract'].includes(docForm.category)
                      ? 'Step 1: Choose PDF file (required for agreements) → Step 2: Click Save'
                      : 'Step 1: Choose PDF/Image → Step 2: Click Save Document'}
                  </span>
                  <button
                    type="submit"
                    disabled={savingDoc || !docForm.url || !docForm.title.trim()}
                    className="px-5 py-2 bg-[#0A2540] disabled:opacity-50 text-white text-xs font-semibold rounded-xs"
                  >
                    {savingDoc ? 'Saving...' : 'Upload & Save Agreement'}
                  </button>
                </div>
              </form>
            )}

            {allProjectDocuments.length === 0 && (vendor.documents || []).length === 0 ? (
              <p className="text-sm text-[#64748B] py-2">No documents uploaded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {allProjectDocuments.map((doc, idx) => (
                  <div key={doc._id || idx} className="p-3.5 border border-[#E2E8F0] rounded-xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-[#0A2540]">{doc.title}</div>
                      <div className="text-xs text-[#64748B] capitalize">
                        {doc.category} • {doc.projectTitle} ({doc.projectCode}) • Added by {doc.uploadedByName} on {formatDateShort(doc.uploadedAt)}
                      </div>
                    </div>
                    <a href={doc.url} target="_blank" rel="noopener noreferrer" className="px-3.5 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1.5">
                      <FiDownload size={13} /> View / Download
                    </a>
                  </div>
                ))}
                {(vendor.documents || []).map((doc, idx) => (
                  <div key={doc.url + idx} className="p-3.5 border border-[#E2E8F0] rounded-xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-[#0A2540]">{doc.label}</div>
                      <div className="text-xs text-[#64748B]">Registration Document</div>
                    </div>
                    <a href={doc.url} target="_blank" rel="noopener noreferrer" className="px-3.5 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1.5">
                      <FiDownload size={13} /> View
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── 7. VENDOR PAYMENT HISTORY (ROW-WISE TRACKABLE RECORD) ─────────── */}
        {activeTab === 'payments' && (
          <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A2540]">Your Payment History</h2>
                <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                  Permanent row-wise record of every payment sent to you by Neevevara, with transaction ID and slip.
                </p>
              </div>
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xs text-right">
                <div className="text-[11px] font-semibold uppercase text-emerald-800">Total Paid to You</div>
                <div className="text-xl font-bold text-emerald-700">{formatInr(paymentSummary.totalPaid)}</div>
              </div>
            </div>

            {payments.length === 0 ? (
              <div className="p-8 text-center bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-sm text-[#64748B]">
                No payments have been recorded yet. Once Neevevara pays an instalment, it will appear here with date, UTR, and payment slip.
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-xs">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Project</th>
                      <th className="p-3">Description</th>
                      <th className="p-3">Method / UTR</th>
                      <th className="p-3">Amount</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Slip / Proof</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {payments.map((pay) => (
                      <tr key={pay._id} className="hover:bg-[#FAF9F6]">
                        <td className="p-3 whitespace-nowrap">{formatDateShort(pay.paymentDate)}</td>
                        <td className="p-3">
                          <div className="font-semibold text-[#0A2540]">{pay.projectId?.title || 'Project'}</div>
                          <div className="text-[11px] text-[#64748B]">{pay.projectId?.projectCode || pay.paymentRef}</div>
                        </td>
                        <td className="p-3">{pay.description}</td>
                        <td className="p-3">
                          <div>{pay.paymentMethod}</div>
                          {pay.transactionRef && <div className="text-xs text-[#64748B]">UTR: {pay.transactionRef}</div>}
                        </td>
                        <td className="p-3 font-bold text-[#0A2540] whitespace-nowrap">{formatInr(pay.amount)}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(pay.status).classes}`}>
                            {getPortalStatusMeta(pay.status).label}
                          </span>
                        </td>
                        <td className="p-3">
                          {pay.receiptUrl ? (
                            <a href={pay.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-[#07558F] font-semibold hover:underline inline-flex items-center gap-1">
                              <FiDownload size={13} /> Download Slip
                            </a>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── 8. MY PROFILE ─────────────────────────────────────────────────── */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            {isEditing ? (
              <form onSubmit={handleSaveProfile} className="bg-white border border-[#0A2540] rounded-sm p-5 sm:p-7 space-y-5">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0A2540]">Edit Details</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {portalSettings.requireApprovalForEdits
                        ? 'Edited details are reviewed by Admin before replacing approved records.'
                        : 'Update your details below and save changes.'}
                    </p>
                  </div>
                  <button type="button" onClick={() => setIsEditing(false)} className="text-[#64748B] hover:text-[#0A2540]">
                    <FiX size={18} />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5 flex items-center gap-1.5">
                      <span>Email Address</span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-normal text-[#64748B]"><FiLock size={11} /> Locked</span>
                    </label>
                    <input type="text" disabled value={vendor.email} className="w-full px-3.5 py-2.5 text-sm bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1] rounded-xs" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5 flex items-center gap-1.5">
                      <span>Aadhaar Number</span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-normal text-[#64748B]"><FiLock size={11} /> Locked</span>
                    </label>
                    <input type="text" disabled value={vendor.aadhaarMasked || 'Not Provided'} className="w-full px-3.5 py-2.5 text-sm bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1] rounded-xs" />
                  </div>

                  {Object.entries(FIELD_LABELS).map(([fieldKey, label]) => {
                    if (fieldKey.startsWith('nominee') && !portalSettings.nomineeEnabled) return null;
                    const canEdit = editableSet.has(fieldKey);

                    if (fieldKey === 'vendorTypes') {
                      return (
                        <div key={fieldKey} className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#334155] mb-1.5">{label}</label>
                          <div className="flex flex-wrap gap-2">
                            {VENDOR_TYPE_OPTIONS.map((t) => {
                              const checked = (editForm.vendorTypes || []).includes(t);
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() =>
                                    setEditForm((p) => ({
                                      ...p,
                                      vendorTypes: checked
                                        ? p.vendorTypes.filter((x) => x !== t)
                                        : [...(p.vendorTypes || []), t],
                                    }))
                                  }
                                  className={`px-3 py-1.5 rounded-xs border text-xs font-medium ${
                                    checked ? 'bg-[#0A2540] text-white border-[#0A2540]' : 'bg-white border-[#CBD5E1]'
                                  }`}
                                >
                                  {t}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={fieldKey} className={fieldKey === 'addressLine' ? 'sm:col-span-2' : ''}>
                        <label className="block text-xs font-semibold text-[#334155] mb-1.5">{label}</label>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={editForm[fieldKey] || ''}
                          onChange={(e) => {
                            let val = e.target.value;
                            if (fieldKey === 'panNumber') val = sanitizePanInput(val);
                            else if (fieldKey === 'pinCode') val = sanitizePinInput(val);
                            else if (fieldKey === 'phone') val = sanitizePhoneInput(val);
                            setEditForm((p) => ({ ...p, [fieldKey]: val }));
                          }}
                          className={`w-full px-3.5 py-2.5 text-sm border rounded-xs ${
                            canEdit ? 'bg-white border-[#CBD5E1]' : 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
                  <button type="button" onClick={() => setIsEditing(false)} className="px-4 py-2 bg-white border border-[#CBD5E1] text-sm rounded-xs">
                    Cancel
                  </button>
                  <button type="submit" disabled={savingProfile} className="px-6 py-2 bg-[#0A2540] text-white text-sm font-semibold rounded-xs">
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-3 text-sm">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                    <h2 className="font-display text-base font-bold text-[#0A2540]">Basic &amp; Identity Details</h2>
                    {portalSettings.allowProfileEdits && (
                      <button type="button" onClick={startEditMode} className="text-xs font-semibold text-[#07558F] hover:underline">
                        Edit Profile
                      </button>
                    )}
                  </div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">Full Name</span><span className="font-medium text-[#0A2540]">{vendor.contactPerson}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">Business / Company</span><span className="font-medium text-[#0A2540]">{vendor.companyName || 'Individual'}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">Vendor Types</span><span className="font-medium text-[#0A2540] text-right">{vendorTypesList.join(', ')}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">Email Address</span><span className="font-medium text-[#0A2540]">{vendor.email}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">Mobile Number</span><span className="font-medium text-[#0A2540]">{vendor.phone}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">PAN Number</span><span className="font-medium text-[#0A2540]">{vendor.panNumber || 'Not Provided'}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">Aadhaar Number</span><span className="font-medium text-[#0A2540]">{vendor.aadhaarMasked || 'Not Provided'}</span></div>
                </div>

                <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-3 text-sm">
                  <h2 className="font-display text-base font-bold text-[#0A2540] border-b border-[#E2E8F0] pb-2.5">Address &amp; Nominee Details</h2>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">Street Address</span><span className="font-medium text-[#0A2540] text-right">{vendor.addressLine || '—'}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">City</span><span className="font-medium text-[#0A2540]">{vendor.city}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">State</span><span className="font-medium text-[#0A2540]">{vendor.state}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">PIN Code</span><span className="font-medium text-[#0A2540]">{vendor.pinCode}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-[#64748B]">Country</span><span className="font-medium text-[#0A2540]">{vendor.country || 'India'}</span></div>
                  {portalSettings.nomineeEnabled && (
                    <>
                      <div className="pt-2 border-t border-[#F1F5F9] flex justify-between gap-2"><span className="text-[#64748B]">Nominee Name</span><span className="font-medium text-[#0A2540]">{vendor.nomineeName || 'Not Provided'}</span></div>
                      <div className="flex justify-between gap-2"><span className="text-[#64748B]">Relationship</span><span className="font-medium text-[#0A2540]">{vendor.nomineeRelationship || 'Not Provided'}</span></div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default VendorDashboard;
