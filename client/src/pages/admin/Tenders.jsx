import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiAlertCircle, FiCheck, FiLoader, FiPlus, FiSearch, FiUpload, FiX } from 'react-icons/fi';
import {
  createAdminTender,
  fetchAdminDisciplines,
  fetchAdminTenders,
  fetchAdminVendors,
  uploadAdminDocument,
} from '../../services/vendor.api';
import { formatDateShort, getPortalStatusMeta } from '../../utils/textFormat';

const AdminTenders = () => {
  const [tenders, setTenders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [banner, setBanner] = useState({ type: '', text: '' });

  const [showCreate, setShowCreate] = useState(false);
  const [disciplines, setDisciplines] = useState([]);
  const [approvedVendors, setApprovedVendors] = useState([]);
  const [vendorSearch, setVendorSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    requirements: '',
    location: '',
    projectArea: '',
    estimatedBudgetRange: '',
    deadline: '',
    audienceMode: 'by_discipline',
    requiredDisciplines: [],
    selectedVendorIds: [],
    attachments: [],
  });

  const loadTenders = useCallback(async () => {
    try {
      const res = await fetchAdminTenders({ status: statusFilter || undefined, search: search.trim() || undefined });
      setTenders(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to load tenders.' });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    let active = true;
    fetchAdminTenders({ status: statusFilter || undefined, search: search.trim() || undefined })
      .then((res) => {
        if (active) setTenders(Array.isArray(res?.data) ? res.data : []);
      })
      .catch((err) => {
        if (active) setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to load tenders.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, search]);

  useEffect(() => {
    if (!showCreate) return;
    Promise.all([
      fetchAdminDisciplines(),
      fetchAdminVendors({ status: 'approved', limit: 200 }),
    ])
      .then(([dRes, vRes]) => {
        setDisciplines((dRes?.data || []).filter((d) => d.isActive));
        setApprovedVendors(vRes?.data || []);
      })
      .catch(() => {});
  }, [showCreate]);

  const handleAttachmentUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Tender attachment exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    setUploadingFile(true);
    try {
      const res = await uploadAdminDocument(file, 'tenderDocument');
      if (res?.url) {
        setForm((p) => ({
          ...p,
          attachments: [
            ...p.attachments,
            { title: file.name, url: res.url, publicId: res.publicId || '', mimeType: res.mimeType || file.type },
          ],
        }));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'Could not upload attachment.' });
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setBanner({ type: '', text: '' });
    setCreating(true);
    try {
      const res = await createAdminTender(form);
      if (res?.success) {
        setBanner({ type: 'success', text: `Tender "${res.data.title}" published (${res.data.tenderRef}).` });
        setShowCreate(false);
        setForm({
          title: '',
          description: '',
          requirements: '',
          location: '',
          projectArea: '',
          estimatedBudgetRange: '',
          deadline: '',
          audienceMode: 'by_discipline',
          requiredDisciplines: [],
          selectedVendorIds: [],
          attachments: [],
        });
        await loadTenders();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to publish tender.' });
    } finally {
      setCreating(false);
    }
  };

  const filteredVendors = approvedVendors.filter((v) => {
    const q = vendorSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (v.contactPerson || '').toLowerCase().includes(q) ||
      (v.companyName || '').toLowerCase().includes(q) ||
      (v.city || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A2540]">Tender Management</h1>
          <p className="text-sm text-[#64748B]">
            Publish work tenders, select eligible vendors, compare quotations, and award projects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="px-4 py-2.5 bg-[#0A2540] hover:bg-[#073660] text-white text-sm font-semibold rounded-xs inline-flex items-center gap-2 self-start"
        >
          {showCreate ? <FiX size={16} /> : <FiPlus size={16} />}
          <span>{showCreate ? 'Close Form' : 'Create Tender'}</span>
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

      {showCreate && (
        <form onSubmit={handleCreateSubmit} className="bg-white border border-[#0A2540] rounded-sm p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-[#0A2540] border-b border-[#E2E8F0] pb-2">
            Publish New Tender
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#334155] mb-1">Tender / Project Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. 3000 Sq. Ft. Bungalow Civil & Finishing Work"
                className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Project Location *</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="e.g. Patia, Bhubaneswar, Odisha"
                className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Project Area</label>
                <input
                  type="text"
                  value={form.projectArea}
                  onChange={(e) => setForm((p) => ({ ...p, projectArea: e.target.value }))}
                  placeholder="e.g. 3000 sq. ft."
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Last Date to Apply *</label>
                <input
                  type="date"
                  required
                  value={form.deadline}
                  onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#334155] mb-1">Work Description *</label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Explain the work needed in simple terms..."
                className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#334155] mb-1">Specifications &amp; Requirements (Optional)</label>
              <textarea
                rows={2}
                value={form.requirements}
                onChange={(e) => setForm((p) => ({ ...p, requirements: e.target.value }))}
                placeholder="Mention materials, quality standards, or timelines..."
                className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs"
              />
            </div>
          </div>

          {/* Required Disciplines */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#334155]">Required Work Disciplines</label>
            <div className="flex flex-wrap gap-2">
              {disciplines.map((d) => {
                const selected = form.requiredDisciplines.includes(d._id);
                return (
                  <button
                    key={d._id}
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        requiredDisciplines: selected
                          ? p.requiredDisciplines.filter((x) => x !== d._id)
                          : [...p.requiredDisciplines, d._id],
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xs border text-xs font-medium ${selected ? 'bg-[#0A2540] text-white border-[#0A2540]' : 'bg-white border-[#CBD5E1]'}`}
                  >
                    {d.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Who Receives This Tender */}
          <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
            <div className="text-sm font-bold text-[#0A2540]">Who should receive this tender?</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: 'all_approved', title: 'All Approved Vendors', desc: 'Every approved vendor can see & apply' },
                { id: 'by_discipline', title: 'By Selected Disciplines', desc: 'Only vendors approved for chosen services' },
                { id: 'selected_vendors', title: 'Specific Selected Vendors', desc: 'Pick specific approved vendors below' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, audienceMode: opt.id }))}
                  className={`text-left p-3 rounded-xs border ${form.audienceMode === opt.id ? 'bg-[#EFF6FF] border-[#0A2540] ring-1 ring-[#0A2540]' : 'bg-white border-[#CBD5E1]'}`}
                >
                  <div className="text-xs font-bold text-[#0A2540]">{opt.title}</div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>

            {form.audienceMode === 'selected_vendors' && (
              <div className="pt-2 space-y-2">
                <input
                  type="text"
                  value={vendorSearch}
                  onChange={(e) => setVendorSearch(e.target.value)}
                  placeholder="Search approved vendors by name or city..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-xs"
                />
                <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white p-2.5 border border-[#E2E8F0] rounded-xs">
                  {filteredVendors.length === 0 ? (
                    <p className="text-xs text-[#64748B] p-2">No approved vendors found.</p>
                  ) : (
                    filteredVendors.map((v) => {
                      const picked = form.selectedVendorIds.includes(v._id);
                      return (
                        <button
                          key={v._id}
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              selectedVendorIds: picked
                                ? p.selectedVendorIds.filter((id) => id !== v._id)
                                : [...p.selectedVendorIds, v._id],
                            }))
                          }
                          className={`text-left p-2 rounded-xs border text-xs flex items-center justify-between gap-2 ${picked ? 'bg-[#EFF6FF] border-[#0A2540]' : 'border-[#E2E8F0]'}`}
                        >
                          <div>
                            <div className="font-semibold text-[#0A2540] flex flex-wrap items-center gap-1.5">
                              <span>{v.contactPerson}</span>
                              {v.isInternalVendor && (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] rounded-xs">
                                  ★ NEEVEVARA
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#64748B]">{v.companyName || v.city}</div>
                          </div>
                          {picked && <FiCheck className="text-[#0A2540]" size={14} />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Attachments */}
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1.5">
              Attach Drawings, Specifications, PDFs or Images (Optional)
            </label>
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8FAFC] border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer">
              {uploadingFile ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
              <span>{uploadingFile ? 'Uploading...' : 'Upload Tender Document'}</span>
              <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={uploadingFile} onChange={handleAttachmentUpload} className="hidden" />
            </label>
            {form.attachments.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {form.attachments.map((att, idx) => (
                  <span key={att.url + idx} className="px-2.5 py-1 bg-[#F1F5F9] rounded-xs text-xs inline-flex items-center gap-1.5">
                    <span>{att.title}</span>
                    <button type="button" onClick={() => setForm((p) => ({ ...p, attachments: p.attachments.filter((_, i) => i !== idx) }))} className="text-red-600"><FiX size={12} /></button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 border border-[#CBD5E1] text-sm rounded-xs">Cancel</button>
            <button type="submit" disabled={creating} className="px-6 py-2 bg-[#0A2540] text-white text-sm font-semibold rounded-xs">
              {creating ? 'Publishing...' : 'Publish Tender'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="bg-white border border-[#E2E8F0] rounded-sm p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by tender title, ref, or location..."
            className="w-full pl-8 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs bg-white"
        >
          <option value="">All Statuses</option>
          <option value="open">Open for Quotes</option>
          <option value="shortlisting">Comparing Quotes</option>
          <option value="awarded">Work Awarded</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-sm overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#64748B]">Loading tenders...</div>
        ) : tenders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">No tenders created yet. Click &ldquo;Create Tender&rdquo; to publish one.</div>
        ) : (
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase text-[#475569]">
                <th className="p-3.5">Tender</th>
                <th className="p-3.5">Audience</th>
                <th className="p-3.5">Deadline</th>
                <th className="p-3.5">Quotes</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {tenders.map((t) => (
                <tr key={t._id} className="hover:bg-[#FAF9F6]">
                  <td className="p-3.5">
                    <div className="text-xs font-bold text-[#07558F]">{t.tenderRef}</div>
                    <div className="font-semibold text-[#0A2540]">{t.title}</div>
                    <div className="text-xs text-[#64748B]">{t.location} {t.projectArea ? `• ${t.projectArea}` : ''}</div>
                  </td>
                  <td className="p-3.5 text-xs text-[#334155]">
                    {t.audienceMode === 'all_approved' && 'All Approved Vendors'}
                    {t.audienceMode === 'by_discipline' && (t.requiredDisciplineNames?.join(', ') || 'By Discipline')}
                    {t.audienceMode === 'selected_vendors' && `Selected Vendors (${t.selectedVendorIds?.length || 0})`}
                  </td>
                  <td className="p-3.5 text-xs whitespace-nowrap">{formatDateShort(t.deadline)}</td>
                  <td className="p-3.5 font-semibold text-[#0A2540]">{t.applicationCount || 0}</td>
                  <td className="p-3.5">
                    <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${getPortalStatusMeta(t.status).classes}`}>
                      {getPortalStatusMeta(t.status).label}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <Link
                      to={`/admin/tenders/${t._id}`}
                      className="px-3.5 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-block"
                    >
                      Compare Quotes &amp; Details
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

export default AdminTenders;
