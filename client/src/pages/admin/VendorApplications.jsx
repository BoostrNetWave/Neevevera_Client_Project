import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAdminAllApplications } from '../../services/vendor.api';
import { formatDateShort, formatInr, getPortalStatusMeta } from '../../utils/textFormat';

const AdminVendorApplications = () => {
  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAdminAllApplications({ status: statusFilter || undefined })
      .then((res) => {
        if (active) setApplications(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setApplications([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A2540]">Vendor Applications</h1>
          <p className="text-sm text-[#64748B]">Compare quotations submitted across all tenders and jump into tender selection.</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs self-start"
        >
          <option value="">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under-review">Under Review</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="selected">Selected</option>
          <option value="not-selected">Not Selected</option>
        </select>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading applications...</div>
        ) : applications.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">No tender quotations submitted yet.</div>
        ) : (
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase text-[#475569]">
                <th className="p-3.5">Vendor</th>
                <th className="p-3.5">Tender</th>
                <th className="p-3.5">Quoted Amount</th>
                <th className="p-3.5">Est. Time</th>
                <th className="p-3.5">Submitted</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Compare / Select</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {applications.map((a) => (
                <tr key={a._id} className="hover:bg-[#FAF9F6]">
                  <td className="p-3.5">
                    <div className="font-semibold text-[#0A2540] flex flex-wrap items-center gap-1.5">
                      <span>{a.vendorId?.contactPerson || 'Vendor'}</span>
                      {a.vendorId?.isInternalVendor && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] rounded-xs">
                          ★ Neevevara Official
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#64748B]">{a.vendorId?.companyName || (a.vendorId?.vendorTypes || [a.vendorId?.vendorType]).join(', ')}</div>
                  </td>
                  <td className="p-3.5">
                    <div className="text-xs font-bold text-[#07558F]">{a.tenderId?.tenderRef}</div>
                    <div className="text-sm text-[#334155]">{a.tenderId?.title}</div>
                  </td>
                  <td className="p-3.5 font-bold text-[#0A2540]">{formatInr(a.quotationAmount)}</td>
                  <td className="p-3.5 text-xs">{a.completionTime}</td>
                  <td className="p-3.5 text-xs">{formatDateShort(a.createdAt)}</td>
                  <td className="p-3.5">
                    <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${getPortalStatusMeta(a.status).classes}`}>
                      {getPortalStatusMeta(a.status).label}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    {a.tenderId?._id && (
                      <Link to={`/admin/tenders/${a.tenderId._id}`} className="px-3.5 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-block">
                        Open Tender
                      </Link>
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

export default AdminVendorApplications;
