import { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiAlertCircle,
  FiArrowLeft,
  FiCheck,
  FiCreditCard,
  FiDownload,
  FiFileText,
  FiFolder,
  FiHome,
  FiLoader,
  FiLogOut,
  FiMapPin,
  FiMessageSquare,
  FiPlus,
  FiSend,
  FiUpload,
  FiUser,
  FiX,
} from 'react-icons/fi';
import api from '../services/api';
import {
  addCustomerProjectDocument,
  confirmCustomerQuotation,
  createCustomerProjectRequest,
  createCustomerRazorpayOrder,
  fetchCustomerMe,
  fetchCustomerPaymentConfig,
  fetchMyCustomerPayments,
  fetchMyCustomerProjectDetail,
  fetchMyCustomerProjects,
  logoutCustomer,
  postCustomerProjectMessage,
  submitOfflineCustomerPayment,
  updateCustomerMe,
  uploadCustomerPortalFile,
  verifyCustomerRazorpayPayment,
} from '../services/customer.api';
import { loadRazorpayScript } from '../utils/razorpay';
import {
  formatDateShort,
  formatInr,
  getPortalStatusMeta,
  sanitizePhoneInput,
} from '../utils/textFormat';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: FiHome },
  { id: 'projects', label: 'My Requests / Projects', icon: FiFolder },
  { id: 'messages', label: 'Messages', icon: FiMessageSquare },
  { id: 'documents', label: 'Agreements & Docs', icon: FiFileText },
  { id: 'payments', label: 'Payments', icon: FiCreditCard },
  { id: 'profile', label: 'My Profile', icon: FiUser },
];

