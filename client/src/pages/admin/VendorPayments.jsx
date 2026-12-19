import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiAlertCircle, FiCheck, FiDownload, FiLoader, FiPlus, FiUpload, FiX } from 'react-icons/fi';
import {
  fetchAdminVendorPayments,
  fetchAdminVendorProjects,
  recordAdminVendorPayment,
  uploadAdminDocument,
} from '../../services/vendor.api';
import { formatDateShort, formatInr, getPortalStatusMeta } from '../../utils/textFormat';

const AdminVendorPayments = () => {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ totalPaid: 0, totalTransactions: 0 });
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const [form, setForm] = useState({
    projectId: '',
    amount: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    description: '',
    paymentMethod: 'NEFT',
    transactionRef: '',
    receiptUrl: '',
    receiptPublicId: '',
    receiptMimeType: '',
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [payRes, projRes] = await Promise.all([
        fetchAdminVendorPayments(),
        fetchAdminVendorProjects(),
      ]);
      setPayments(Array.isArray(payRes?.data) ? payRes.data : []);
      setSummary(payRes?.summary || { totalPaid: 0, totalTransactions: 0 });
      setProjects(Array.isArray(projRes?.data) ? projRes.data : []);
    } catch {
      setBanner({ type: 'error', text: 'Unable to load vendor payments.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminVendorPayments(), fetchAdminVendorProjects()])
      .then(([payRes, projRes]) => {
        if (!active) return;
        setPayments(Array.isArray(payRes?.data) ? payRes.data : []);
        setSummary(payRes?.summary || { totalPaid: 0, totalTransactions: 0 });
        setProjects(Array.isArray(projRes?.data) ? projRes.data : []);
      })
      .catch(() => {
        if (active) setBanner({ type: 'error', text: 'Unable to load vendor payments.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Payment slip exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    setUploading(true);
    try {
      const res = await uploadAdminDocument(file, 'paymentReceipt');
      if (res?.url) {
        setForm((p) => ({
          ...p,
          receiptUrl: res.url,
          receiptPublicId: res.publicId || '',
          receiptMimeType: res.mimeType || file.type,
        }));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'Slip upload failed.' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.projectId) {
      setBanner({ type: 'error', text: 'Please choose a vendor project.' });
      return;
    }
    setSaving(true);
    try {
      const res = await recordAdminVendorPayment(form.projectId, {
        amount: Number(form.amount),
        paymentDate: form.paymentDate,
        description: form.description.trim(),
        paymentMethod: form.paymentMethod,
        transactionRef: form.transactionRef.trim(),
        receiptUrl: form.receiptUrl,
        receiptPublicId: form.receiptPublicId,
        receiptMimeType: form.receiptMimeType,
        status: 'paid',
      });
      if (res?.success) {
        setShowForm(false);
        setForm({
          projectId: '',
          amount: '',
          paymentDate: new Date().toISOString().slice(0, 10),
          description: '',
          paymentMethod: 'NEFT',
          transactionRef: '',
          receiptUrl: '',
          receiptPublicId: '',
          receiptMimeType: '',
        });
        setBanner({ type: 'success', text: 'Vendor payment recorded.' });
        await loadAll();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Could not record payment.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A2540]">Vendor Payments (Neevevara → Vendors)</h1>
          <p className="text-sm text-[#64748B]">
            Permanent ledger of all outgoing payments made to approved project vendors. Total Paid: <strong>{formatInr(summary.totalPaid)}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((p) => !p)}
          className="px-4 py-2.5 bg-[#0A2540] text-white text-sm font-semibold rounded-xs inline-flex items-center gap-2 self-start"
        >
          {showForm ? <FiX size={16} /> : <FiPlus size={16} />}
          <span>{showForm ? 'Close' : 'Record Vendor Payment'}</span>
        </button>
      </div>

      {banner.text && (
        <div className={`p-3.5 rounded-xs border flex items-center justify-between gap-3 text-sm ${banner.type === 'error' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          <div className="flex items-center gap-2">
            {banner.type === 'error' ? <FiAlertCircle size={16} /> : <FiCheck size={16} />}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner({ type: '', text: '' })}><FiX size={16} /></button>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#0A2540] rounded-sm p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0A2540]">New Vendor Payment</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#334155] mb-1">Select Vendor Project *</label>
              <select
                required
                value={form.projectId}
                onChange={(e) => setForm((p) => ({ ...p, projectId: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
              >
                <option value="">Choose project...</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.projectCode} — {p.title} ({p.vendorId?.contactPerson})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Amount (₹) *</label>
              <input type="number" min="1" required value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Payment Date *</label>
              <input type="date" required value={form.paymentDate} onChange={(e) => setForm((p) => ({ ...p, paymentDate: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Method</label>
              <select value={form.paymentMethod} onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))} className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs">
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
                <option value="IMPS">IMPS</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">UTR / Transaction ID</label>
              <input type="text" value={form.transactionRef} onChange={(e) => setForm((p) => ({ ...p, transactionRef: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Description *</label>
            <input type="text" required value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder="e.g. 1st Instalment Payment" className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3">
            <label className="px-4 py-2 bg-[#F8FAFC] border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer inline-flex items-center gap-2">
              {uploading ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
              <span>{form.receiptUrl ? 'Receipt Uploaded' : 'Upload Payment Slip'}</span>
              <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={uploading} onChange={handleUpload} className="hidden" />
            </label>
            <button type="submit" disabled={saving} className="px-6 py-2 bg-[#0A2540] text-white text-sm font-semibold rounded-xs">
              {saving ? 'Saving...' : 'Save Payment'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading payments...</div>
        ) : payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">No vendor payments recorded yet.</div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm min-w-[780px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase text-[#475569]">
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Vendor</th>
                <th className="p-3.5">Project</th>
                <th className="p-3.5">Description &amp; UTR</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {payments.map((pay) => (
                <tr key={pay._id} className="hover:bg-[#FAF9F6]">
                  <td className="p-3.5 whitespace-nowrap">{formatDateShort(pay.paymentDate)}</td>
                  <td className="p-3.5">
                    <div className="font-semibold text-[#0A2540]">{pay.vendorId?.contactPerson}</div>
                    <div className="text-xs text-[#64748B]">{pay.vendorId?.companyName || pay.vendorId?.phone}</div>
                  </td>
                  <td className="p-3.5">
                    {pay.projectId?._id ? (
                      <Link to={`/admin/vendor-projects/${pay.projectId._id}`} className="text-[#07558F] font-semibold hover:underline">
                        {pay.projectId.projectCode} — {pay.projectId.title}
                      </Link>
                    ) : '—'}
                  </td>
                  <td className="p-3.5">
                    <div>{pay.description}</div>
                    <div className="text-xs text-[#64748B]">{pay.paymentMethod} {pay.transactionRef ? `• UTR: ${pay.transactionRef}` : ''}</div>
                  </td>
                  <td className="p-3.5 font-bold text-[#0A2540]">{formatInr(pay.amount)}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(pay.status).classes}`}>
                      {getPortalStatusMeta(pay.status).label}
                    </span>
                  </td>
                  <td className="p-3.5">
                    {pay.receiptUrl ? (
                      <a href={pay.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-[#07558F] font-semibold hover:underline inline-flex items-center gap-1">
                        <FiDownload size={13} /> Slip
                      </a>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminVendorPayments;
