import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiAlertCircle, FiArrowLeft, FiCheck, FiDownload, FiX } from 'react-icons/fi';
import {
  fetchAdminTenderDetail,
  selectAdminVendorForTender,
  updateAdminApplicationStatus,
} from '../../services/vendor.api';
import { formatDateShort, formatInr, getPortalStatusMeta } from '../../utils/textFormat';

const AdminTenderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [tender, setTender] = useState(null);
  const [applications, setApplications] = useState([]);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [busyAppId, setBusyAppId] = useState(null);

  const loadDetail = useCallback(async () => {
    try {
      const res = await fetchAdminTenderDetail(id);
      setTender(res?.data?.tender || null);
      setApplications(Array.isArray(res?.data?.applications) ? res.data.applications : []);
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to load tender.' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    fetchAdminTenderDetail(id)
      .then((res) => {
        if (!active) return;
        setTender(res?.data?.tender || null);
        setApplications(Array.isArray(res?.data?.applications) ? res.data.applications : []);
      })
      .catch((err) => {
        if (active) setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to load tender.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleStatusChange = async (appId, status) => {
    setBusyAppId(appId);
    try {
      await updateAdminApplicationStatus(id, appId, { status });
      await loadDetail();
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Could not update application status.' });
    } finally {
      setBusyAppId(null);
    }
  };

  const handleSelectVendor = async (appItem) => {
    const vendorLabel = appItem.vendorId?.contactPerson || appItem.vendorId?.companyName || 'this vendor';
    if (!window.confirm(`Select ${vendorLabel} for ${formatInr(appItem.quotationAmount)}? This will create a private project workspace and mark other quotes as Not Selected.`)) {
      return;
    }

    setBusyAppId(appItem._id);
    try {
      const res = await selectAdminVendorForTender(id, appItem._id);
      if (res?.success) {
        setBanner({ type: 'success', text: res.message });
        await loadDetail();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to select vendor.' });
    } finally {
      setBusyAppId(null);
    }
  };

  if (loading) return <div className="p-8 text-sm text-[#64748B]">Loading tender comparison...</div>;
  if (!tender) return <div className="p-8 text-sm text-red-600">Tender not found.</div>;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <Link to="/admin/tenders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#07558F] hover:underline">
        <FiArrowLeft size={15} /> Back to Tenders
      </Link>

      {banner.text && (
        <div className={`p-3.5 rounded-xs border flex items-center justify-between gap-3 text-sm ${banner.type === 'error' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          <div className="flex items-center gap-2">
            {banner.type === 'error' ? <FiAlertCircle size={16} /> : <FiCheck size={16} />}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner({ type: '', text: '' })}><FiX size={16} /></button>
        </div>
      )}

      {/* Tender Summary */}
      <div className="bg-white border border-[#E2E8F0] rounded-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-[#07558F]">{tender.tenderRef}</div>
            <h1 className="font-display text-2xl font-bold text-[#0A2540]">{tender.title}</h1>
            <p className="text-sm text-[#475569] mt-1">{tender.location} {tender.projectArea ? `• ${tender.projectArea}` : ''} • Deadline: {formatDateShort(tender.deadline)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${getPortalStatusMeta(tender.status).classes}`}>
              {getPortalStatusMeta(tender.status).label}
            </span>
            {tender.projectId && (
              <button
                type="button"
                onClick={() => navigate(`/admin/vendor-projects/${tender.projectId._id || tender.projectId}`)}
                className="px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-xs"
              >
                Open Project Workspace →
              </button>
            )}
          </div>
        </div>

        <p className="text-sm text-[#334155] whitespace-pre-line">{tender.description}</p>
        {tender.requirements && (
          <div className="p-3 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-xs sm:text-sm text-[#334155]">
            <strong>Requirements:</strong> {tender.requirements}
          </div>
        )}
        {tender.attachments?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tender.attachments.map((att, idx) => (
              <a key={att._id || idx} href={att.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xs text-xs font-semibold text-[#07558F] inline-flex items-center gap-1.5">
                <FiDownload size={13} /> {att.title}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Quotation Comparison Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-sm p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0A2540]">
            Vendor Quotations Comparison ({applications.length})
          </h2>
          <p className="text-xs text-[#64748B]">
            Compare submitted quotations side by side. Shortlist candidates or select the preferred vendor to launch a private project workspace.
          </p>
        </div>

        {applications.length === 0 ? (
          <div className="p-8 text-center bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-sm text-[#64748B]">
            No vendor quotations have been submitted yet.
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((appItem) => {
              const v = appItem.vendorId || {};
              const meta = getPortalStatusMeta(appItem.status);
              const isSelected = appItem.status === 'selected';
              const isBusy = busyAppId === appItem._id;
              return (
                <div key={appItem._id} className={`p-4 sm:p-5 rounded-xs border space-y-3 ${isSelected ? 'border-emerald-500 bg-emerald-50/40' : 'border-[#E2E8F0] bg-[#FAF9F6]'}`}>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-lg font-bold text-[#0A2540]">{v.contactPerson}</span>
                        {v.companyName && <span className="text-xs text-[#475569]">({v.companyName})</span>}
                        {v.isInternalVendor && (
                          <span className="px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] rounded-xs">
                            ★ Neevevara Official
                          </span>
                        )}
                        <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${meta.classes}`}>{meta.label}</span>
                      </div>
                      <div className="text-xs text-[#64748B] mt-0.5">
                        {(v.vendorTypes || [v.vendorType]).join(', ')} • {v.city}, {v.state} • Submitted {formatDateShort(appItem.createdAt)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div>
                        <div className="text-[11px] uppercase text-[#64748B] font-semibold">Quoted Amount</div>
                        <div className="text-xl font-bold text-[#0A2540]">{formatInr(appItem.quotationAmount)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] uppercase text-[#64748B] font-semibold">Completion Time</div>
                        <div className="text-sm font-semibold text-[#0A2540]">{appItem.completionTime}</div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm bg-white p-3.5 border border-[#E2E8F0] rounded-xs">
                    <div>
                      <span className="font-semibold text-[#0A2540] block">Work Included:</span>
                      <span className="text-[#475569]">{appItem.workIncluded || 'Not specified'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#0A2540] block">Work Excluded:</span>
                      <span className="text-[#475569]">{appItem.workExcluded || 'Not specified'}</span>
                    </div>
                    {appItem.message && (
                      <div className="md:col-span-2">
                        <span className="font-semibold text-[#0A2540]">Vendor Note: </span>
                        <span className="text-[#475569]">{appItem.message}</span>
                      </div>
                    )}
                    {appItem.attachments?.length > 0 && (
                      <div className="md:col-span-2 flex flex-wrap gap-2 pt-1">
                        {appItem.attachments.map((att, idx) => (
                          <a key={att._id || idx} href={att.url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xs text-xs font-semibold text-[#07558F] inline-flex items-center gap-1">
                            <FiDownload size={12} /> {att.title || 'Quotation Document'}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  {tender.status !== 'awarded' && (
                    <div className="flex flex-wrap justify-end gap-2">
                      {appItem.status === 'submitted' && (
                        <button type="button" disabled={isBusy} onClick={() => handleStatusChange(appItem._id, 'under-review')} className="px-3.5 py-1.5 bg-white border border-[#CBD5E1] text-xs font-semibold rounded-xs">
                          Mark Under Review
                        </button>
                      )}
                      {appItem.status !== 'shortlisted' && (
                        <button type="button" disabled={isBusy} onClick={() => handleStatusChange(appItem._id, 'shortlisted')} className="px-3.5 py-1.5 bg-indigo-50 border border-indigo-300 text-indigo-800 text-xs font-semibold rounded-xs">
                          Shortlist Vendor
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSelectVendor(appItem)}
                        className="px-4 py-1.5 bg-[#0A2540] hover:bg-[#073660] text-white text-xs font-semibold rounded-xs"
                      >
                        {isBusy ? 'Processing...' : 'Select Vendor & Start Project'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminTenderDetail;