const ORDER_STEPS = [
  { key: 'request-received', label: 'Request Received' },
  { key: 'quotation-sent', label: 'Quotation Shared' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'work-started', label: 'Work Started' },
  { key: 'in-progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

function getStepIndex(status) {
  if (status === 'under-review') return 0;
  if (status === 'on-hold') return 4;
  const idx = ORDER_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

const CustomerDashboard = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [customer, setCustomer] = useState(null);
  const [paymentSummary, setPaymentSummary] = useState({ totalVerified: 0, totalTransactions: 0 });
  const [razorpayConfig, setRazorpayConfig] = useState({ razorpayEnabled: false, razorpayKeyId: null });

  const [services, setServices] = useState([]);
  const [projects, setProjects] = useState([]);
  const [payments, setPayments] = useState([]);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [banner, setBanner] = useState({ type: '', text: '' });

  // New Service Request modal / panel
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestForm, setRequestForm] = useState({
    serviceId: '',
    serviceName: '',
    title: '',
    location: '',
    city: '',
    pinCode: '',
    projectArea: '',
    budgetEstimate: '',
    description: '',
    contactPhone: '',
    documents: [],
  });
  const [uploadingReqFile, setUploadingReqFile] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [reqError, setReqError] = useState('');

  // Selected project detail ("My Orders" style tracker)
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [projectDetail, setProjectDetail] = useState(null);
  const [loadingProject, setLoadingProject] = useState(false);
  const [projectSubTab, setProjectSubTab] = useState('progress'); // 'progress' | 'messages' | 'documents' | 'payments'
  const [confirmingQuote, setConfirmingQuote] = useState(false);

  // Messages
  const [msgText, setMsgText] = useState('');
  const [msgFiles, setMsgFiles] = useState([]);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Documents
  const [docForm, setDocForm] = useState({ projectId: '', title: '', category: 'agreement', url: '', mimeType: '' });
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);

  // Customer Payment Form (Customer -> Neevevara)
  const [payModal, setPayModal] = useState(null); // { projectId, paymentRequest }
  const [payForm, setPayForm] = useState({
    amount: '',
    description: 'Project Stage Payment',
    paymentMethod: 'UPI',
    paymentDate: new Date().toISOString().slice(0, 10),
    transactionRef: '',
    receiptUrl: '',
    receiptPublicId: '',
    receiptMimeType: '',
  });
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);

  // Profile Edit
  const [profileForm, setProfileForm] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const loadOverview = useCallback(async () => {
    const [projRes, payRes] = await Promise.allSettled([
      fetchMyCustomerProjects(),
      fetchMyCustomerPayments(),
    ]);
    if (projRes.status === 'fulfilled') {
      setProjects(Array.isArray(projRes.value?.data) ? projRes.value.data : []);
    }
    if (payRes.status === 'fulfilled') {
      setPayments(Array.isArray(payRes.value?.data) ? payRes.value.data : []);
      setPaymentSummary(payRes.value?.summary || { totalVerified: 0, totalTransactions: 0 });
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const [meRes, svcRes, payCfgRes] = await Promise.all([
          fetchCustomerMe(),
          api.get('/services').catch(() => ({ data: { data: [] } })),
          fetchCustomerPaymentConfig().catch(() => ({ data: { razorpayEnabled: false } })),
        ]);
        if (!mounted) return;
        const cust = meRes?.data;
        setCustomer(cust);
        setProfileForm({
          fullName: cust?.fullName || '',
          phone: cust?.phone || '',
          companyName: cust?.companyName || '',
          addressLine: cust?.addressLine || '',
          city: cust?.city || '',
          state: cust?.state || '',
          pinCode: cust?.pinCode || '',
        });
        setRequestForm((p) => ({
          ...p,
          city: cust?.city || '',
          pinCode: cust?.pinCode || '',
          contactPhone: cust?.phone || '',
        }));
        setServices(Array.isArray(svcRes?.data?.data) ? svcRes.data.data : []);
        if (payCfgRes?.data) setRazorpayConfig(payCfgRes.data);
        await loadOverview();
      } catch (err) {
        if (!mounted) return;
        if (err?.response?.status === 401) {
          setAuthRequired(true);
        } else {
          setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to load your customer portal.' });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, [loadOverview]);

  const openProjectDetail = async (projectId, preferredTab = 'progress') => {
    setActiveTab('projects');
    setActiveProjectId(projectId);
    setProjectSubTab(preferredTab);
    setLoadingProject(true);
    try {
      const res = await fetchMyCustomerProjectDetail(projectId);
      setProjectDetail(res?.data || null);
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to load project details.' });
    } finally {
      setLoadingProject(false);
    }
  };

  const handleRequestFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'File is larger than 10 MB. Please upload a smaller PDF or image.' });
      e.target.value = '';
      return;
    }
    setUploadingReqFile(true);
    try {
      const res = await uploadCustomerPortalFile(file, 'customerDocument');
      if (res?.url) {
        setRequestForm((p) => ({
          ...p,
          documents: [...p.documents, { title: file.name, url: res.url, publicId: res.publicId || '', mimeType: res.mimeType || file.type }],
        }));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'Upload failed (PDF, JPG, PNG up to 10 MB).' });
    } finally {
      setUploadingReqFile(false);
      e.target.value = '';
    }
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setReqError('');
    if (!requestForm.title.trim() || !requestForm.location.trim() || !requestForm.description.trim()) {
      const msg = 'Please fill in project title, location, and your requirements.';
      setReqError(msg);
      setBanner({ type: 'error', text: msg });
      return;
    }

    setSubmittingRequest(true);
    setBanner({ type: '', text: '' });
    try {
      const payload = {
        ...requestForm,
        serviceId: requestForm.serviceId === 'custom' ? '' : requestForm.serviceId,
        serviceName:
          requestForm.serviceId === 'custom'
            ? requestForm.serviceName || 'Custom Villa / Bungalow / Renovation'
            : requestForm.serviceName,
      };
      const res = await createCustomerProjectRequest(payload);
      if (res?.success) {
        setBanner({ type: 'success', text: 'Your service request has been submitted! Our team will review and share a quotation.' });
        setShowRequestForm(false);
        setRequestForm({
          serviceId: '',
          serviceName: '',
          title: '',
          location: '',
          city: customer?.city || '',
          pinCode: customer?.pinCode || '',
          projectArea: '',
          budgetEstimate: '',
          description: '',
          contactPhone: customer?.phone || '',
          documents: [],
        });
        await loadOverview();
        if (res.data?._id) openProjectDetail(res.data._id);
      }
    } catch (err) {
      const msg = err?.response?.data?.message || err?.response?.data?.error || 'Could not submit request.';
      setReqError(msg);
      setBanner({ type: 'error', text: msg });
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleConfirmQuotation = async () => {
    if (!activeProjectId) return;
    setConfirmingQuote(true);
    try {
      const res = await confirmCustomerQuotation(activeProjectId);
      if (res?.success) {
        setBanner({ type: 'success', text: res.message || 'Project confirmed!' });
        await openProjectDetail(activeProjectId);
        await loadOverview();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Could not confirm project.' });
    } finally {
      setConfirmingQuote(false);
    }
  };

  const handleUploadMsgFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Attachment is larger than 10 MB. Please upload a smaller PDF or image.' });
      e.target.value = '';
      return;
    }
    try {
      const res = await uploadCustomerPortalFile(file, 'customerDocument');
      if (res?.url) {
        setMsgFiles((p) => [...p, { title: file.name, url: res.url, mimeType: res.mimeType || file.type }]);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'Could not attach file (PDF, JPG, PNG up to 10 MB).' });
    } finally {
      e.target.value = '';
    }
  };

  const handleSendMsg = async (e) => {
    e.preventDefault();
    if (!activeProjectId || (!msgText.trim() && msgFiles.length === 0)) return;
    setSendingMsg(true);
    try {
      const res = await postCustomerProjectMessage(activeProjectId, {
        text: msgText.trim(),
        attachments: msgFiles,
      });
      if (res?.success) {
        setMsgText('');
        setMsgFiles([]);
        setProjectDetail((prev) =>
          prev ? { ...prev, project: { ...prev.project, messages: res.messages || [] } } : prev
        );
      }
    } catch {
      setBanner({ type: 'error', text: 'Failed to send message.' });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (docForm.category === 'agreement' && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setBanner({ type: 'error', text: 'Agreements must be uploaded as a PDF file only.' });
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'File is larger than 10 MB. Please compress or choose a smaller file.' });
      e.target.value = '';
      return;
    }
    setUploadingDoc(true);
    try {
      const res = await uploadCustomerPortalFile(file, 'customerDocument');
      if (res?.url) {
        setDocForm((p) => ({
          ...p,
          title: p.title || file.name,
          url: res.url,
          publicId: res.publicId || '',
          mimeType: res.mimeType || file.type,
        }));
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.error || err?.response?.data?.message || 'Document upload failed (PDF/JPG/PNG up to 10 MB).',
      });
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleSaveDoc = async (e) => {
    e.preventDefault();
    const targetProjectId = activeProjectId || docForm.projectId || projects[0]?._id;
    if (!targetProjectId || !docForm.title.trim() || !docForm.url) {
      setBanner({ type: 'error', text: 'Please enter a document name and upload a file first.' });
      return;
    }
    setSavingDoc(true);
    try {
      const res = await addCustomerProjectDocument(targetProjectId, {
        title: docForm.title,
        category: docForm.category,
        url: docForm.url,
        publicId: docForm.publicId,
        mimeType: docForm.mimeType,
      });
      if (res?.success) {
        if (activeProjectId === targetProjectId) {
          setProjectDetail((prev) =>
            prev ? { ...prev, project: { ...prev.project, documents: res.documents || [] } } : prev
          );
        }
        setDocForm({ projectId: targetProjectId, title: '', category: 'agreement', url: '', mimeType: '' });
        setBanner({ type: 'success', text: 'Agreement / Document saved to your project.' });
        await loadOverview();
      }
    } catch {
      setBanner({ type: 'error', text: 'Could not save document.' });
    } finally {
      setSavingDoc(false);
    }
  };

  const openPayModal = (projectId = '', paymentRequest = null) => {
    const resolvedProjectId = projectId || projects[0]?._id || '';
    if (!resolvedProjectId) {
      setBanner({ type: 'error', text: 'Please submit a service request first before recording a payment.' });
      return;
    }
    setPayModal({ projectId: resolvedProjectId, paymentRequest });
    setPayForm({
      amount: paymentRequest ? String(paymentRequest.amount) : '',
      description: paymentRequest ? paymentRequest.description : 'Project Payment Instalment',
      paymentMethod: 'UPI',
      paymentDate: new Date().toISOString().slice(0, 10),
      transactionRef: '',
      receiptUrl: '',
      receiptPublicId: '',
      receiptMimeType: '',
    });
  };

  const handleReceiptUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Payment slip exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    setUploadingReceipt(true);
    try {
      const res = await uploadCustomerPortalFile(file, 'paymentReceipt');
      if (res?.url) {
        setPayForm((p) => ({
          ...p,
          receiptUrl: res.url,
          receiptPublicId: res.publicId || '',
          receiptMimeType: res.mimeType || file.type,
        }));
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.error || err?.response?.data?.message || 'Could not upload payment slip (PDF/JPG/PNG up to 10 MB).',
      });
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const handleSubmitOfflinePayment = async (e) => {
    e.preventDefault();
    if (!payModal?.projectId) return;
    if (!payForm.amount || Number(payForm.amount) <= 0) {
      setBanner({ type: 'error', text: 'Please enter a valid payment amount.' });
      return;
    }
    if (!payForm.transactionRef.trim() && !payForm.receiptUrl) {
      setBanner({ type: 'error', text: 'Please enter UTR / Transaction ID or upload your payment slip.' });
      return;
    }

    setSubmittingPay(true);
    try {
      const res = await submitOfflineCustomerPayment(payModal.projectId, {
        paymentRequestId: payModal.paymentRequest?._id,
        amount: Number(payForm.amount),
        description: payForm.description.trim(),
        paymentMethod: payForm.paymentMethod,
        paymentDate: payForm.paymentDate,
        transactionRef: payForm.transactionRef.trim(),
        receiptUrl: payForm.receiptUrl,
        receiptPublicId: payForm.receiptPublicId,
        receiptMimeType: payForm.receiptMimeType,
      });
      if (res?.success) {
        setBanner({ type: 'success', text: res.message || 'Payment details submitted for verification.' });
        setPayModal(null);
        await loadOverview();
        if (activeProjectId === payModal.projectId) await openProjectDetail(activeProjectId, 'payments');
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to submit payment proof.' });
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleRazorpayPay = async () => {
    if (!payModal?.projectId || !payForm.amount || Number(payForm.amount) <= 0) {
      setBanner({ type: 'error', text: 'Please enter a valid amount.' });
      return;
    }
    setSubmittingPay(true);
    try {
      const ok = await loadRazorpayScript();
      if (!ok) {
        setBanner({ type: 'error', text: 'Could not load online payment checkout. Please upload offline UPI/bank receipt instead.' });
        return;
      }

      const orderRes = await createCustomerRazorpayOrder(payModal.projectId, {
        paymentRequestId: payModal.paymentRequest?._id,
        amount: Number(payForm.amount),
        description: payForm.description.trim(),
      });
      const orderData = orderRes?.data;
      if (!orderData?.razorpayOrderId) {
        setBanner({ type: 'error', text: orderRes?.message || 'Online payment unavailable.' });
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.razorpayKeyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'Neevevara Private Limited',
        description: payForm.description,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: customer?.fullName || '',
          email: customer?.email || '',
          contact: customer?.phone || '',
        },
        handler: async (response) => {
          try {
            await verifyCustomerRazorpayPayment(payModal.projectId, response);
            setBanner({ type: 'success', text: 'Online payment successful!' });
            setPayModal(null);
            await loadOverview();
            if (activeProjectId === payModal.projectId) await openProjectDetail(activeProjectId, 'payments');
          } catch (err) {
            setBanner({ type: 'error', text: err?.response?.data?.message || 'Payment verification failed.' });
          }
        },
      });
      rzp.open();
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to start online payment.' });
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateCustomerMe(profileForm);
      if (res?.success) {
        setCustomer(res.data);
        setBanner({ type: 'success', text: 'Your profile has been updated.' });
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to save profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutCustomer();
    } catch {
      // ignore
    }
    navigate('/customer');
  };

  const allDocuments = useMemo(() => {
    const list = [];
    for (const p of projects) {
      for (const d of p.documents || []) {
        list.push({ ...d, projectTitle: p.title, orderCode: p.orderCode });
      }
    }
    return list;
  }, [projects]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#FAF9F6] text-[#0A2540]">
        <div className="flex items-center gap-2 text-sm font-medium">
          <FiLoader className="animate-spin" size={18} />
          <span>Loading your Customer Portal...</span>
        </div>
      </div>
    );
  }

  if (authRequired || !customer) {
    return (
      <div className="min-h-[60vh] bg-[#FAF9F6] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-[#D8D8D2] rounded-sm p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#0A2540]">Customer Sign In Required</h1>
          <p className="text-sm text-[#64748B]">
            Please sign in to view your construction requests, track progress, and manage payments.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link to="/customer" className="px-5 py-2.5 bg-[#0A2540] text-white text-sm font-semibold rounded-xs">
              Customer Sign In
            </Link>
            <Link to="/customer?mode=register" className="px-5 py-2.5 bg-white border border-[#CBD5E1] text-[#334155] text-sm font-semibold rounded-xs">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF9F6] text-[#111822] min-h-screen pb-16">
      <Helmet>
        <title>My Projects &amp; Orders | Neevevara Private Limited</title>
      </Helmet>

      {/* Navy Corporate Header */}
      <section className="bg-[#0A2540] text-white py-7 sm:py-9 border-b border-[#163659]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Neevevara Customer Portal
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Hello, {customer.fullName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-1">
                Track your service requests, progress updates, drawings, and payments in one place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('projects');
                  setActiveProjectId(null);
                  setShowRequestForm(true);
                }}
                className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-[#0A2540] text-xs sm:text-sm font-bold rounded-xs inline-flex items-center gap-1.5"
              >
                <FiPlus size={15} /> Request a Service
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3.5 py-2 bg-[#163659] hover:bg-[#1E4773] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1.5"
              >
                <FiLogOut size={14} /> Sign Out
              </button>
            </div>
          </div>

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
                    setShowRequestForm(false);
                  }}
                  className={`px-3.5 py-2 rounded-xs text-xs sm:text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 transition-colors ${
                    isActive ? 'bg-white text-[#0A2540] font-semibold' : 'text-slate-200 hover:bg-[#163659] hover:text-white'
                  }`}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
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

        {/* Payment Modal (Customer -> Neevevara) */}
        {payModal && (
          <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white border border-[#D8D8D2] rounded-sm max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0A2540]">Record / Pay Neevevara</h3>
                  <p className="text-xs text-[#64748B]">Select your project, pay online, or upload your UPI/bank transfer slip.</p>
                </div>
                <button type="button" onClick={() => setPayModal(null)} className="text-[#64748B] hover:text-[#0A2540]"><FiX size={18} /></button>
              </div>

              <form onSubmit={handleSubmitOfflinePayment} className="space-y-3.5">
                {projects.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Project *</label>
                    <select
                      value={payModal.projectId}
                      disabled={Boolean(payModal.paymentRequest)}
                      onChange={(e) => setPayModal((prev) => ({ ...prev, projectId: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs bg-white disabled:bg-[#F1F5F9]"
                    >
                      {projects.map((proj) => (
                        <option key={proj._id} value={proj._id}>
                          {proj.orderCode} — {proj.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={payForm.amount}
                      onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Payment Date *</label>
                    <input
                      type="date"
                      required
                      value={payForm.paymentDate}
                      onChange={(e) => setPayForm((p) => ({ ...p, paymentDate: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Description *</label>
                  <input
                    type="text"
                    required
                    value={payForm.description}
                    onChange={(e) => setPayForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                  />
                </div>

                {razorpayConfig.razorpayEnabled && (
                  <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-xs text-[#0A2540]">
                      <strong>Pay Online Instantly</strong> via UPI, Card, or NetBanking
                    </div>
                    <button
                      type="button"
                      disabled={submittingPay}
                      onClick={handleRazorpayPay}
                      className="px-4 py-2 bg-[#07558F] text-white text-xs font-semibold rounded-xs shrink-0"
                    >
                      Pay Online with Razorpay
                    </button>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E2E8F0] space-y-3">
                  <div className="text-xs font-semibold text-[#0A2540]">Offline / Bank Transfer / UPI Receipt Upload</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1">Method</label>
                      <select
                        value={payForm.paymentMethod}
                        onChange={(e) => setPayForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs bg-white"
                      >
                        <option value="UPI">UPI</option>
                        <option value="NEFT">NEFT</option>
                        <option value="RTGS">RTGS</option>
                        <option value="IMPS">IMPS</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cheque">Cheque</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1">UTR / Transaction ID</label>
                      <input
                        type="text"
                        value={payForm.transactionRef}
                        onChange={(e) => setPayForm((p) => ({ ...p, transactionRef: e.target.value }))}
                        placeholder="Enter UTR or ref no."
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Upload Receipt / Screenshot / PDF</label>
                    <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8FAFC] border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer">
                      {uploadingReceipt ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                      <span>{payForm.receiptUrl ? 'Receipt Uploaded (Change)' : 'Upload Payment Slip'}</span>
                      <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={uploadingReceipt} onChange={handleReceiptUpload} className="hidden" />
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                  <button type="button" onClick={() => setPayModal(null)} className="px-4 py-2 border border-[#CBD5E1] text-xs font-semibold rounded-xs">
                    Cancel
                  </button>
                  <button type="submit" disabled={submittingPay} className="px-5 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                    {submittingPay ? 'Submitting...' : 'Submit Payment Proof'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── 1. DASHBOARD ────────────────────────────────────────────────── */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className="text-left bg-white border border-[#D8D8D2] hover:border-[#0A2540] rounded-sm p-5"
              >
                <div className="text-xs font-semibold text-[#64748B] uppercase">My Projects / Orders</div>
                <div className="text-2xl font-bold text-[#0A2540] mt-1">{projects.length}</div>
                <div className="text-xs text-[#07558F] mt-2 font-medium">View progress tracker →</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="text-left bg-white border border-[#D8D8D2] hover:border-[#0A2540] rounded-sm p-5"
              >
                <div className="text-xs font-semibold text-[#64748B] uppercase">Verified Payments Made</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">{formatInr(paymentSummary.totalVerified)}</div>
                <div className="text-xs text-[#07558F] mt-2 font-medium">{paymentSummary.totalTransactions} payment entries →</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('projects');
                  setActiveProjectId(null);
                  setShowRequestForm(true);
                }}
                className="text-left bg-[#EFF6FF] border border-[#0A2540] rounded-sm p-5"
              >
                <div className="text-xs font-semibold text-[#0A2540] uppercase">Start Something New</div>
                <div className="text-lg font-bold text-[#0A2540] mt-1">Request Neevevara Service</div>
                <div className="text-xs text-[#07558F] mt-2 font-semibold">+ Submit new requirement →</div>
              </button>
            </div>

            <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0A2540]">Recent Projects &amp; Requests</h2>
              {projects.length === 0 ? (
                <div className="p-8 text-center bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
                  <p className="text-sm text-[#475569]">You have not submitted any project requests yet.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('projects');
                      setShowRequestForm(true);
                    }}
                    className="px-5 py-2.5 bg-[#0A2540] text-white text-xs sm:text-sm font-semibold rounded-xs"
                  >
                    + Request a Neevevara Service
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {projects.slice(0, 4).map((p) => {
                    const meta = getPortalStatusMeta(p.status);
                    return (
                      <div key={p._id} className="p-4 border border-[#E2E8F0] rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[#07558F]">{p.orderCode}</span>
                            <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${meta.classes}`}>{meta.label}</span>
                          </div>
                          <div className="font-semibold text-[#0A2540] mt-0.5">{p.title}</div>
                          <div className="text-xs text-[#64748B]">{p.serviceName} • {p.location}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openProjectDetail(p._id)}
                          className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs shrink-0"
                        >
                          Track Project →
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── 2. MY REQUESTS / PROJECTS ("MY ORDERS" EXPERIENCE) ───────────── */}
        {activeTab === 'projects' && (
          <div className="space-y-5">
            {showRequestForm ? (
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 space-y-5">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0A2540]">Request a Neevevara Service</h2>
                    <p className="text-xs sm:text-sm text-[#64748B]">Tell us what you want built or repaired. Our team will share a quotation for your confirmation.</p>
                  </div>
                  <button type="button" onClick={() => setShowRequestForm(false)} className="text-[#64748B] hover:text-[#0A2540]"><FiX size={18} /></button>
                </div>

                {reqError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xs flex items-center gap-2 text-xs sm:text-sm text-red-700">
                    <FiAlertCircle className="shrink-0" size={15} />
                    <span>{reqError}</span>
                  </div>
                )}

                <form onSubmit={handleCreateRequest} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">Choose Service</label>
                      <select
                        value={requestForm.serviceId}
                        onChange={(e) => {
                          const val = e.target.value;
                          const found = services.find((s) => s._id === val);
                          setRequestForm((p) => ({
                            ...p,
                            serviceId: val,
                            serviceName:
                              val === 'custom'
                                ? 'Custom Villa / Bungalow / Renovation'
                                : found
                                  ? found.title
                                  : '',
                          }));
                        }}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                      >
                        <option value="">Select a Neevevara service...</option>
                        {services.map((s) => (
                          <option key={s._id} value={s._id}>{s.title}</option>
                        ))}
                        <option value="custom">Custom Villa / Bungalow / Renovation</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">Project Title *</label>
                      <input
                        type="text"
                        required
                        value={requestForm.title}
                        onChange={(e) => setRequestForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g. 3000 Sq.Ft. Duplex Villa Construction"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">Site Location / Address *</label>
                      <input
                        type="text"
                        required
                        value={requestForm.location}
                        onChange={(e) => setRequestForm((p) => ({ ...p, location: e.target.value }))}
                        placeholder="Plot / locality / city"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#334155] mb-1.5">Area (Optional)</label>
                        <input
                          type="text"
                          value={requestForm.projectArea}
                          onChange={(e) => setRequestForm((p) => ({ ...p, projectArea: e.target.value }))}
                          placeholder="e.g. 3000 sq.ft."
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#334155] mb-1.5">Contact Phone *</label>
                        <input
                          type="tel"
                          required
                          value={requestForm.contactPhone}
                          onChange={(e) => setRequestForm((p) => ({ ...p, contactPhone: sanitizePhoneInput(e.target.value) }))}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">Project Requirements &amp; Details *</label>
                    <textarea
                      rows={4}
                      required
                      value={requestForm.description}
                      onChange={(e) => setRequestForm((p) => ({ ...p, description: e.target.value }))}
                      placeholder="Describe floors, rooms, renovation scope, or any special requirement..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">Upload Plot Layout, Reference Photo, or Document (Optional)</label>
                    <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8FAFC] border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer">
                      {uploadingReqFile ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                      <span>{uploadingReqFile ? 'Uploading...' : 'Attach Photo / PDF'}</span>
                      <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={uploadingReqFile} onChange={handleRequestFileUpload} className="hidden" />
                    </label>
                    {requestForm.documents.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {requestForm.documents.map((d, i) => (
                          <span key={d.url + i} className="px-2.5 py-1 bg-[#F1F5F9] rounded-xs text-xs inline-flex items-center gap-2">
                            <span>{d.title}</span>
                            <button type="button" onClick={() => setRequestForm((p) => ({ ...p, documents: p.documents.filter((_, idx) => idx !== i) }))} className="text-red-600"><FiX size={12} /></button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button type="button" onClick={() => setShowRequestForm(false)} className="px-4 py-2.5 border border-[#CBD5E1] text-sm rounded-xs">Cancel</button>
                    <button type="submit" disabled={submittingRequest} className="px-6 py-2.5 bg-[#0A2540] text-white text-sm font-semibold rounded-xs">
                      {submittingRequest ? 'Submitting...' : 'Submit Service Request'}
                    </button>
                  </div>
                </form>
              </div>
            ) : activeProjectId ? (
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId(null);
                    setProjectDetail(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#07558F] hover:underline"
                >
                  <FiArrowLeft size={15} /> Back to My Requests &amp; Projects
                </button>

                {loadingProject || !projectDetail?.project ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#64748B]">
                    <FiLoader className="animate-spin" size={16} /> Loading project details...
                  </div>
                ) : (
                  <>
                    {/* Header + Amazon/Myntra Style Order Stepper */}
                    <div className="border-b border-[#E2E8F0] pb-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-[#07558F]">{projectDetail.project.orderCode} • {projectDetail.project.serviceName}</div>
                          <h2 className="font-display text-2xl font-bold text-[#0A2540]">{projectDetail.project.title}</h2>
                          <div className="text-xs sm:text-sm text-[#64748B] mt-1">
                            <FiMapPin className="inline mr-1" />{projectDetail.project.location}
                            {projectDetail.project.projectArea && ` • ${projectDetail.project.projectArea}`}
                          </div>
                        </div>
                        <span className={`px-3 py-1 text-xs font-semibold rounded-full border self-start ${getPortalStatusMeta(projectDetail.project.status).classes}`}>
                          {getPortalStatusMeta(projectDetail.project.status).label}
                        </span>
                      </div>

                      {/* Horizontal Milestone Stepper */}
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2">
                        {ORDER_STEPS.map((step, idx) => {
                          const currentIdx = getStepIndex(projectDetail.project.status);
                          const reached = idx <= currentIdx && projectDetail.project.status !== 'cancelled';
                          return (
                            <div key={step.key} className={`p-2.5 rounded-xs border text-center ${reached ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-[#FAF9F6] border-[#E2E8F0] text-[#64748B]'}`}>
                              <div className={`w-5 h-5 mx-auto rounded-full flex items-center justify-center text-[11px] font-bold mb-1 ${reached ? 'bg-emerald-600 text-white' : 'bg-[#CBD5E1] text-white'}`}>
                                {reached ? <FiCheck size={12} /> : idx + 1}
                              </div>
                              <div className="text-[11px] font-semibold leading-tight">{step.label}</div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Quotation Acceptance Callout */}
                      {projectDetail.project.status === 'quotation-sent' && (
                        <div className="p-4 bg-[#EFF6FF] border border-[#07558F] rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="font-bold text-[#0A2540]">Quotation Shared by Neevevara</div>
                            <div className="text-sm text-[#334155]">
                              <strong>Total Quoted Amount:</strong> {formatInr(projectDetail.project.quotedAmount)}
                              {projectDetail.project.estimatedDuration && ` • Est. Duration: ${projectDetail.project.estimatedDuration}`}
                            </div>
                            {projectDetail.project.quotationNote && (
                              <p className="text-xs text-[#475569]">{projectDetail.project.quotationNote}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={confirmingQuote}
                            onClick={handleConfirmQuotation}
                            className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold rounded-xs shrink-0"
                          >
                            {confirmingQuote ? 'Confirming...' : 'Confirm & Start Project'}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Sub-tabs */}
                    <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
                      {[
                        { id: 'progress', label: 'Progress & Overview' },
                        { id: 'messages', label: `Messages (${projectDetail.project.messages?.length || 0})` },
                        { id: 'documents', label: `Documents (${projectDetail.project.documents?.length || 0})` },
                        { id: 'payments', label: `Payments (${projectDetail.payments?.length || 0})` },
                      ].map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setProjectSubTab(sub.id)}
                          className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xs ${
                            projectSubTab === sub.id ? 'bg-[#0A2540] text-white' : 'bg-[#FAF9F6] text-[#334155] border border-[#E2E8F0]'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>

                    {/* Progress & Overview */}
                    {projectSubTab === 'progress' && (
                      <div className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                            <div className="text-xs text-[#64748B]">Quoted / Agreed Amount</div>
                            <div className="text-xl font-bold text-[#0A2540] mt-1">
                              {projectDetail.project.quotedAmount ? formatInr(projectDetail.project.quotedAmount) : 'Pending Review'}
                            </div>
                          </div>
                          <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                            <div className="text-xs text-[#64748B]">Total Verified Paid</div>
                            <div className="text-xl font-bold text-emerald-700 mt-1">{formatInr(projectDetail.totalPaid)}</div>
                          </div>
                          <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                            <div className="text-xs text-[#64748B]">Est. Duration</div>
                            <div className="text-xl font-bold text-[#0A2540] mt-1">{projectDetail.project.estimatedDuration || 'TBD'}</div>
                          </div>
                        </div>

                        <div className="p-4 border border-[#E2E8F0] rounded-xs text-sm">
                          <div className="font-semibold text-[#0A2540] mb-1">Your Project Requirements</div>
                          <p className="text-[#475569] whitespace-pre-line">{projectDetail.project.description}</p>
                        </div>

                        <div className="space-y-3">
                          <h3 className="font-display text-base font-bold text-[#0A2540]">Project Timeline Updates</h3>
                          {[...(projectDetail.project.updates || [])].reverse().map((u, i) => (
                            <div key={u._id || i} className="p-3.5 border border-[#E2E8F0] bg-[#FAF9F6] rounded-xs">
                              <div className="flex flex-wrap justify-between gap-2 mb-1">
                                <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(u.status).classes}`}>
                                  {getPortalStatusMeta(u.status).label}
                                </span>
                                <span className="text-xs text-[#64748B]">{formatDateShort(u.createdAt)} • {u.updatedByName}</span>
                              </div>
                              <div className="font-semibold text-sm text-[#0A2540]">{u.title}</div>
                              {u.note && <p className="text-xs sm:text-sm text-[#475569] mt-1">{u.note}</p>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Customer Messages */}
                    {projectSubTab === 'messages' && (
                      <div className="space-y-4">
                        <div className="max-h-96 overflow-y-auto space-y-3 p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                          {(projectDetail.project.messages || []).length === 0 ? (
                            <p className="text-sm text-[#64748B] text-center py-6">No messages yet. Ask our team anything about your project.</p>
                          ) : (
                            projectDetail.project.messages.map((m, i) => {
                              const isCustomer = m.senderRole === 'customer';
                              return (
                                <div key={m._id || i} className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}>
                                  <div className={`max-w-[85%] rounded-sm p-3 text-sm ${isCustomer ? 'bg-[#0A2540] text-white' : 'bg-white border border-[#CBD5E1] text-[#111822]'}`}>
                                    <div className={`text-[11px] font-semibold mb-1 ${isCustomer ? 'text-amber-300' : 'text-[#07558F]'}`}>
                                      {m.senderName} • {formatDateShort(m.createdAt)}
                                    </div>
                                    {m.text && <p className="whitespace-pre-line">{m.text}</p>}
                                    {m.attachments?.map((att, aIdx) => (
                                      <a key={att.url + aIdx} href={att.url} target="_blank" rel="noopener noreferrer" className={`mt-1 inline-flex items-center gap-1 text-xs underline ${isCustomer ? 'text-blue-200' : 'text-[#07558F]'}`}>
                                        <FiDownload size={12} /> {att.title}
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                        <form onSubmit={handleSendMsg} className="space-y-2.5">
                          <textarea
                            rows={3}
                            value={msgText}
                            onChange={(e) => setMsgText(e.target.value)}
                            placeholder="Write a message to Neevevara team..."
                            className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-xs"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="px-3.5 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xs text-xs font-semibold text-[#0A2540] cursor-pointer inline-flex items-center gap-1.5">
                              <FiUpload size={13} /> Attach File ({msgFiles.length})
                              <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={handleUploadMsgFile} className="hidden" />
                            </label>
                            <button type="submit" disabled={sendingMsg} className="px-5 py-2 bg-[#0A2540] text-white text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-2">
                              <FiSend size={13} /> {sendingMsg ? 'Sending...' : 'Send Message'}
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Customer Documents */}
                    {projectSubTab === 'documents' && (
                      <div className="space-y-4">
                        <form onSubmit={handleSaveDoc} className="p-4 bg-[#FAF9F6] border border-[#0A2540] rounded-xs space-y-3">
                          <div className="text-sm font-bold text-[#0A2540]">Upload Signed Agreement, Layout, or Requirement File</div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                              type="text"
                              value={docForm.title}
                              onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                              placeholder="Document Title (e.g. Signed Agreement)"
                              className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                            />
                            <select
                              value={docForm.category}
                              onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                              className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                            >
                              <option value="agreement">Signed Agreement (PDF Only)</option>
                              <option value="requirement">Site / Requirement</option>
                              <option value="drawing">Drawing / Plan</option>
                              <option value="other">Other</option>
                            </select>
                            <label className="px-3 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                              {uploadingDoc ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                              <span>
                                {docForm.url
                                  ? 'File Attached (Change)'
                                  : docForm.category === 'agreement'
                                    ? 'Choose PDF Only'
                                    : 'Choose PDF / Image'}
                              </span>
                              <input
                                type="file"
                                accept={docForm.category === 'agreement' ? 'application/pdf,.pdf' : '.pdf,image/jpeg,image/png,image/webp'}
                                disabled={uploadingDoc}
                                onChange={handleDocUpload}
                                className="hidden"
                              />
                            </label>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-[#64748B]">
                              {docForm.category === 'agreement'
                                ? 'Step 1: Choose PDF file only → Step 2: Click Upload Agreement'
                                : 'Step 1: Choose PDF/Image → Step 2: Click Upload Document'}
                            </span>
                            <button type="submit" disabled={savingDoc || !docForm.url || !docForm.title.trim()} className="px-4 py-2 bg-[#0A2540] disabled:opacity-50 text-white text-xs font-semibold rounded-xs">
                              {savingDoc ? 'Saving...' : 'Upload Agreement / Doc'}
                            </button>
                          </div>
                        </form>

                        {(projectDetail.project.documents || []).map((doc, idx) => (
                          <div key={doc._id || idx} className="p-3.5 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-3">
                            <div>
                              <div className="font-semibold text-sm text-[#0A2540]">{doc.title}</div>
                              <div className="text-xs text-[#64748B] capitalize">{doc.category} • Uploaded by {doc.uploadedByName} on {formatDateShort(doc.uploadedAt)}</div>
                            </div>
                            <a href={doc.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1">
                              <FiDownload size={13} /> View
                            </a>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Project Payments (Customer -> Neevevara) */}
                    {projectSubTab === 'payments' && (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
                          <div className="text-sm">
                            <strong>Verified Payments:</strong> <span className="text-emerald-700 font-bold">{formatInr(projectDetail.totalPaid)}</span>
                            {projectDetail.project.quotedAmount ? ` of ${formatInr(projectDetail.project.quotedAmount)}` : ''}
                          </div>
                          <button
                            type="button"
                            onClick={() => openPayModal(projectDetail.project._id)}
                            className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                          >
                            + Submit Payment / Upload Slip
                          </button>
                        </div>

                        {(projectDetail.payments || []).length === 0 ? (
                          <p className="text-sm text-[#64748B]">No payment requests or submissions yet.</p>
                        ) : (
                          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xs">
                            <table className="w-full text-left text-xs sm:text-sm">
                              <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                                <tr>
                                  <th className="p-3">Date / Due</th>
                                  <th className="p-3">Description</th>
                                  <th className="p-3">Method &amp; Ref</th>
                                  <th className="p-3">Amount</th>
                                  <th className="p-3">Status</th>
                                  <th className="p-3">Action / Receipt</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#E2E8F0]">
                                {projectDetail.payments.map((pay) => (
                                  <tr key={pay._id} className="hover:bg-[#FAF9F6]">
                                    <td className="p-3 whitespace-nowrap">
                                      {pay.paymentDate ? formatDateShort(pay.paymentDate) : pay.dueDate ? `Due: ${formatDateShort(pay.dueDate)}` : formatDateShort(pay.createdAt)}
                                    </td>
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
                                      {pay.status === 'requested' || pay.status === 'rejected' ? (
                                        <button
                                          type="button"
                                          onClick={() => openPayModal(projectDetail.project._id, pay)}
                                          className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                                        >
                                          Pay Now
                                        </button>
                                      ) : pay.receiptUrl ? (
                                        <a href={pay.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-[#07558F] font-semibold hover:underline inline-flex items-center gap-1">
                                          <FiDownload size={13} /> Receipt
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
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0A2540]">My Requests &amp; Projects</h2>
                    <p className="text-xs sm:text-sm text-[#64748B]">Select a project below to see live progress, messages, drawings, and payments.</p>
                  </div>
                  <button type="button" onClick={() => setShowRequestForm(true)} className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                    + New Service Request
                  </button>
                </div>

                {projects.length === 0 ? (
                  <div className="p-8 text-center bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-sm text-[#64748B]">
                    No projects yet. Click &ldquo;+ New Service Request&rdquo; to tell us about your project.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {projects.map((p) => {
                      const meta = getPortalStatusMeta(p.status);
                      return (
                        <div key={p._id} className="p-5 border border-[#E2E8F0] rounded-xs flex flex-col justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#07558F]">{p.orderCode}</span>
                              <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${meta.classes}`}>{meta.label}</span>
                            </div>
                            <h3 className="font-display text-lg font-bold text-[#0A2540]">{p.title}</h3>
                            <p className="text-xs text-[#64748B]">{p.serviceName} • {p.location}</p>
                            <div className="pt-2 flex flex-wrap gap-4 text-xs">
                              {p.quotedAmount && <span><strong>Quoted:</strong> {formatInr(p.quotedAmount)}</span>}
                              <span className="text-emerald-700"><strong>Paid:</strong> {formatInr(p.totalPaid)}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openProjectDetail(p._id)}
                            className="w-full py-2.5 bg-[#0A2540] hover:bg-[#073660] text-white text-xs sm:text-sm font-semibold rounded-xs"
                          >
                            {p.status === 'quotation-sent' ? 'Review Quotation & Confirm →' : 'Open Project Tracker →'}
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

        {/* ── 3. MESSAGES SHORTCUT ────────────────────────────────────────── */}
        {activeTab === 'messages' && (
          <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0A2540]">Project Messages</h2>
            {projects.length === 0 ? (
              <p className="text-sm text-[#64748B]">Submit a service request first to message the Neevevara team.</p>
            ) : (
              projects.map((p) => (
                <div key={p._id} className="p-4 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[#0A2540]">{p.title} ({p.orderCode})</div>
                    <div className="text-xs text-[#64748B]">{(p.messages || []).length} messages</div>
                  </div>
                  <button type="button" onClick={() => openProjectDetail(p._id, 'messages')} className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                    Open Chat
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* ── 4. AGREEMENTS & DOCUMENTS ─────────────────────────────────────── */}
        {activeTab === 'documents' && (
          <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0A2540]">Agreements &amp; Project Documents</h2>
              <p className="text-xs sm:text-sm text-[#64748B]">
                Upload signed agreements, site plans, or photos for your project, and download quotations or contracts shared by Neevevara.
              </p>
            </div>

            {projects.length === 0 ? (
              <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs flex flex-wrap items-center justify-between gap-3 text-sm text-[#475569]">
                <span>Submit a service request first to attach project agreements or plans.</span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('projects');
                    setShowRequestForm(true);
                  }}
                  className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs"
                >
                  + Request a Service
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveDoc} className="p-4 bg-[#FAF9F6] border border-[#0A2540] rounded-xs space-y-3">
                <div className="text-sm font-bold text-[#0A2540]">Upload Signed Agreement or Document</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <select
                    value={docForm.projectId || projects[0]?._id || ''}
                    onChange={(e) => setDocForm((p) => ({ ...p, projectId: e.target.value }))}
                    className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  >
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.orderCode} — {p.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={docForm.title}
                    onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Agreement / Document Title"
                    className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                  <select
                    value={docForm.category}
                    onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                    className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  >
                    <option value="agreement">Signed Agreement (PDF Only)</option>
                    <option value="requirement">Site / Requirement</option>
                    <option value="drawing">Drawing / Plan</option>
                    <option value="other">Other</option>
                  </select>
                  <label className="px-3 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                    {uploadingDoc ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                    <span>
                      {docForm.url
                        ? 'File Attached (Change)'
                        : docForm.category === 'agreement'
                          ? 'Choose PDF Only'
                          : 'Choose PDF / Image'}
                    </span>
                    <input
                      type="file"
                      accept={docForm.category === 'agreement' ? 'application/pdf,.pdf' : '.pdf,image/jpeg,image/png,image/webp'}
                      disabled={uploadingDoc}
                      onChange={handleDocUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#64748B]">
                    {docForm.category === 'agreement'
                      ? 'Step 1: Choose PDF file only → Step 2: Click Upload & Save Agreement'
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

            {allDocuments.length === 0 ? (
              <p className="text-sm text-[#64748B]">No documents uploaded yet across your projects.</p>
            ) : (
              allDocuments.map((doc, i) => (
                <div key={doc._id || i} className="p-3.5 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm text-[#0A2540]">{doc.title}</div>
                    <div className="text-xs text-[#64748B] capitalize">
                      {doc.category} • {doc.projectTitle} ({doc.orderCode}) • {formatDateShort(doc.uploadedAt)}
                    </div>
                  </div>
                  <a href={doc.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1">
                    <FiDownload size={13} /> View
                  </a>
                </div>
              ))
            )}
          </div>
        )}

        {/* ── 5. PAYMENTS (CUSTOMER -> NEEVEVARA) ─────────────────────────── */}
        {activeTab === 'payments' && (
          <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A2540]">My Payments to Neevevara</h2>
                <p className="text-xs sm:text-sm text-[#64748B]">View payment requests, upload payment slips for any project, and track verification status.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {projects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openPayModal(projects[0]._id)}
                    className="px-4 py-2.5 bg-[#0A2540] hover:bg-[#073660] text-white text-xs sm:text-sm font-semibold rounded-xs"
                  >
                    + Upload Payment / Record Slip
                  </button>
                )}
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xs text-right">
                  <div className="text-[11px] font-semibold uppercase text-emerald-800">Total Verified Paid</div>
                  <div className="text-xl font-bold text-emerald-700">{formatInr(paymentSummary.totalVerified)}</div>
                </div>
              </div>
            </div>

            {payments.length === 0 ? (
              <div className="p-6 text-center bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
                <p className="text-sm text-[#64748B]">No payment records yet.</p>
                {projects.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => openPayModal(projects[0]._id)}
                    className="px-4 py-2 bg-[#0A2540] text-white text-xs sm:text-sm font-semibold rounded-xs"
                  >
                    + Submit Payment / Upload Slip for Project
                  </button>
                ) : (
                  <p className="text-xs text-[#64748B]">Create a project request first to submit payments against it.</p>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-xs">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Project</th>
                      <th className="p-3">Description</th>
                      <th className="p-3">Method &amp; UTR</th>
                      <th className="p-3">Amount</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Action / Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {payments.map((pay) => (
                      <tr key={pay._id} className="hover:bg-[#FAF9F6]">
                        <td className="p-3 whitespace-nowrap">{formatDateShort(pay.paymentDate || pay.dueDate || pay.createdAt)}</td>
                        <td className="p-3 font-medium text-[#0A2540]">{pay.projectId?.title || pay.paymentRef}</td>
                        <td className="p-3">{pay.description}</td>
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
                          {['requested', 'rejected'].includes(pay.status) && pay.projectId?._id ? (
                            <button type="button" onClick={() => openPayModal(pay.projectId._id, pay)} className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                              {pay.status === 'rejected' ? 'Re-submit Payment' : 'Pay Now'}
                            </button>
                          ) : pay.receiptUrl ? (
                            <a href={pay.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-[#07558F] font-semibold hover:underline inline-flex items-center gap-1">
                              <FiDownload size={13} /> View Receipt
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

        {/* ── 6. MY PROFILE ───────────────────────────────────────────────── */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 space-y-4 max-w-2xl">
            <h2 className="font-display text-xl font-bold text-[#0A2540] border-b border-[#E2E8F0] pb-2">My Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={profileForm.fullName || ''}
                  onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Email (Login ID)</label>
                <input type="text" disabled value={customer.email} className="w-full px-3.5 py-2 text-sm bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1] rounded-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={profileForm.phone || ''}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: sanitizePhoneInput(e.target.value) }))}
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">City</label>
                <input
                  type="text"
                  value={profileForm.city || ''}
                  onChange={(e) => setProfileForm((p) => ({ ...p, city: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#334155] mb-1">Address</label>
                <input
                  type="text"
                  value={profileForm.addressLine || ''}
                  onChange={(e) => setProfileForm((p) => ({ ...p, addressLine: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                />
              </div>
            </div>
            <div className="pt-2">
              <button type="submit" disabled={savingProfile} className="px-6 py-2.5 bg-[#0A2540] text-white text-sm font-semibold rounded-xs">
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default CustomerDashboard;
