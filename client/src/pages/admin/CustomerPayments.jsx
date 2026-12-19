import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheck, FiDownload } from 'react-icons/fi';
import { fetchAdminCustomerPayments, verifyAdminCustomerPayment } from '../../services/customer.api';
import { formatDateShort, formatInr, getPortalStatusMeta } from '../../utils/textFormat';

const AdminCustomerPayments = () => {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ totalVerified: 0, totalTransactions: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const loadPayments = useCallback(async () => {
    try {
      const res = await fetchAdminCustomerPayments({ status: statusFilter || undefined });
      setPayments(Array.isArray(res?.data) ? res.data : []);
      setSummary(res?.summary || { totalVerified: 0, totalTransactions: 0 });
    } catch {
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    fetchAdminCustomerPayments({ status: statusFilter || undefined })
      .then((res) => {
        if (!active) return;
        setPayments(Array.isArray(res?.data) ? res.data : []);
        setSummary(res?.summary || { totalVerified: 0, totalTransactions: 0 });
      })
      .catch(() => {
        if (active) setPayments([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const handleDecision = async (paymentId, status) => {
    const adminNote = status === 'rejected' ? window.prompt('Optional note for customer:') || '' : '';
    await verifyAdminCustomerPayment(paymentId, { status, adminNote });
    setMsg(`Payment marked as ${status}.`);
    await loadPayments();
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A2540]">Customer Payments (Customers → Neevevara)</h1>
          <p className="text-sm text-[#64748B]">
            Verify customer payment receipts, UTRs, and milestone payments. Total Verified: <strong>{formatInr(summary.totalVerified)}</strong>
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs self-start"
        >
          <option value="">All Statuses</option>
          <option value="pending-verification">Pending Verification</option>
          <option value="requested">Requested</option>
          <option value="verified">Verified &amp; Paid</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {msg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xs text-sm flex items-center gap-2">
          <FiCheck size={15} /> {msg}
        </div>
      )}

      <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading customer payments...</div>
        ) : payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">No customer payments found.</div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm min-w-[780px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase text-[#475569]">
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Project</th>
                <th className="p-3.5">Method &amp; UTR</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Receipt &amp; Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {payments.map((pay) => (
                <tr key={pay._id} className="hover:bg-[#FAF9F6]">
                  <td className="p-3.5 whitespace-nowrap">{formatDateShort(pay.paymentDate || pay.createdAt)}</td>
                  <td className="p-3.5">
                    <div className="font-semibold text-[#0A2540]">{pay.customerId?.fullName}</div>
                    <div className="text-xs text-[#64748B]">{pay.customerId?.phone}</div>
                  </td>
                  <td className="p-3.5">
                    {pay.projectId?._id ? (
                      <Link to={`/admin/customer-projects/${pay.projectId._id}`} className="text-[#07558F] font-semibold hover:underline">
                        {pay.projectId.orderCode} — {pay.projectId.title}
                      </Link>
                    ) : pay.description}
                  </td>
                  <td className="p-3.5">
                    <div>{pay.paymentMethod}</div>
                    {pay.transactionRef && <div className="text-xs text-[#64748B]">UTR: {pay.transactionRef}</div>}
                  </td>
                  <td className="p-3.5 font-bold text-[#0A2540]">{formatInr(pay.amount)}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(pay.status).classes}`}>
                      {getPortalStatusMeta(pay.status).label}
                    </span>
                  </td>
                  <td className="p-3.5 space-x-2">
                    {pay.receiptUrl && (
                      <a href={pay.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-[#07558F] font-semibold hover:underline inline-flex items-center gap-1">
                        <FiDownload size={13} /> Slip
                      </a>
                    )}
                    {pay.status === 'pending-verification' && (
                      <>
                        <button type="button" onClick={() => handleDecision(pay._id, 'verified')} className="px-2.5 py-1 bg-emerald-700 text-white text-xs font-semibold rounded-xs">
                          Verify
                        </button>
                        <button type="button" onClick={() => handleDecision(pay._id, 'rejected')} className="px-2.5 py-1 bg-red-50 border border-red-300 text-red-700 text-xs font-semibold rounded-xs">
                          Reject
                        </button>
                      </>
                    )}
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

export default AdminCustomerPayments;
