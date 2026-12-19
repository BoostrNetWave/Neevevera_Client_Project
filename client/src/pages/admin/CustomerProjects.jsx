import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import { fetchAdminCustomerProjects } from '../../services/customer.api';
import { formatDateShort, formatInr, getPortalStatusMeta } from '../../utils/textFormat';

const AdminCustomerProjects = () => {
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAdminCustomerProjects({ search: search.trim() || undefined, status: statusFilter || undefined })
      .then((res) => {
        if (active) setProjects(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setProjects([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, statusFilter]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0A2540]">Customer Projects &amp; Orders</h1>
        <p className="text-sm text-[#64748B]">
          Review incoming customer requests, send quotations, update progress stages, and request customer payments.
        </p>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-sm p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order code, project title, location, or service..."
            className="w-full pl-8 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs bg-white"
        >
          <option value="">All Statuses</option>
          <option value="request-received">Request Received</option>
          <option value="under-review">Under Review</option>
          <option value="quotation-sent">Quotation Shared</option>
          <option value="confirmed">Project Confirmed</option>
          <option value="work-started">Work Started</option>
          <option value="in-progress">In Progress</option>
          <option value="on-hold">On Hold</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading customer projects...</div>
        ) : projects.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">No customer service requests submitted yet.</div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm min-w-[780px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase text-[#475569]">
                <th className="p-3.5">Order / Project</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Quoted</th>
                <th className="p-3.5">Verified Paid</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {projects.map((p) => (
                <tr key={p._id} className="hover:bg-[#FAF9F6]">
                  <td className="p-3.5">
                    <div className="text-xs font-bold text-[#07558F]">{p.orderCode} • {formatDateShort(p.createdAt)}</div>
                    <div className="font-semibold text-[#0A2540]">{p.title}</div>
                    <div className="text-xs text-[#64748B]">{p.serviceName} • {p.location}</div>
                  </td>
                  <td className="p-3.5">
                    <div className="font-medium text-[#0A2540]">{p.customerId?.fullName || 'Customer'}</div>
                    <div className="text-xs text-[#64748B]">{p.customerId?.phone} • {p.customerId?.email}</div>
                  </td>
                  <td className="p-3.5 font-bold text-[#0A2540]">{p.quotedAmount ? formatInr(p.quotedAmount) : 'Pending'}</td>
                  <td className="p-3.5 font-semibold text-emerald-700">{formatInr(p.totalPaid)}</td>
                  <td className="p-3.5">
                    <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${getPortalStatusMeta(p.status).classes}`}>
                      {getPortalStatusMeta(p.status).label}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <Link to={`/admin/customer-projects/${p._id}`} className="px-3.5 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-block">
                      Open Project
                    </Link>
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

export default AdminCustomerProjects;
