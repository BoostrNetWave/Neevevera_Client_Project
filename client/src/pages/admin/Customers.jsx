import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import {
  fetchAdminCustomerDetail,
  fetchAdminCustomers,
  updateAdminCustomerStatus,
} from '../../services/customer.api';
import { formatDateShort, formatInr, getPortalStatusMeta } from '../../utils/textFormat';

const AdminCustomers = () => {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);

  const loadCustomers = useCallback(async () => {
    try {
      const res = await fetchAdminCustomers({ search: search.trim() || undefined });
      setCustomers(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    let active = true;
    fetchAdminCustomers({ search: search.trim() || undefined })
      .then((res) => {
        if (active) setCustomers(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setCustomers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search]);

  const openDetail = async (id) => {
    try {
      const res = await fetchAdminCustomerDetail(id);
      setDetail(res?.data || null);
    } catch {
      // ignore
    }
  };

  const toggleStatus = async (c) => {
    const nextStatus = c.status === 'suspended' ? 'active' : 'suspended';
    await updateAdminCustomerStatus(c._id, nextStatus);
    await loadCustomers();
    if (detail?.customer?._id === c._id) {
      await openDetail(c._id);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0A2540]">Customer Management</h1>
        <p className="text-sm text-[#64748B]">View registered customers, their project requests, and verified payment totals.</p>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-sm p-4">
        <div className="relative max-w-md">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, email, phone, or city..."
            className="w-full pl-8 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
          />
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">No registered customers yet.</div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm min-w-[740px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase text-[#475569]">
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Phone &amp; Location</th>
                <th className="p-3.5">Projects</th>
                <th className="p-3.5">Verified Paid</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {customers.map((c) => (
                <tr key={c._id} className="hover:bg-[#FAF9F6]">
                  <td className="p-3.5">
                    <div className="font-semibold text-[#0A2540]">{c.fullName}</div>
                    <div className="text-xs text-[#64748B]">{c.email}</div>
                  </td>
                  <td className="p-3.5">
                    <div>{c.phone}</div>
                    <div className="text-xs text-[#64748B]">{[c.city, c.pinCode].filter(Boolean).join(' - ') || '—'}</div>
                  </td>
                  <td className="p-3.5 font-semibold text-[#0A2540]">{c.projectCount || 0}</td>
                  <td className="p-3.5 font-semibold text-emerald-700">{formatInr(c.totalPaid)}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${c.status === 'active' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                      {c.status === 'active' ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="p-3.5 text-right space-x-2">
                    <button type="button" onClick={() => openDetail(c._id)} className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                      View Details
                    </button>
                    <button type="button" onClick={() => toggleStatus(c)} className="px-3 py-1.5 border border-[#CBD5E1] text-xs font-semibold rounded-xs">
                      {c.status === 'suspended' ? 'Activate' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {detail?.customer && (
        <div className="bg-white border border-[#0A2540] rounded-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0A2540]">{detail.customer.fullName}</h2>
              <p className="text-xs text-[#64748B]">{detail.customer.email} • {detail.customer.phone} • Joined {formatDateShort(detail.customer.createdAt)}</p>
            </div>
            <button type="button" onClick={() => setDetail(null)} className="text-xs font-semibold text-[#64748B] hover:text-[#0A2540]">Close</button>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-[#0A2540]">Customer Projects ({detail.projects?.length || 0})</h3>
            {(detail.projects || []).length === 0 ? (
              <p className="text-xs text-[#64748B]">No project requests yet.</p>
            ) : (
              detail.projects.map((p) => (
                <div key={p._id} className="p-3 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-bold text-[#07558F] mr-2">{p.orderCode}</span>
                    <span className="font-semibold text-[#0A2540]">{p.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(p.status).classes}`}>
                      {getPortalStatusMeta(p.status).label}
                    </span>
                    <Link to={`/admin/customer-projects/${p._id}`} className="px-3 py-1 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                      Manage
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCustomers;
