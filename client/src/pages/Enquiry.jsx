import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FiCheckCircle, FiAlertCircle, FiClock, FiPhone } from 'react-icons/fi';
import { submitEnquiry } from '../services/enquiry.api';
import { useCompanyInfo } from '../context/CompanyContextStore';

const TOPIC_OPTIONS = [
  'General Question',
  'Service Enquiry',
  'Project / Quote Request',
  'Vendor / Supplier Enquiry',
  'Marketing Partnership',
  'Investor Enquiry',
  'Careers',
  'Other',
];

const TOPIC_TO_TYPE = {
  'General Question': 'general',
  'Service Enquiry': 'service_inquiry',
  'Project / Quote Request': 'rfq',
  'Vendor / Supplier Enquiry': 'vendor-rfq',
  'Marketing Partnership': 'contact',
  'Investor Enquiry': 'contact',
  'Careers': 'contact',
  'Other': 'general',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function buildInitialMessage(serviceParam, moduleParam, projectParam, scopeParam, itemsParam, totalParam) {
  if (projectParam) {
    return scopeParam
      ? `I would like to enquire about a project with a similar scope to "${projectParam}".\n\nReference details: ${scopeParam}`
      : `I would like to enquire about a project similar to "${projectParam}".`;
  }
  if (serviceParam === 'dsr-estimate' && itemsParam) {
    const totalText = totalParam ? ` (approx. ₹${Number(totalParam).toLocaleString('en-IN')})` : '';
    return `I would like a quote based on my estimate${totalText}. Selected items: ${itemsParam}.`;
  }
  if (moduleParam && serviceParam) {
    return `I would like more details about ${moduleParam}.`;
  }
  if (serviceParam) {
    return `I would like to enquire about ${serviceParam.replace(/-/g, ' ')}.`;
  }
  return '';
}

function resolveInitialTopic(topicParam, serviceParam, projectParam) {
  if (topicParam && TOPIC_OPTIONS.includes(topicParam)) return topicParam;
  if (projectParam || serviceParam === 'dsr-estimate') return 'Project / Quote Request';
  if (serviceParam) return 'Service Enquiry';
  return '';
}

const Enquiry = () => {
  const { company } = useCompanyInfo();
  const [searchParams] = useSearchParams();
  const topicParam = (searchParams.get('topic') || '').trim();
  const serviceParam = (searchParams.get('service') || '').trim();
  const moduleParam = (searchParams.get('module') || '').trim();
  const projectParam = (searchParams.get('project') || '').trim();
  const scopeParam = (searchParams.get('scope') || '').trim();
  const itemsParam = (searchParams.get('items') || '').trim();
  const totalParam = (searchParams.get('total') || '').trim();

  const [form, setForm] = useState({
    name: '',
    organization: '',
    email: '',
    phone: '',
    topic: resolveInitialTopic(topicParam, serviceParam, projectParam),
    location: '',
    message: buildInitialMessage(serviceParam, moduleParam, projectParam, scopeParam, itemsParam, totalParam),
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitStatus, setSubmitStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
  const [serverError, setServerError] = useState('');

  const validate = () => {
    const errors = {};
    if (!form.name.trim()) {
      errors.name = 'Please enter your full name.';
    }
    if (!form.email.trim()) {
      errors.email = 'Please enter your email address.';
    } else if (!EMAIL_RE.test(form.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    const phoneDigits = form.phone.replace(/\D/g, '');
    if (!form.phone.trim()) {
      errors.phone = 'Please enter your phone number.';
    } else if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      errors.phone = 'Please enter a valid phone number (at least 10 digits).';
    }
    if (!form.topic) {
      errors.topic = 'Please select what your enquiry is about.';
    }
    if (!form.message.trim()) {
      errors.message = 'Please enter your message.';
    }
    return errors;
  };

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitStatus('loading');
    try {
      await submitEnquiry({
        type: TOPIC_TO_TYPE[form.topic] || 'contact',
        name: form.name.trim(),
        organization: form.organization.trim() || undefined,
        email: form.email.trim(),
        phone: form.phone.trim(),
        serviceCategory: form.topic,
        service: projectParam || serviceParam || undefined,
        module: moduleParam || (projectParam ? `Similar Scope: ${projectParam}` : undefined),
        vendorRegion: form.location.trim() || undefined,
        projectScope: form.message.trim(),
      });
      setSubmitStatus('success');
      setFieldErrors({});
    } catch (err) {
      setSubmitStatus('error');
      setServerError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          'Something went wrong while submitting your enquiry. Please try again.'
      );
    }
  };

  const handleReset = () => {
    setForm({
      name: '',
      organization: '',
      email: '',
      phone: '',
      topic: '',
      location: '',
      message: '',
    });
    setFieldErrors({});
    setServerError('');
    setSubmitStatus('idle');
  };

  const inputBaseClass =
    'w-full px-4 py-3 text-sm bg-white border rounded-lg text-[#111822] placeholder:text-[#8A8D91] focus:outline-none transition-colors';

  return (
    <div className="w-full bg-[#FAF9F6] text-[#171717] py-10 sm:py-14 px-4 sm:px-6">
      <Helmet>
        <title>Send Us an Enquiry | Neevevara Private Limited</title>
        <meta
          name="description"
          content="Have a question or need help with a project? Share a few details below and our team will get back to you."
        />
      </Helmet>

      <div className="max-w-xl mx-auto">
        {/* Page Heading */}
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#111822] tracking-tight">
            Send Us an Enquiry
          </h1>
          <p className="text-sm sm:text-base text-[#4B5563] mt-3 max-w-lg mx-auto leading-relaxed">
            Have a question or need help with a project? Share a few details below. Our team will get back to you.
          </p>
        </div>

        {/* Single-Column Minimal Form Card */}
        <div className="bg-white border border-[#D8D8D2] rounded-2xl p-5 sm:p-8 shadow-sm">
          {submitStatus === 'success' ? (
            <div className="py-8 px-4 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                <FiCheckCircle className="text-[#075638]" size={30} />
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#111822]">
                Enquiry Received
              </h2>
              <p className="text-sm sm:text-base text-[#374151] max-w-md mx-auto leading-relaxed">
                Thank you! Your enquiry has been submitted successfully. Our team will contact you.
              </p>
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full sm:w-auto px-6 py-3 bg-[#07558F] hover:bg-[#054373] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Send Another Enquiry
                </button>
                <Link
                  to="/"
                  className="w-full sm:w-auto px-6 py-3 bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#D8D8D2] text-[#111822] text-sm font-semibold rounded-lg transition-colors text-center"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
              {(projectParam || moduleParam) && (
                <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg text-xs text-[#1E40AF]">
                  <span className="font-semibold">
                    {projectParam ? `Similar Scope Reference: ${projectParam}` : `Selected Service: ${moduleParam}`}
                  </span>
                </div>
              )}

              {submitStatus === 'error' && serverError && (
                <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs sm:text-sm text-red-700">
                  <FiAlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{serverError}</span>
                </div>
              )}

              {/* Field 1: Full Name */}
              <div>
                <label htmlFor="enq-name" className="block text-sm font-semibold text-[#111822] mb-1.5">
                  Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="enq-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  disabled={submitStatus === 'loading'}
                  placeholder="Enter your name"
                  className={`${inputBaseClass} ${
                    fieldErrors.name ? 'border-red-500 focus:border-red-500' : 'border-[#D8D8D2] focus:border-[#07558F]'
                  }`}
                />
                {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
              </div>

              {/* Field 2: Company Name */}
              <div>
                <label htmlFor="enq-company" className="block text-sm font-semibold text-[#111822] mb-1.5">
                  Company Name <span className="text-xs font-normal text-[#6B6B67]">(Optional)</span>
                </label>
                <input
                  id="enq-company"
                  type="text"
                  value={form.organization}
                  onChange={(e) => handleFieldChange('organization', e.target.value)}
                  disabled={submitStatus === 'loading'}
                  placeholder="Enter your company name"
                  className={`${inputBaseClass} border-[#D8D8D2] focus:border-[#07558F]`}
                />
              </div>

              {/* Field 3: Email Address */}
              <div>
                <label htmlFor="enq-email" className="block text-sm font-semibold text-[#111822] mb-1.5">
                  Email Address <span className="text-red-600">*</span>
                </label>
                <input
                  id="enq-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  disabled={submitStatus === 'loading'}
                  placeholder="Enter your email address"
                  className={`${inputBaseClass} ${
                    fieldErrors.email ? 'border-red-500 focus:border-red-500' : 'border-[#D8D8D2] focus:border-[#07558F]'
                  }`}
                />
                {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>}
              </div>

              {/* Field 4: Phone Number */}
              <div>
                <label htmlFor="enq-phone" className="block text-sm font-semibold text-[#111822] mb-1.5">
                  Phone Number <span className="text-red-600">*</span>
                </label>
                <input
                  id="enq-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  disabled={submitStatus === 'loading'}
                  placeholder="Enter your phone number"
                  className={`${inputBaseClass} ${
                    fieldErrors.phone ? 'border-red-500 focus:border-red-500' : 'border-[#D8D8D2] focus:border-[#07558F]'
                  }`}
                />
                {fieldErrors.phone && <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>}
              </div>

              {/* Field 5: What is your enquiry about? */}
              <div>
                <label htmlFor="enq-topic" className="block text-sm font-semibold text-[#111822] mb-1.5">
                  What is your enquiry about? <span className="text-red-600">*</span>
                </label>
                <select
                  id="enq-topic"
                  required
                  value={form.topic}
                  onChange={(e) => handleFieldChange('topic', e.target.value)}
                  disabled={submitStatus === 'loading'}
                  className={`${inputBaseClass} ${
                    fieldErrors.topic ? 'border-red-500 focus:border-red-500' : 'border-[#D8D8D2] focus:border-[#07558F]'
                  }`}
                >
                  <option value="">Select a topic</option>
                  {TOPIC_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {fieldErrors.topic && <p className="mt-1 text-xs text-red-600">{fieldErrors.topic}</p>}
              </div>

              {/* Field 6: Project Location */}
              <div>
                <label htmlFor="enq-location" className="block text-sm font-semibold text-[#111822] mb-1.5">
                  Project Location <span className="text-xs font-normal text-[#6B6B67]">(Optional)</span>
                </label>
                <input
                  id="enq-location"
                  type="text"
                  value={form.location}
                  onChange={(e) => handleFieldChange('location', e.target.value)}
                  disabled={submitStatus === 'loading'}
                  placeholder="Enter city or project location"
                  className={`${inputBaseClass} border-[#D8D8D2] focus:border-[#07558F]`}
                />
              </div>

              {/* Field 7: Your Message */}
              <div>
                <label htmlFor="enq-message" className="block text-sm font-semibold text-[#111822] mb-1.5">
                  Your Message <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="enq-message"
                  rows={5}
                  required
                  value={form.message}
                  onChange={(e) => handleFieldChange('message', e.target.value)}
                  disabled={submitStatus === 'loading'}
                  placeholder="Tell us briefly what you need help with..."
                  className={`${inputBaseClass} resize-y ${
                    fieldErrors.message ? 'border-red-500 focus:border-red-500' : 'border-[#D8D8D2] focus:border-[#07558F]'
                  }`}
                />
                {fieldErrors.message && <p className="mt-1 text-xs text-red-600">{fieldErrors.message}</p>}
              </div>

              {/* Submit Button */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitStatus === 'loading'}
                  className="w-full py-3.5 px-6 bg-[#07558F] hover:bg-[#054373] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm sm:text-base font-semibold rounded-lg transition-colors shadow-sm cursor-pointer"
                >
                  {submitStatus === 'loading' ? 'Submitting...' : 'Submit Enquiry'}
                </button>
              </div>

              {/* Privacy Note */}
              <p className="text-xs text-[#6B6B67] text-center leading-relaxed pt-1">
                By submitting this form, you agree to our{' '}
                <Link to="/privacy" className="text-[#07558F] underline hover:text-[#054373]">
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link to="/terms" className="text-[#07558F] underline hover:text-[#054373]">
                  Terms of Service
                </Link>
                .
              </p>
            </form>
          )}
        </div>

        {/* Call Timings Note */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#4B5563]">
          <span className="inline-flex items-center gap-1.5">
            <FiClock className="text-[#07558F] shrink-0" />
            <span>Call Timings: {company.supportHours}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FiPhone className="text-[#07558F] shrink-0" />
            <a href={`tel:${(company.phone || '+918596911655').replace(/\s+/g, '')}`} className="font-semibold text-[#111822] hover:text-[#07558F]">
              {company.phone || '+91 8596911655'}
            </a>
          </span>
        </div>
      </div>
    </div>
  );
};

export default Enquiry;
