import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useCompanyInfo } from '../context/CompanyContextStore';
import {
  FiCheck,
  FiSearch,
  FiX,
  FiAlertCircle,
  FiLoader,
  FiUser,
  FiMapPin,
  FiShield,
  FiBriefcase,
  FiArrowRight,
  FiLock,
  FiUsers,
  FiUpload,
  FiFileText,
} from 'react-icons/fi';
import {
  fetchPublicDisciplines,
  loginVendor,
  registerVendor,
  uploadPublicVendorDoc,
} from '../services/vendor.api';
import {
  toTitleCase,
  sanitizeAadhaarInput,
  sanitizePanInput,
  sanitizePinInput,
  sanitizePhoneInput,
  isValidAadhaar,
  isValidPan,
  isValidPinCode,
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

const INITIAL_FORM = {
  contactPerson: '',
  companyName: '',
  email: '',
  phone: '',
  vendorTypes: ['Contractor'],
  password: '',
  confirmPassword: '',
  addressLine: '',
  city: '',
  state: '',
  pinCode: '',
  country: 'India',
  aadhaarNumber: '',
  panNumber: '',
  nomineeName: '',
  nomineeRelationship: '',
};

const Vendors = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { company } = useCompanyInfo();
  const initialMode = searchParams.get('mode') === 'login' ? 'login' : 'register';

  const [mode, setMode] = useState(initialMode);
  const [disciplines, setDisciplines] = useState([]);
  const [loadingDisciplines, setLoadingDisciplines] = useState(true);
  const [disciplinesError, setDisciplinesError] = useState('');
  const [portalSettings, setPortalSettings] = useState({
    nomineeEnabled: true,
    nomineeRequired: false,
    allowProfileEdits: true,
  });

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [selectedDisciplineIds, setSelectedDisciplineIds] = useState([]);
  const [disciplineQuery, setDisciplineQuery] = useState('');
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [docLabel, setDocLabel] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedVendor, setSubmittedVendor] = useState(null);

  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    let mounted = true;
    const loadDisciplines = async () => {
      setLoadingDisciplines(true);
      setDisciplinesError('');
      try {
        const res = await fetchPublicDisciplines(formData.vendorTypes);
        if (!mounted) return;
        const activeList = Array.isArray(res?.data) ? res.data : [];
        setDisciplines(activeList);
        if (res?.settings) {
          setPortalSettings(res.settings);
        }
        setSelectedDisciplineIds((prev) =>
          prev.filter((id) => activeList.some((item) => item._id === id))
        );
      } catch (err) {
        if (!mounted) return;
        setDisciplinesError(
          err?.response?.data?.message || 'Unable to load available services right now. Please refresh.'
        );
      } finally {
        if (mounted) setLoadingDisciplines(false);
      }
    };

    loadDisciplines();
    return () => {
      mounted = false;
    };
  }, [formData.vendorTypes]);

  const filteredDisciplines = useMemo(() => {
    const q = disciplineQuery.trim().toLowerCase();
    if (!q) return disciplines;
    return disciplines.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.description && d.description.toLowerCase().includes(q))
    );
  }, [disciplines, disciplineQuery]);

  const selectedDisciplineObjects = useMemo(
    () => disciplines.filter((d) => selectedDisciplineIds.includes(d._id)),
    [disciplines, selectedDisciplineIds]
  );

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'login') {
      setSearchParams({ mode: 'login' });
    } else {
      setSearchParams({});
    }
  };

  const handleTitleBlur = (field) => {
    setFormData((prev) => ({
      ...prev,
      [field]: toTitleCase(prev[field]),
    }));
  };

  const clearFieldError = (field) => {
    if (!fieldErrors[field]) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const toggleVendorType = (typeName) => {
    setFormData((prev) => {
      const exists = prev.vendorTypes.includes(typeName);
      const next = exists
        ? prev.vendorTypes.filter((t) => t !== typeName)
        : [...prev.vendorTypes, typeName];
      return { ...prev, vendorTypes: next };
    });
    clearFieldError('vendorTypes');
  };

  const toggleDiscipline = (id) => {
    setSelectedDisciplineIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    clearFieldError('disciplines');
  };

  const handleDocumentUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    setSubmitError('');
    try {
      const res = await uploadPublicVendorDoc(file);
      if (res?.url) {
        setUploadedDocs((prev) => [
          ...prev,
          {
            label: docLabel.trim() || file.name,
            url: res.url,
            mimeType: file.type,
          },
        ]);
        setDocLabel('');
      }
    } catch (err) {
      setSubmitError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          'Could not upload file. Allowed files: PDF, JPG, PNG (up to 10 MB).'
      );
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const validateForm = () => {
    const errors = {};
    const contactPerson = toTitleCase(formData.contactPerson);
    const email = formData.email.trim();
    const phoneDigits = formData.phone.replace(/\D/g, '');
    const addressLine = toTitleCase(formData.addressLine);
    const city = toTitleCase(formData.city);
    const state = toTitleCase(formData.state);
    const country = toTitleCase(formData.country);

    if (!contactPerson) errors.contactPerson = 'Please enter your full name.';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!phoneDigits || phoneDigits.length < 10) {
      errors.phone = 'Please enter a valid 10-digit mobile number.';
    }
    if (!Array.isArray(formData.vendorTypes) || formData.vendorTypes.length === 0) {
      errors.vendorTypes = 'Please select at least one vendor type.';
    }
    if (!formData.password || formData.password.length < 6) {
      errors.password = 'Create a password of at least 6 characters so you can sign in later.';
    }
    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (selectedDisciplineIds.length === 0) {
      errors.disciplines = 'Please select at least one service you provide.';
    }
    if (!addressLine) errors.addressLine = 'Please enter your house, building, or street address.';
    if (!city) errors.city = 'Please enter your city.';
    if (!state) errors.state = 'Please enter your state.';
    if (!isValidPinCode(formData.pinCode)) errors.pinCode = 'PIN code must be 6 digits.';
    if (!country) errors.country = 'Please enter your country.';

    if (formData.aadhaarNumber && !isValidAadhaar(formData.aadhaarNumber)) {
      errors.aadhaarNumber = 'Aadhaar number must contain exactly 12 digits.';
    }
    if (formData.panNumber && !isValidPan(formData.panNumber)) {
      errors.panNumber = 'Enter a valid 10-character PAN number (e.g. ABCDE1234F).';
    }

    if (portalSettings.nomineeEnabled && portalSettings.nomineeRequired) {
      if (!toTitleCase(formData.nomineeName)) {
        errors.nomineeName = 'Please enter nominee name.';
      }
      if (!toTitleCase(formData.nomineeRelationship)) {
        errors.nomineeRelationship = 'Please enter relationship with nominee.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!validateForm()) {
      setSubmitError('Please check the highlighted fields below before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const primaryType = formData.vendorTypes[0] || 'Contractor';
      const payload = {
        applicantType:
          primaryType === 'Engineer / Consultant' || primaryType === 'Freelancer' || primaryType === 'Skilled Worker'
            ? 'freelancer'
            : 'company',
        vendorType: primaryType,
        vendorTypes: formData.vendorTypes,
        contactPerson: toTitleCase(formData.contactPerson),
        companyName: toTitleCase(formData.companyName),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        password: formData.password,
        disciplineIds: selectedDisciplineIds,
        addressLine: toTitleCase(formData.addressLine),
        city: toTitleCase(formData.city),
        state: toTitleCase(formData.state),
        pinCode: formData.pinCode.trim(),
        country: toTitleCase(formData.country) || 'India',
        aadhaarNumber: formData.aadhaarNumber || undefined,
        panNumber: formData.panNumber ? sanitizePanInput(formData.panNumber) : undefined,
        nomineeName: portalSettings.nomineeEnabled ? toTitleCase(formData.nomineeName) : '',
        nomineeRelationship: portalSettings.nomineeEnabled ? toTitleCase(formData.nomineeRelationship) : '',
        documents: uploadedDocs,
      };

      const res = await registerVendor(payload);
      if (res?.success && res?.data?.vendor) {
        setSubmittedVendor(res.data.vendor);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setSubmitError(res?.message || 'Unable to submit application. Please try again.');
      }
    } catch (err) {
      setSubmitError(
        err?.response?.data?.message ||
          err?.message ||
          'Something went wrong while submitting your application. Your entered details have been kept.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!loginData.email.trim() || !loginData.password) {
      setLoginError('Please enter your email address and password.');
      return;
    }

    setLoginLoading(true);
    try {
      const res = await loginVendor({
        email: loginData.email.trim().toLowerCase(),
        password: loginData.password,
      });
      if (res?.success) {
        navigate('/vendors/dashboard');
      } else {
        setLoginError(res?.message || 'Invalid email or password.');
      }
    } catch (err) {
      setLoginError(err?.response?.data?.message || 'Unable to sign in right now. Please try again.');
    } finally {
      setLoginLoading(false);
    }
  };

  const aadhaarPreview = formData.aadhaarNumber
    ? `XXXX-XXXX-${formData.aadhaarNumber.slice(-4)}`
    : 'Not Provided';

  return (
    <div className="bg-[#FAF9F6] text-[#111822] min-h-screen">
      <Helmet>
        <title>Vendor Registration & Portal | Neevevara Private Limited</title>
        <meta
          name="description"
          content="Register once with Neevevara Private Limited across multiple vendor types and services, apply for open tenders, manage projects, and view payment history."
        />
      </Helmet>

      {/* Top Portal Header */}
      <section className="bg-[#0A2540] text-white py-10 sm:py-14 border-b border-[#163659]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2">
                Neevevara Private Limited
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight">
                Vendor Registration & Portal
              </h1>
              <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl">
                Register once as a contractor, supplier, engineer, or worker. Choose your work types and services, receive work tenders, and track every project and payment.
              </p>
            </div>

            <div className="inline-flex bg-[#06182B] p-1 rounded border border-[#1E3F66] self-start">
              <button
                type="button"
                onClick={() => handleModeSwitch('register')}
                className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xs transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-[#0A2540]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                New Registration
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('login')}
                className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xs transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#0A2540]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Vendor Sign In
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          {mode === 'login' ? (
            <div className="max-w-md mx-auto bg-white border border-[#D8D8D2] rounded-sm p-6 sm:p-8 shadow-xs">
              <div className="mb-6">
                <h2 className="font-display text-xl font-bold text-[#0A2540]">Sign In to Vendor Portal</h2>
                <p className="text-sm text-[#6B6B67] mt-1">
                  Check your approval, view open tenders, send quotations, and track your payments.
                </p>
              </div>

              {loginError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xs flex items-start gap-2.5 text-sm text-red-700">
                  <FiAlertCircle className="shrink-0 mt-0.5" size={16} />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    Email Address <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={loginData.email}
                    onChange={(e) => setLoginData((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="Enter your registered email"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    Password <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    value={loginData.password}
                    onChange={(e) => setLoginData((prev) => ({ ...prev, password: e.target.value }))}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-3 bg-[#0A2540] hover:bg-[#073660] disabled:opacity-60 text-white text-sm font-semibold rounded-xs transition-colors flex items-center justify-center gap-2"
                >
                  {loginLoading && <FiLoader className="animate-spin" size={16} />}
                  <span>{loginLoading ? 'Signing In...' : 'Sign In'}</span>
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-[#E2E8F0] text-center text-sm text-[#6B6B67]">
                New vendor or contractor?{' '}
                <button
                  type="button"
                  onClick={() => handleModeSwitch('register')}
                  className="font-semibold text-[#07558F] hover:underline"
                >
                  Register here
                </button>
              </div>
            </div>
          ) : submittedVendor ? (
            <div className="max-w-2xl mx-auto bg-white border border-[#D8D8D2] rounded-sm p-6 sm:p-10 shadow-xs text-center space-y-6">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <FiCheck size={28} />
              </div>

              <div>
                <h2 className="font-display text-2xl font-bold text-[#0A2540]">Application Submitted</h2>
                <p className="text-base text-[#334155] mt-2">
                  Your application has been submitted successfully. Our team will review your details.
                </p>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xs p-5 text-left space-y-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#64748B]">Applicant Name:</span>
                  <span className="font-semibold text-[#0A2540]">{submittedVendor.contactPerson}</span>
                </div>
                {submittedVendor.companyName && (
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-[#64748B]">Business / Company:</span>
                    <span className="font-semibold text-[#0A2540]">{submittedVendor.companyName}</span>
                  </div>
                )}
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#64748B]">Vendor Types:</span>
                  <span className="font-semibold text-[#0A2540]">
                    {(submittedVendor.vendorTypes || [submittedVendor.vendorType]).join(', ')}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#64748B]">Status:</span>
                  <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    Pending Approval
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B] block mb-1.5">Selected Services:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(submittedVendor.disciplines || []).map((d) => (
                      <span
                        key={d.disciplineId || d.name}
                        className="px-2.5 py-1 text-xs font-medium bg-white border border-[#CBD5E1] rounded-xs text-[#0A2540]"
                      >
                        {d.name} — Pending Review
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/vendors/dashboard')}
                  className="w-full sm:w-auto px-6 py-3 bg-[#0A2540] hover:bg-[#073660] text-white text-sm font-semibold rounded-xs transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>Open My Vendor Portal</span>
                  <FiArrowRight size={16} />
                </button>
                <Link
                  to="/"
                  className="w-full sm:w-auto px-6 py-3 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#334155] text-sm font-semibold rounded-xs transition-colors"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-6">
              {submitError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xs flex items-start gap-3 text-sm text-red-700">
                  <FiAlertCircle className="shrink-0 mt-0.5" size={18} />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Section A — Basic Information & Multiple Vendor Types */}
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 shadow-xs">
                <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#E2E8F0]">
                  <span className="w-7 h-7 rounded-full bg-[#0A2540] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    A
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0A2540]">Basic Details</h2>
                    <p className="text-xs text-[#64748B]">Enter your name, business details, and login password.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Full Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.contactPerson}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, contactPerson: e.target.value }));
                        clearFieldError('contactPerson');
                      }}
                      onBlur={() => handleTitleBlur('contactPerson')}
                      placeholder="Enter your full name"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.contactPerson ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.contactPerson && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.contactPerson}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Business / Company Name <span className="text-[#64748B] font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={formData.companyName}
                      onChange={(e) => setFormData((p) => ({ ...p, companyName: e.target.value }))}
                      onBlur={() => handleTitleBlur('companyName')}
                      placeholder="Enter your company or shop name"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Email Address <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, email: e.target.value }));
                        clearFieldError('email');
                      }}
                      placeholder="Enter your email address"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.email ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.email && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Mobile Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, phone: sanitizePhoneInput(e.target.value) }));
                        clearFieldError('phone');
                      }}
                      placeholder="10-digit mobile number"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.phone ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.phone}</p>
                    )}
                  </div>

                  {/* Separate Multi-Select Vendor Types */}
                  <div className="sm:col-span-2 pt-2 border-t border-[#F1F5F9]">
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      What type of vendor are you? <span className="text-red-600">*</span>
                    </label>
                    <p className="text-xs text-[#64748B] mb-2.5">
                      You can select more than one (for example: Contractor and Supplier).
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {VENDOR_TYPE_OPTIONS.map((typeName) => {
                        const checked = formData.vendorTypes.includes(typeName);
                        return (
                          <button
                            key={typeName}
                            type="button"
                            onClick={() => toggleVendorType(typeName)}
                            aria-pressed={checked}
                            className={`px-3 py-2 rounded-xs border text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                              checked
                                ? 'bg-[#0A2540] text-white border-[#0A2540]'
                                : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#64748B]'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-xs border flex items-center justify-center ${
                                checked ? 'bg-white text-[#0A2540] border-white' : 'border-[#94A3B8]'
                              }`}
                            >
                              {checked && <FiCheck size={11} />}
                            </span>
                            <span>{typeName}</span>
                          </button>
                        );
                      })}
                    </div>
                    {fieldErrors.vendorTypes && (
                      <p className="text-xs text-red-600 mt-1.5">{fieldErrors.vendorTypes}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:col-span-2 pt-2 border-t border-[#F1F5F9]">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Create Password <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="password"
                        value={formData.password}
                        onChange={(e) => {
                          setFormData((p) => ({ ...p, password: e.target.value }));
                          clearFieldError('password');
                        }}
                        placeholder="Minimum 6 characters"
                        className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                          fieldErrors.password ? 'border-red-500' : 'border-[#CBD5E1]'
                        }`}
                      />
                      {fieldErrors.password && (
                        <p className="text-xs text-red-600 mt-1">{fieldErrors.password}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Confirm Password <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="password"
                        value={formData.confirmPassword}
                        onChange={(e) => {
                          setFormData((p) => ({ ...p, confirmPassword: e.target.value }));
                          clearFieldError('confirmPassword');
                        }}
                        placeholder="Re-enter password"
                        className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                          fieldErrors.confirmPassword ? 'border-red-500' : 'border-[#CBD5E1]'
                        }`}
                      />
                      {fieldErrors.confirmPassword && (
                        <p className="text-xs text-red-600 mt-1">{fieldErrors.confirmPassword}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section B — Services / Disciplines Offered */}
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#0A2540] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      B
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0A2540]">What services do you provide?</h2>
                      <p className="text-xs text-[#64748B]">
                        Select all the work disciplines you handle (for example: Civil Work, Electrical, Plumbing). You can choose more than one.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#0A2540] bg-[#F1F5F9] px-3 py-1 rounded-full self-start sm:self-auto">
                    {selectedDisciplineIds.length} Selected
                  </span>
                </div>

                {selectedDisciplineObjects.length > 0 && (
                  <div className="mb-4 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xs">
                    <div className="text-xs font-semibold text-[#475569] mb-2">Selected Services:</div>
                    <div className="flex flex-wrap gap-2">
                      {selectedDisciplineObjects.map((disc) => (
                        <span
                          key={disc._id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0A2540] text-white rounded-xs"
                        >
                          <span>{disc.name}</span>
                          <button
                            type="button"
                            onClick={() => toggleDiscipline(disc._id)}
                            aria-label={`Remove ${disc.name}`}
                            className="hover:text-blue-200 focus:outline-none"
                          >
                            <FiX size={14} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {disciplines.length > 4 && (
                  <div className="relative mb-4">
                    <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" size={15} />
                    <input
                      type="text"
                      value={disciplineQuery}
                      onChange={(e) => setDisciplineQuery(e.target.value)}
                      placeholder="Search available services..."
                      className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                    />
                  </div>
                )}

                {loadingDisciplines ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#64748B]">
                    <FiLoader className="animate-spin" size={16} />
                    <span>Loading available services...</span>
                  </div>
                ) : disciplinesError ? (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-xs text-sm text-red-700">
                    {disciplinesError}
                  </div>
                ) : disciplines.length === 0 ? (
                  <div className="p-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xs text-center text-sm text-[#475569]">
                    No eligible services are currently available for the chosen vendor type. Try selecting another vendor type above.
                  </div>
                ) : filteredDisciplines.length === 0 ? (
                  <div className="p-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xs text-center text-sm text-[#475569]">
                    No services match &ldquo;{disciplineQuery}&rdquo;. Try another keyword.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredDisciplines.map((disc) => {
                      const isSelected = selectedDisciplineIds.includes(disc._id);
                      return (
                        <button
                          key={disc._id}
                          type="button"
                          onClick={() => toggleDiscipline(disc._id)}
                          aria-pressed={isSelected}
                          className={`text-left p-3.5 rounded-xs border transition-colors flex items-start gap-3 ${
                            isSelected
                              ? 'bg-[#EFF6FF] border-[#0A2540] ring-1 ring-[#0A2540]'
                              : 'bg-white border-[#CBD5E1] hover:border-[#64748B]'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-xs border flex items-center justify-center shrink-0 mt-0.5 ${
                              isSelected
                                ? 'bg-[#0A2540] border-[#0A2540] text-white'
                                : 'bg-white border-[#94A3B8]'
                            }`}
                          >
                            {isSelected && <FiCheck size={13} />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#0A2540] leading-snug">{disc.name}</div>
                            {disc.description && (
                              <div className="text-xs text-[#64748B] mt-1 line-clamp-2">{disc.description}</div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {fieldErrors.disciplines && (
                  <p className="text-xs text-red-600 mt-2">{fieldErrors.disciplines}</p>
                )}
              </div>

              {/* Section C — Address Details */}
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 shadow-xs">
                <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#E2E8F0]">
                  <span className="w-7 h-7 rounded-full bg-[#0A2540] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    C
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0A2540]">Address Details</h2>
                    <p className="text-xs text-[#64748B]">Enter your office or home address.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      House / Building / Street Address <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.addressLine}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, addressLine: e.target.value }));
                        clearFieldError('addressLine');
                      }}
                      onBlur={() => handleTitleBlur('addressLine')}
                      placeholder="Enter house number, building name, and street"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.addressLine ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.addressLine && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.addressLine}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      City <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, city: e.target.value }));
                        clearFieldError('city');
                      }}
                      onBlur={() => handleTitleBlur('city')}
                      placeholder="Enter city"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.city ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.city && <p className="text-xs text-red-600 mt-1">{fieldErrors.city}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      State <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.state}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, state: e.target.value }));
                        clearFieldError('state');
                      }}
                      onBlur={() => handleTitleBlur('state')}
                      placeholder="Enter state"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.state ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.state && <p className="text-xs text-red-600 mt-1">{fieldErrors.state}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      PIN Code <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.pinCode}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, pinCode: sanitizePinInput(e.target.value) }));
                        clearFieldError('pinCode');
                      }}
                      placeholder="6-digit PIN code"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.pinCode ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.pinCode && <p className="text-xs text-red-600 mt-1">{fieldErrors.pinCode}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Country <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.country}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, country: e.target.value }));
                        clearFieldError('country');
                      }}
                      onBlur={() => handleTitleBlur('country')}
                      placeholder="Enter country"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.country ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.country && <p className="text-xs text-red-600 mt-1">{fieldErrors.country}</p>}
                  </div>
                </div>
              </div>

              {/* Section D — Identity & Documents */}
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 shadow-xs space-y-5">
                <div className="flex items-center gap-2.5 pb-4 border-b border-[#E2E8F0]">
                  <span className="w-7 h-7 rounded-full bg-[#0A2540] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    D
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0A2540]">Identity & Documents</h2>
                    <p className="text-xs text-[#64748B]">
                      Identity details are protected and only visible to authorized company administrators.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Aadhaar Number <span className="text-[#64748B] font-normal">(12 digits)</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoCapitalize="none"
                      value={formData.aadhaarNumber}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, aadhaarNumber: sanitizeAadhaarInput(e.target.value) }));
                        clearFieldError('aadhaarNumber');
                      }}
                      placeholder="Enter 12-digit Aadhaar number"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.aadhaarNumber ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    <p className="text-[11px] text-[#64748B] mt-1 flex items-center gap-1">
                      <FiLock size={11} /> Numbers only. Masked in general views.
                    </p>
                    {fieldErrors.aadhaarNumber && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.aadhaarNumber}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      PAN Number <span className="text-[#64748B] font-normal">(Auto uppercase)</span>
                    </label>
                    <input
                      type="text"
                      value={formData.panNumber}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, panNumber: sanitizePanInput(e.target.value) }));
                        clearFieldError('panNumber');
                      }}
                      placeholder="e.g. ABCDE1234F"
                      className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs uppercase focus:outline-none focus:border-[#0A2540] ${
                        fieldErrors.panNumber ? 'border-red-500' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {fieldErrors.panNumber && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.panNumber}</p>
                    )}
                  </div>
                </div>

                {/* Optional Document Upload */}
                <div className="pt-4 border-t border-[#F1F5F9]">
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Upload Documents <span className="text-[#64748B] font-normal">(Optional — GST Certificate, Work Profile, ID Proof in PDF/JPG/PNG)</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5 mt-2">
                    <input
                      type="text"
                      value={docLabel}
                      onChange={(e) => setDocLabel(e.target.value)}
                      placeholder="Document name (e.g. GST Certificate)"
                      className="flex-1 px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                    />
                    <label className="px-4 py-2 bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#0A2540] text-[#0A2540] text-xs sm:text-sm font-semibold rounded-xs cursor-pointer inline-flex items-center justify-center gap-2 shrink-0">
                      {uploadingDoc ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                      <span>{uploadingDoc ? 'Uploading...' : 'Choose File'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        disabled={uploadingDoc}
                        onChange={handleDocumentUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {uploadedDocs.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {uploadedDocs.map((doc, idx) => (
                        <div
                          key={doc.url + idx}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xs text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FiFileText className="text-[#0A2540] shrink-0" size={14} />
                            <span className="font-medium text-[#0A2540] truncate">{doc.label}</span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <a href={doc.url} target="_blank" rel="noopener noreferrer" className="text-[#07558F] hover:underline">
                              View
                            </a>
                            <button
                              type="button"
                              onClick={() => setUploadedDocs((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-red-600 hover:text-red-700"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Section E — Nominee Details */}
              {portalSettings.nomineeEnabled && (
                <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 shadow-xs">
                  <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#E2E8F0]">
                    <span className="w-7 h-7 rounded-full bg-[#0A2540] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      E
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0A2540]">
                        Nominee Details {!portalSettings.nomineeRequired && '(Optional)'}
                      </h2>
                      <p className="text-xs text-[#64748B]">Provide a family member or trusted contact for records.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Nominee Name {portalSettings.nomineeRequired && <span className="text-red-600">*</span>}
                      </label>
                      <input
                        type="text"
                        value={formData.nomineeName}
                        onChange={(e) => {
                          setFormData((p) => ({ ...p, nomineeName: e.target.value }));
                          clearFieldError('nomineeName');
                        }}
                        onBlur={() => handleTitleBlur('nomineeName')}
                        placeholder="Enter nominee full name"
                        className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                          fieldErrors.nomineeName ? 'border-red-500' : 'border-[#CBD5E1]'
                        }`}
                      />
                      {fieldErrors.nomineeName && (
                        <p className="text-xs text-red-600 mt-1">{fieldErrors.nomineeName}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Relationship with Nominee {portalSettings.nomineeRequired && <span className="text-red-600">*</span>}
                      </label>
                      <input
                        type="text"
                        value={formData.nomineeRelationship}
                        onChange={(e) => {
                          setFormData((p) => ({ ...p, nomineeRelationship: e.target.value }));
                          clearFieldError('nomineeRelationship');
                        }}
                        onBlur={() => handleTitleBlur('nomineeRelationship')}
                        placeholder="e.g. Spouse, Son, Daughter, Brother"
                        className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-xs focus:outline-none focus:border-[#0A2540] ${
                          fieldErrors.nomineeRelationship ? 'border-red-500' : 'border-[#CBD5E1]'
                        }`}
                      />
                      {fieldErrors.nomineeRelationship && (
                        <p className="text-xs text-red-600 mt-1">{fieldErrors.nomineeRelationship}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Section F — Review & Final Submission */}
              <div className="bg-white border border-[#D8D8D2] rounded-sm p-5 sm:p-7 shadow-xs">
                <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#E2E8F0]">
                  <span className="w-7 h-7 rounded-full bg-[#0A2540] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {portalSettings.nomineeEnabled ? 'F' : 'E'}
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0A2540]">Review & Submit Application</h2>
                    <p className="text-xs text-[#64748B]">Confirm your details before submitting.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xs p-4 sm:p-5 text-sm mb-6">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-[#0A2540]">
                      <FiUser size={14} /> Basic Details
                    </div>
                    <p className="text-[#334155]">
                      <span className="text-[#64748B]">Name:</span> {toTitleCase(formData.contactPerson) || '—'}
                    </p>
                    <p className="text-[#334155]">
                      <span className="text-[#64748B]">Business:</span> {toTitleCase(formData.companyName) || 'Individual'}
                    </p>
                    <p className="text-[#334155]">
                      <span className="text-[#64748B]">Vendor Types:</span> {formData.vendorTypes.join(', ') || '—'}
                    </p>
                    <p className="text-[#334155]">
                      <span className="text-[#64748B]">Contact:</span> {formData.email || '—'} • {formData.phone || '—'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-[#0A2540]">
                      <FiMapPin size={14} /> Address & Identity
                    </div>
                    <p className="text-[#334155]">
                      {[
                        toTitleCase(formData.addressLine),
                        toTitleCase(formData.city),
                        toTitleCase(formData.state),
                        formData.pinCode,
                        toTitleCase(formData.country),
                      ]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </p>
                    <p className="text-[#334155] flex items-center gap-1.5">
                      <FiShield size={13} className="text-[#64748B]" />
                      <span>Aadhaar: {aadhaarPreview} | PAN: {formData.panNumber || 'Not Provided'}</span>
                    </p>
                    {portalSettings.nomineeEnabled && (formData.nomineeName || formData.nomineeRelationship) && (
                      <p className="text-[#334155] flex items-center gap-1.5">
                        <FiUsers size={13} className="text-[#64748B]" />
                        <span>
                          Nominee: {toTitleCase(formData.nomineeName) || '—'} ({toTitleCase(formData.nomineeRelationship) || '—'})
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-2 pt-3 border-t border-[#E2E8F0]">
                    <div className="flex items-center gap-2 font-semibold text-[#0A2540] mb-2">
                      <FiBriefcase size={14} /> Selected Services ({selectedDisciplineObjects.length})
                    </div>
                    {selectedDisciplineObjects.length === 0 ? (
                      <p className="text-xs text-[#64748B]">No services selected yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedDisciplineObjects.map((d) => (
                          <span
                            key={d._id}
                            className="px-2.5 py-1 text-xs font-medium bg-white border border-[#CBD5E1] rounded-xs text-[#0A2540]"
                          >
                            {d.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <p className="text-xs text-[#64748B]">
                    Need help? Call us at <strong className="text-[#0A2540]">{company.phone || '+91 8596911655'}</strong>
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto px-8 py-3.5 bg-[#0A2540] hover:bg-[#073660] disabled:opacity-60 text-white text-sm font-semibold rounded-xs transition-colors flex items-center justify-center gap-2"
                  >
                    {submitting && <FiLoader className="animate-spin" size={16} />}
                    <span>{submitting ? 'Submitting Application...' : 'Submit Application'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};

export default Vendors;
