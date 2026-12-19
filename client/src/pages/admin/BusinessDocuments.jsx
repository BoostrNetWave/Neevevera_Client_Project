import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiDownload, FiSearch } from 'react-icons/fi';
import { fetchAdminBusinessDocuments } from '../../services/vendor.api';
import { formatDateShort } from '../../utils/textFormat';

const AdminBusinessDocuments = () => {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');

  useEffect(() => {
    fetchAdminBusinessDocuments()
      .then((res) => setDocs(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setDocs([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (sourceFilter && d.sourceType !== sourceFilter) return false;
      if (!q) return true;
      return (
        (d.title || '').toLowerCase().includes(q) ||
        (d.sourceTitle || '').toLowerCase().includes(q) ||
        (d.sourceCode || '').toLowerCase().includes(q) ||
        (d.partyName || '').toLowerCase().includes(q)
      );
    });
  }, [docs, search, sourceFilter]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0A2540]">Authorized Business Documents</h1>
        <p className="text-sm text-[#64748B]">
          Central index of agreements, signed contracts, quotations, drawings, and tender documents across all vendor and customer projects.
        </p>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-sm p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by document name, project code, or party name..."
            className="w-full pl-8 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
          />
        </div>
        <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs bg-white">
          <option value="">All Sources</option>
          <option value="vendor-project">Vendor Projects</option>
          <option value="customer-project">Customer Projects</option>
          <option value="tender">Tenders</option>
        </select>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading documents...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">No documents uploaded yet.</div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm min-w-[760px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase text-[#475569]">
                <th className="p-3.5">Document Name</th>
                <th className="p-3.5">Project / Tender</th>
                <th className="p-3.5">Party</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Uploaded</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((doc, idx) => (
                <tr key={(doc._id || doc.url) + idx} className="hover:bg-[#FAF9F6]">
                  <td className="p-3.5 font-semibold text-[#0A2540]">{doc.title}</td>
                  <td className="p-3.5">
                    <Link to={doc.linkPath} className="text-[#07558F] font-semibold hover:underline">
                      {doc.sourceCode} — {doc.sourceTitle}
                    </Link>
                  </td>
                  <td className="p-3.5">{doc.partyName}</td>
                  <td className="p-3.5 capitalize">{doc.category}</td>
                  <td className="p-3.5 whitespace-nowrap">{formatDateShort(doc.uploadedAt)}</td>
                  <td className="p-3.5 text-right">
                    <a href={doc.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1">
                      <FiDownload size={12} /> Download
                    </a>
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

export default AdminBusinessDocuments;
