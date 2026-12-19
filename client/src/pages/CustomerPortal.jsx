import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FiAlertCircle, FiCheck, FiLoader } from 'react-icons/fi';
import { loginCustomer, registerCustomer } from '../services/customer.api';
import { sanitizePhoneInput, sanitizePinInput, toTitleCase } from '../utils/textFormat';

const CustomerPortal = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState(initialMode);

  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [loginLoading, setLoginLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [regData, setRegData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    companyName: '',
    city: '',
    pinCode: '',
  });
  const [regLoading, setRegLoading] = useState(false);

  const switchMode = (next) => {
    setMode(next);
    setErrorMsg('');
    setSearchParams(next === 'register' ? { mode: 'register' } : {});
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!loginData.email.trim() || !loginData.password) {
      setErrorMsg('Please enter your email address and password.');
      return;
    }
    setLoginLoading(true);
    try {
      const res = await loginCustomer({
        email: loginData.email.trim().toLowerCase(),
        password: loginData.password,
      });
      if (res?.success) {
        navigate('/customer/dashboard');
      } else {
        setErrorMsg(res?.message || 'Unable to sign in.');
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Invalid email or password.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!regData.fullName.trim() || !regData.email.trim() || !regData.phone.trim()) {
      setErrorMsg('Please enter your full name, email address, and phone number.');
      return;
    }
    if (regData.password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (regData.password !== regData.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setRegLoading(true);
    try {
      const res = await registerCustomer({
        fullName: toTitleCase(regData.fullName),
        email: regData.email.trim().toLowerCase(),
        phone: regData.phone.trim(),
        password: regData.password,
        companyName: toTitleCase(regData.companyName),
        city: toTitleCase(regData.city),
        pinCode: regData.pinCode.trim(),
      });
      if (res?.success) {
        navigate('/customer/dashboard');
      } else {
        setErrorMsg(res?.message || 'Unable to create your account.');
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Could not register right now. Please try again.');
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="bg-[#FAF9F6] text-[#111822] min-h-screen">
      <Helmet>
        <title>Customer Project Portal | Neevevara Private Limited</title>
        <meta
          name="description"
          content="Request a construction or engineering project with Neevevara, track step-by-step progress, download documents, and manage payments."
        />
      </Helmet>

      <section className="bg-[#0A2540] text-white py-10 sm:py-14 border-b border-[#163659]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2">
              Neevevara Customer Portal
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight">
              Start &amp; Track Your Project
            </h1>
            <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl">
              Request villa construction, renovation, or civil engineering work and track progress, messages, drawings, and payments in one simple place.
            </p>
          </div>

          <div className="inline-flex bg-[#06182B] p-1 rounded border border-[#1E3F66] self-start">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xs transition-colors ${
                mode === 'login' ? 'bg-white text-[#0A2540]' : 'text-slate-200 hover:text-white'
              }`}
            >
              Customer Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xs transition-colors ${
                mode === 'register' ? 'bg-white text-[#0A2540]' : 'text-slate-200 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>
      </section>

      <section className="py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-lg mx-auto bg-white border border-[#D8D8D2] rounded-sm p-6 sm:p-8 shadow-xs">
          {errorMsg && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xs flex items-start gap-2.5 text-sm text-red-700">
              <FiAlertCircle className="shrink-0 mt-0.5" size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A2540]">Sign In to Your Projects</h2>
                <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                  Check project updates, confirm quotations, or upload payment receipts.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={loginData.email}
                  onChange={(e) => setLoginData((p) => ({ ...p, email: e.target.value }))}
                  placeholder="Enter your email address"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={loginData.password}
                  onChange={(e) => setLoginData((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]"
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3 bg-[#0A2540] hover:bg-[#073660] disabled:opacity-60 text-white text-sm font-semibold rounded-xs flex items-center justify-center gap-2"
              >
                {loginLoading && <FiLoader className="animate-spin" size={16} />}
                <span>{loginLoading ? 'Signing In...' : 'Sign In'}</span>
              </button>

              <p className="text-center text-xs sm:text-sm text-[#64748B] pt-3 border-t border-[#E2E8F0]">
                New customer?{' '}
                <button type="button" onClick={() => switchMode('register')} className="font-semibold text-[#07558F] hover:underline">
                  Create a free account
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A2540]">Create Customer Account</h2>
                <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                  Register in 1 minute to request a service and track your project like My Orders.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={regData.fullName}
                  onChange={(e) => setRegData((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={regData.email}
                    onChange={(e) => setRegData((p) => ({ ...p, email: e.target.value }))}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={regData.phone}
                    onChange={(e) => setRegData((p) => ({ ...p, phone: sanitizePhoneInput(e.target.value) }))}
                    placeholder="10-digit mobile number"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">City</label>
                  <input
                    type="text"
                    value={regData.city}
                    onChange={(e) => setRegData((p) => ({ ...p, city: e.target.value }))}
                    placeholder="e.g. Bhubaneswar"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">PIN Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={regData.pinCode}
                    onChange={(e) => setRegData((p) => ({ ...p, pinCode: sanitizePinInput(e.target.value) }))}
                    placeholder="6-digit PIN"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">Create Password *</label>
                  <input
                    type="password"
                    required
                    value={regData.password}
                    onChange={(e) => setRegData((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Min. 6 characters"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    value={regData.confirmPassword}
                    onChange={(e) => setRegData((p) => ({ ...p, confirmPassword: e.target.value }))}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={regLoading}
                className="w-full py-3 bg-[#0A2540] hover:bg-[#073660] disabled:opacity-60 text-white text-sm font-semibold rounded-xs flex items-center justify-center gap-2"
              >
                {regLoading ? <FiLoader className="animate-spin" size={16} /> : <FiCheck size={16} />}
                <span>{regLoading ? 'Creating Account...' : 'Create Customer Account'}</span>
              </button>

              <p className="text-center text-xs sm:text-sm text-[#64748B] pt-3 border-t border-[#E2E8F0]">
                Already registered?{' '}
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-[#07558F] hover:underline">
                  Sign in here
                </button>
              </p>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-[#E2E8F0] text-center text-xs text-[#64748B]">
            Are you a contractor or material supplier?{' '}
            <Link to="/vendors" className="font-semibold text-[#07558F] hover:underline">
              Go to Vendor Portal
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default CustomerPortal;
