import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FiCheckCircle, FiAlertCircle, FiArrowRight } from 'react-icons/fi';
import { submitEnquiry } from '../services/enquiry.api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const InvestorEnquiry = () => {
  const [form, setForm] = useState({
    name: '',
    organization: '',
    email: '',
    phone: '',
    pinCode: '',
    budgetRange: '',
    message: '',
  });
  const [status, setStatus] = useState('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.name.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!EMAIL_RE.test(form.email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (form.phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit phone number.');
      return;
    }
    if (!form.message.trim()) {
      setErrorMsg('Please share brief details about your investment enquiry.');
      return;
    }

    setStatus('loading');
    try {
      await submitEnquiry({
        type: 'contact',
        serviceCategory: 'Investor Enquiry',
        name: form.name.trim(),
        organization: form.organization.trim() || undefined,
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        pinCode: form.pinCode.trim() || undefined,
        budgetRange: form.budgetRange.trim() || undefined,
        projectScope: form.message.trim(),
        source: 'investor_enquiry_page',
      });
      setStatus('success');
      setForm({
        name: '',
        organization: '',
        email: '',
        phone: '',
        pinCode: '',
        budgetRange: '',
        message: '',
      });
    } catch (err) {
      setStatus('error');
      setErrorMsg(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          'Unable to submit your enquiry right now. Please try again.'
      );
    }
  };

  return (
    <div className="bg-[#FAF9F6] min-h-screen py-12 px-4 sm:px-6 lg:px-8 text-[#111822]">
      <Helmet>
        <title>Investor Enquiry | Neevevara Private Limited</title>
        <meta
          name="description"
          content="Submit an investor or strategic partnership enquiry to Neevevara Private Limited."
        />
      </Helmet>

      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0A2540]">
            Investor Enquiry
          </h1>
          <p className="text-sm sm:text-base text-[#4B5563] mt-2">
            Interested in project investments or institutional partnerships with Neevevara? Share your details below and our management team will get back to you.
          </p>
        </div>

        <div className="bg-white border border-[#D8D8D2] rounded-2xl p-6 sm:p-8 shadow-xs">
          {status === 'success' ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl">
                <FiCheckCircle />
              </div>
              <h2 className="font-display text-xl font-bold text-[#0A2540]">
                Enquiry Submitted
              </h2>
              <p className="text-sm text-[#4B5563] max-w-md mx-auto">
                Thank you! Your investor enquiry has been received by our team. We will contact you shortly.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setStatus('idle')}
                  className="px-5 py-2.5 bg-[#07558F] text-white text-xs font-bold rounded-xl"
                >
                  Send Another Enquiry
                </button>
                <Link
                  to="/"
                  className="px-5 py-2.5 bg-white border border-[#DDDAD1] text-[#111822] text-xs font-bold rounded-xl inline-flex items-center gap-1"
                >
                  <span>Back to Home</span>
                  <FiArrowRight size={13} />
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4 text-sm">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                  <FiAlertCircle className="shrink-0 mt-0.5" size={16} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111822] mb-1">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Enter your name"
                    className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111822] mb-1">
                    Firm / Organization (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.organization}
                    onChange={(e) => setForm((p) => ({ ...p, organization: e.target.value }))}
                    placeholder="Company or fund name"
                    className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111822] mb-1">
                    Email Address <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Enter your email address"
                    className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111822] mb-1">
                    Phone Number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="Enter your phone number"
                    className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111822] mb-1">
                    City / Location (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.pinCode}
                    onChange={(e) => setForm((p) => ({ ...p, pinCode: e.target.value }))}
                    placeholder="City or PIN"
                    className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111822] mb-1">
                    Indicative Allocation (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.budgetRange}
                    onChange={(e) => setForm((p) => ({ ...p, budgetRange: e.target.value }))}
                    placeholder="e.g. Project Equity / Debt / JV"
                    className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111822] mb-1">
                  Your Message <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  value={form.message}
                  onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Share brief details about your investment interest..."
                  className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-xl bg-[#FAF9F6] focus:outline-none focus:border-[#07558F]"
                />
              </div>

              <button
                type="submit"
                disabled={status === 'loading'}
                className="w-full py-3 bg-[#07558F] hover:bg-[#054370] disabled:opacity-50 text-white font-semibold rounded-xl transition-colors"
              >
                {status === 'loading' ? 'Submitting...' : 'Submit Investor Enquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default InvestorEnquiry;
