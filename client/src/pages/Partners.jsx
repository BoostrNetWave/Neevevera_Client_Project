import { useState, useEffect } from 'react';
import { useSearchParams, useLocation, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  FiCheckCircle,
  FiAlertCircle,
  FiLoader,
  FiArrowRight,
  FiShield,
  FiInfo,
} from 'react-icons/fi';
import api from '../services/api';

const PARTNER_TYPE_OPTIONS = [
  { value: 'individual', label: 'Individual' },
  { value: 'agency', label: 'Agency' },
  { value: 'professional', label: 'Professional' },
  { value: 'other', label: 'Other' },
];

export default function Partners() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const verifyToken = searchParams.get('token');
  const isVerifyRoute = location.pathname.includes('/partners/verify') || Boolean(verifyToken);

  // Email verification states
  const [verifying, setVerifying] = useState(Boolean(verifyToken));
  const [verifySuccess, setVerifySuccess] = useState(false);
  const [verifyError, setVerifyError] = useState(
    !verifyToken && isVerifyRoute ? 'Verification token is missing from the link.' : ''
  );

  // Registration form states
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    city: '',
    pin: '',
    partnerType: 'individual',
    agreementAccepted: false,
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [featureDisabled, setFeatureDisabled] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!verifyToken) return;

    let isMounted = true;
    const executeVerification = async () => {
      try {
        const res = await api.get(`/partners/verify/${encodeURIComponent(verifyToken.trim())}`);
        if (!isMounted) return;
        if (res.data?.success) {
          setVerifySuccess(true);
          setVerifyError('');
        } else {
          setVerifyError(res.data?.error || 'Verification failed.');
        }
      } catch (err) {
        if (!isMounted) return;
        setVerifyError(
          err.response?.data?.error ||
            'This verification link is invalid or has expired. Please register again or contact support.'
        );
      } finally {
        if (isMounted) setVerifying(false);
      }
    };

    executeVerification();
    return () => {
      isMounted = false;
    };
  }, [verifyToken]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (errorMsg) setErrorMsg('');
  };

  const validateForm = () => {
    if (!form.name.trim()) return 'Please enter your full name.';
    const phoneDigits = form.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10) return 'Please enter a valid 10-digit phone number.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (!form.city.trim()) return 'Please enter your city.';
    if (!/^[1-9][0-9]{5}$/.test(form.pin.trim())) {
      return 'Please enter a valid 6-digit Indian PIN code.';
    }
    if (!form.agreementAccepted) {
      return 'You must accept the Partner Terms to continue.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const validationError = validateForm();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        city: form.city.trim(),
        pin: form.pin.trim(),
        partnerType: form.partnerType,
        agreementAccepted: Boolean(form.agreementAccepted),
      };

      const res = await api.post('/partners/register', payload);
      if (res.data?.success) {
        setSubmitted(true);
      } else {
        setErrorMsg(res.data?.error || 'Registration failed. Please check your details.');
      }
    } catch (err) {
      const code = err.response?.data?.code;
      if (err.response?.status === 503 || code === 'PARTNERS_DISABLED') {
        setFeatureDisabled(true);
        setErrorMsg(err.response?.data?.error || 'Marketing partner registration is currently unavailable.');
      } else {
        setErrorMsg(
          err.response?.data?.error ||
            'Registration could not be completed. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // Dedicated Email Verification View
  if (isVerifyRoute) {
    return (
      <div className="w-full bg-[#FAF9F6] min-h-screen text-[#171717] py-16 px-4">
        <Helmet>
          <title>Verify Email | Neevevara Marketing Partners</title>
        </Helmet>
        <div className="max-w-lg mx-auto bg-white p-8 rounded-2xl border border-[#DDDAD1] shadow-xs text-center space-y-5">
          {verifying ? (
            <div className="py-6 space-y-3">
              <FiLoader className="w-8 h-8 animate-spin text-[#07558F] mx-auto" />
              <h1 className="font-display font-bold text-lg text-[#111822]">
                Verifying Your Email...
              </h1>
              <p className="text-xs text-[#6B6B67]">Please wait while we confirm your partner application.</p>
            </div>
          ) : verifySuccess ? (
            <div className="py-4 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-3xl">
                <FiCheckCircle />
              </div>
              <h1 className="font-display font-bold text-2xl text-[#111822]">
                Email Verified Successfully
              </h1>
              <p className="text-sm text-[#4B5563] leading-relaxed">
                Thank you. Your email address has been verified and your marketing partner application is now under review by our team. Once approved, we will email your referral details.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link
                  to="/"
                  className="px-6 py-2.5 bg-[#07558F] text-white rounded-xl text-xs font-bold uppercase tracking-wider"
                >
                  Return to Home
                </Link>
              </div>
            </div>
          ) : (
            <div className="py-4 space-y-4">
              <div className="w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto text-3xl">
                <FiAlertCircle />
              </div>
              <h1 className="font-display font-bold text-2xl text-[#111822]">
                Verification Unsuccessful
              </h1>
              <p className="text-sm text-red-600 leading-relaxed">
                {verifyError || 'This verification link is invalid or has expired.'}
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link
                  to="/partners"
                  className="px-5 py-2.5 bg-[#07558F] text-white rounded-xl text-xs font-bold uppercase tracking-wider"
                >
                  Go to Partner Registration
                </Link>
                <Link
                  to="/enquiry"
                  className="px-5 py-2.5 bg-white border border-[#DDDAD1] text-[#111822] rounded-xl text-xs font-bold uppercase tracking-wider"
                >
                  Contact Support
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#FAF9F6] min-h-screen text-[#171717] pb-16">
      <Helmet>
        <title>Become a Marketing Partner | Neevevara Private Limited</title>
        <meta
          name="description"
          content="Become a Marketing Partner with Neevevara Private Limited. Introduce prospective construction clients and track approved referrals."
        />
      </Helmet>

      {/* Hero Banner */}
      <section className="bg-white pt-10 pb-10 px-4 sm:px-6 lg:px-8 border-b border-[#E3E2DA]">
        <div className="max-w-6xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#07558F]/10 text-[#07558F] rounded-full text-[11px] font-bold uppercase tracking-wider mb-3">
            <FiShield className="text-[13px]" />
            <span>Marketing Partner Programme</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#111822] tracking-tight">
            Become a Marketing Partner
          </h1>
          <p className="text-sm sm:text-base text-[#4B5563] mt-2.5 max-w-2xl leading-relaxed">
            Partner with Neevevara Private Limited to introduce institutional, commercial, or residential construction enquiries and receive verified referral attribution upon approval.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="pt-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white p-6 rounded-2xl border border-[#DDDAD1]/80 shadow-xs space-y-5">
              <h2 className="font-display text-base font-bold text-[#111822]">
                How It Works
              </h2>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-[#07558F]/10 text-[#07558F] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                    1
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-[#111822]">Register &amp; Verify Email</h3>
                    <p className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
                      Submit your details and confirm your email address using the verification link we send you.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-[#07558F]/10 text-[#07558F] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                    2
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-[#111822]">Admin Review &amp; Referral Code</h3>
                    <p className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
                      Once approved by our team, you will receive your unique referral code and shareable link.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-[#07558F]/10 text-[#07558F] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                    3
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-[#111822]">Introduce Clients</h3>
                    <p className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
                      Referred client enquiries are tracked with your partner code and reviewed upon project conversion.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#DDDAD1]/80 text-xs text-[#4B5563] space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-[#07558F]">
                <FiInfo className="text-sm shrink-0" />
                <span>Partner Terms Notice</span>
              </div>
              <p className="leading-relaxed">
                This programme has no joining fees. Incentives are reviewed and verified directly against approved client contracts.
              </p>
              <Link
                to="/partner-terms"
                className="text-xs font-semibold text-[#07558F] hover:underline inline-flex items-center gap-1 pt-1"
              >
                <span>Read Partner Terms &amp; Conditions</span>
                <FiArrowRight className="text-[11px]" />
              </Link>
            </div>
          </div>

          {/* Right Column: Registration Form */}
          <div className="lg:col-span-7">
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-[#DDDAD1]/80 shadow-xs space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#111822]">
                  Partner Registration Form
                </h2>
                <p className="text-xs text-[#4B5563] mt-1">
                  Fill in your details below to apply as a Marketing Partner.
                </p>
              </div>

              {featureDisabled ? (
                <div className="p-6 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-sm text-amber-900">
                  <div className="font-bold flex items-center gap-2">
                    <FiAlertCircle />
                    <span>Registration Currently Unavailable</span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    {errorMsg || 'Marketing partner registration is currently offline. Please check back later or contact our team.'}
                  </p>
                  <Link to="/enquiry" className="inline-block text-xs font-semibold text-[#07558F] hover:underline pt-1">
                    Send General Enquiry →
                  </Link>
                </div>
              ) : submitted ? (
                <div className="p-8 text-center space-y-3 bg-[#FAF9F6] rounded-xl border border-[#DDDAD1]/60">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-2xl">
                    <FiCheckCircle />
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#111822]">
                    Check Your Email to Verify
                  </h3>
                  <p className="text-sm text-[#4B5563] leading-relaxed max-w-md mx-auto">
                    We have sent a verification link to <strong className="text-[#111822]">{form.email}</strong>. Please click that link within 24 hours to verify your email and send your application for admin review.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setForm({
                        name: '',
                        phone: '',
                        email: '',
                        city: '',
                        pin: '',
                        partnerType: 'individual',
                        agreementAccepted: false,
                      });
                    }}
                    className="mt-2 text-xs font-semibold text-[#07558F] hover:underline"
                  >
                    Submit another application →
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
                  {errorMsg && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 flex items-start gap-2">
                      <FiAlertCircle className="shrink-0 text-sm mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div>
                    <label className="block font-semibold text-[#111822] mb-1">
                      Full Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="Enter your full name"
                      value={form.name}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 border border-[#DDDAD1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F] text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-semibold text-[#111822] mb-1">
                        Phone Number <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="tel"
                        name="phone"
                        required
                        placeholder="Enter 10-digit phone number"
                        value={form.phone}
                        onChange={handleChange}
                        className="w-full px-3.5 py-2.5 border border-[#DDDAD1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F] text-sm"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#111822] mb-1">
                        Email Address <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="email"
                        name="email"
                        required
                        placeholder="Enter your email address"
                        value={form.email}
                        onChange={handleChange}
                        className="w-full px-3.5 py-2.5 border border-[#DDDAD1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F] text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-semibold text-[#111822] mb-1">
                        City <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        name="city"
                        required
                        placeholder="Enter your city"
                        value={form.city}
                        onChange={handleChange}
                        className="w-full px-3.5 py-2.5 border border-[#DDDAD1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F] text-sm"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#111822] mb-1">
                        PIN Code <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        name="pin"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="6-digit PIN code"
                        value={form.pin}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                          setForm((prev) => ({ ...prev, pin: digits }));
                          if (errorMsg) setErrorMsg('');
                        }}
                        className="w-full px-3.5 py-2.5 border border-[#DDDAD1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F] text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-[#111822] mb-1">
                      Partner Type
                    </label>
                    <select
                      name="partnerType"
                      value={form.partnerType}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 border border-[#DDDAD1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F] text-sm"
                    >
                      {PARTNER_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pt-1">
                    <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#4B5563]">
                      <input
                        type="checkbox"
                        name="agreementAccepted"
                        checked={form.agreementAccepted}
                        onChange={handleChange}
                        className="mt-0.5 rounded text-[#07558F] focus:ring-[#07558F] cursor-pointer"
                      />
                      <span>
                        I accept the{' '}
                        <Link to="/partner-terms" target="_blank" className="text-[#07558F] font-semibold underline">
                          Partner Terms &amp; Agreement
                        </Link>
                        . <span className="text-red-600">*</span>
                      </span>
                    </label>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 bg-[#07558F] text-white hover:bg-[#054370] rounded-xl font-display font-bold text-sm transition-all shadow-xs disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <FiLoader className="animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <span>Submit Registration</span>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
