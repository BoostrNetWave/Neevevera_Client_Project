import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiAlertCircle, FiArrowLeft, FiCheck, FiDownload, FiLoader, FiSend, FiUpload, FiX } from 'react-icons/fi';
import {
  addAdminVendorProjectDocument,
  addAdminVendorProjectUpdate,
  fetchAdminVendorProjectDetail,
  postAdminVendorProjectMessage,
  recordAdminVendorPayment,
  uploadAdminDocument,
} from '../../services/vendor.api';
import { formatDateShort, formatInr, getPortalStatusMeta } from '../../utils/textFormat';

const AdminVendorProjectDetail = () => {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null); // { project, payments, totalPaid }
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'messages' | 'documents' | 'updates' | 'payments'
  const [banner, setBanner] = useState({ type: '', text: '' });

  // Messages
  const [msgText, setMsgText] = useState('');
  const [msgFiles, setMsgFiles] = useState([]);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Documents
  const [docForm, setDocForm] = useState({ title: '', category: 'agreement', url: '', publicId: '', mimeType: '' });
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);

  // Work Updates
  const [updateForm, setUpdateForm] = useState({ status: 'work-started', title: '', note: '' });
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Record Vendor Payment (Neevevara -> Vendor)
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    description: '',
    paymentMethod: 'NEFT',
    transactionRef: '',
    status: 'paid',
    receiptUrl: '',
    receiptPublicId: '',
    receiptMimeType: '',
    notes: '',
  });
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);

  const loadDetail = useCallback(async () => {
    try {
      const res = await fetchAdminVendorProjectDetail(id);
      setData(res?.data || null);
      if (res?.data?.project?.status) {
        setUpdateForm((p) => ({ ...p, status: res.data.project.status }));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to load project workspace.' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    fetchAdminVendorProjectDetail(id)
      .then((res) => {
        if (!active) return;
        setData(res?.data || null);
        if (res?.data?.project?.status) {
          setUpdateForm((p) => ({ ...p, status: res.data.project.status }));
        }
      })
      .catch((err) => {
        if (active) setBanner({ type: 'error', text: err?.response?.data?.message || 'Unable to load project workspace.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleMsgAttachment = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Attachment exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    try {
      const res = await uploadAdminDocument(file, 'projectDocument');
      if (res?.url) {
        setMsgFiles((p) => [...p, { title: file.name, url: res.url, publicId: res.publicId || '', mimeType: res.mimeType || file.type }]);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'Attachment upload failed.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!msgText.trim() && msgFiles.length === 0) return;
    setSendingMsg(true);
    try {
      const res = await postAdminVendorProjectMessage(id, { text: msgText.trim(), attachments: msgFiles });
      if (res?.success) {
        setMsgText('');
        setMsgFiles([]);
        setData((prev) => (prev ? { ...prev, project: { ...prev.project, messages: res.messages || [] } } : prev));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to send message.' });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDocFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isAgreement = ['agreement', 'contract'].includes(docForm.category);
    if (isAgreement && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setBanner({ type: 'error', text: 'Agreements and contracts must be uploaded as a PDF file only.' });
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Document exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    setUploadingDoc(true);
    try {
      const res = await uploadAdminDocument(file, 'projectDocument');
      if (res?.url) {
        setDocForm((p) => ({
          ...p,
          title: p.title || file.name,
          url: res.url,
          publicId: res.publicId || '',
          mimeType: res.mimeType || file.type,
        }));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'Document upload failed.' });
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!docForm.title.trim() || !docForm.url) return;
    setSavingDoc(true);
    try {
      const res = await addAdminVendorProjectDocument(id, docForm);
      if (res?.success) {
        setDocForm({ title: '', category: 'agreement', url: '', publicId: '', mimeType: '' });
        setBanner({ type: 'success', text: 'Agreement / Document saved to workspace.' });
        await loadDetail();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Could not save document.' });
    } finally {
      setSavingDoc(false);
    }
  };

  const handleAddUpdate = async (e) => {
    e.preventDefault();
    setSavingUpdate(true);
    try {
      const res = await addAdminVendorProjectUpdate(id, updateForm);
      if (res?.success) {
        setUpdateForm((p) => ({ ...p, title: '', note: '' }));
        setBanner({ type: 'success', text: 'Project update published.' });
        await loadDetail();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Could not post update.' });
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleSlipUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'Payment slip exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    setUploadingSlip(true);
    try {
      const res = await uploadAdminDocument(file, 'paymentReceipt');
      if (res?.url) {
        setPayForm((p) => ({
          ...p,
          receiptUrl: res.url,
          receiptPublicId: res.publicId || '',
          receiptMimeType: res.mimeType || file.type,
        }));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'Slip upload failed.' });
    } finally {
      setUploadingSlip(false);
      e.target.value = '';
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setSavingPayment(true);
    try {
      const res = await recordAdminVendorPayment(id, {
        ...payForm,
        amount: Number(payForm.amount),
      });
      if (res?.success) {
        setPayForm({
          amount: '',
          paymentDate: new Date().toISOString().slice(0, 10),
          description: '',
          paymentMethod: 'NEFT',
          transactionRef: '',
          status: 'paid',
          receiptUrl: '',
          receiptPublicId: '',
          receiptMimeType: '',
          notes: '',
        });
        setBanner({ type: 'success', text: 'Vendor payment recorded and shared with vendor.' });
        await loadDetail();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to record payment.' });
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) return <div className="p-8 text-sm text-[#64748B]">Loading workspace...</div>;
  if (!data?.project) return <div className="p-8 text-sm text-red-600">Project not found.</div>;

  const { project, payments, totalPaid } = data;
  const vendor = project.vendorId || {};

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <Link to="/admin/vendor-projects" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#07558F] hover:underline">
        <FiArrowLeft size={15} /> Back to Vendor Projects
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

      {/* Workspace Header */}
      <div className="bg-white border border-[#E2E8F0] rounded-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#07558F]">
              <span>{project.projectCode} • Vendor: {vendor.contactPerson} {vendor.companyName ? `(${vendor.companyName})` : ''}</span>
              {vendor.isInternalVendor && (
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] rounded-xs">
                  ★ Neevevara Official
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0A2540]">{project.title}</h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1">{project.location} • Phone: {vendor.phone} • {vendor.email}</p>
          </div>
          <span className={`px-3 py-1 text-xs font-semibold rounded-full border self-start ${getPortalStatusMeta(project.status).classes}`}>
            {getPortalStatusMeta(project.status).label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
            <div className="text-xs text-[#64748B]">Agreed Quotation</div>
            <div className="text-xl font-bold text-[#0A2540]">{formatInr(project.agreedAmount)}</div>
          </div>
          <div className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
            <div className="text-xs text-[#64748B]">Total Paid to Vendor</div>
            <div className="text-xl font-bold text-emerald-700">{formatInr(totalPaid)}</div>
          </div>
          <div className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
            <div className="text-xs text-[#64748B]">Balance Remaining</div>
            <div className="text-xl font-bold text-[#0A2540]">{formatInr(Math.max((project.agreedAmount || 0) - totalPaid, 0))}</div>
          </div>
        </div>

        {/* Subtabs */}
        <div className="flex flex-wrap gap-2 pt-2">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'messages', label: `Messages (${project.messages?.length || 0})` },
            { id: 'documents', label: `Agreements & Docs (${project.documents?.length || 0})` },
            { id: 'updates', label: `Work Updates (${project.updates?.length || 0})` },
            { id: 'payments', label: `Vendor Payments (${payments?.length || 0})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xs ${activeTab === t.id ? 'bg-[#0A2540] text-white' : 'bg-[#FAF9F6] border border-[#E2E8F0] text-[#334155]'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="bg-white border border-[#E2E8F0] rounded-sm p-5 sm:p-6">
        {activeTab === 'overview' && (
          <div className="space-y-4 text-sm">
            <div>
              <h2 className="font-bold text-[#0A2540] mb-1">Project Scope</h2>
              <p className="text-[#475569] whitespace-pre-line">{project.description}</p>
            </div>
            {project.applicationId && (
              <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-2">
                <div className="font-bold text-[#0A2540]">Selected Quotation Summary</div>
                <div><strong>Completion Time:</strong> {project.applicationId.completionTime}</div>
                <div><strong>Included:</strong> {project.applicationId.workIncluded || '—'}</div>
                <div><strong>Excluded:</strong> {project.applicationId.workExcluded || '—'}</div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'messages' && (
          <div className="space-y-4">
            <div className="max-h-96 overflow-y-auto space-y-3 p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
              {(project.messages || []).length === 0 ? (
                <p className="text-sm text-[#64748B] text-center py-4">No messages exchanged yet.</p>
              ) : (
                project.messages.map((m, idx) => {
                  const isAdmin = m.senderRole === 'admin';
                  return (
                    <div key={m._id || idx} className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}>
                      <div className={`max-w-[85%] rounded-sm p-3 text-sm ${isAdmin ? 'bg-[#0A2540] text-white' : 'bg-white border border-[#CBD5E1] text-[#111822]'}`}>
                        <div className={`text-[11px] font-semibold mb-1 ${isAdmin ? 'text-amber-300' : 'text-[#07558F]'}`}>
                          {m.senderName} • {formatDateShort(m.createdAt)}
                        </div>
                        {m.text && <p className="whitespace-pre-line">{m.text}</p>}
                        {m.attachments?.map((att, aIdx) => (
                          <a key={att.url + aIdx} href={att.url} target="_blank" rel="noopener noreferrer" className={`mt-1 inline-flex items-center gap-1 text-xs underline ${isAdmin ? 'text-blue-200' : 'text-[#07558F]'}`}>
                            <FiDownload size={12} /> {att.title}
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={handleSendMessage} className="space-y-2.5">
              <textarea
                rows={3}
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Write a message to the vendor for this project..."
                className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-xs"
              />
              <div className="flex flex-wrap justify-between gap-2">
                <label className="px-3.5 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xs text-xs font-semibold text-[#0A2540] cursor-pointer inline-flex items-center gap-1.5">
                  <FiUpload size={13} /> Attach File ({msgFiles.length})
                  <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={handleMsgAttachment} className="hidden" />
                </label>
                <button type="submit" disabled={sendingMsg} className="px-5 py-2 bg-[#0A2540] text-white text-xs sm:text-sm font-semibold rounded-xs inline-flex items-center gap-2">
                  <FiSend size={13} /> {sendingMsg ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="space-y-5">
            <form onSubmit={handleAddDocument} className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
              <div className="text-sm font-bold text-[#0A2540]">Upload Agreement, Signed Contract, or Drawing</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={docForm.title}
                  onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Document Title (e.g. Subcontractor Agreement)"
                  className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                />
                <select
                  value={docForm.category}
                  onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                  className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                >
                  <option value="agreement">Agreement (PDF Only)</option>
                  <option value="contract">Signed Contract (PDF Only)</option>
                  <option value="quotation">Revised Quotation</option>
                  <option value="drawing">Drawing</option>
                  <option value="other">Other</option>
                </select>
                <label className="px-3 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                  {uploadingDoc ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                  <span>
                    {docForm.url
                      ? 'File Uploaded'
                      : ['agreement', 'contract'].includes(docForm.category)
                        ? 'Upload PDF Only'
                        : 'Upload PDF / Image'}
                  </span>
                  <input
                    type="file"
                    accept={['agreement', 'contract'].includes(docForm.category) ? 'application/pdf,.pdf' : '.pdf,image/jpeg,image/png,image/webp'}
                    disabled={uploadingDoc}
                    onChange={handleDocFile}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={savingDoc || !docForm.url} className="px-4 py-2 bg-[#0A2540] disabled:opacity-50 text-white text-xs font-semibold rounded-xs">
                  {savingDoc ? 'Saving...' : 'Save Document'}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {(project.documents || []).map((doc, i) => (
                <div key={doc._id || i} className="p-3.5 border border-[#E2E8F0] rounded-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm text-[#0A2540]">{doc.title}</div>
                    <div className="text-xs text-[#64748B] capitalize">{doc.category} • Uploaded by {doc.uploadedByName} ({doc.uploadedByRole}) on {formatDateShort(doc.uploadedAt)}</div>
                  </div>
                  <a href={doc.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1">
                    <FiDownload size={13} /> View
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'updates' && (
          <div className="space-y-5">
            <form onSubmit={handleAddUpdate} className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs space-y-3">
              <div className="text-sm font-bold text-[#0A2540]">Post Dated Work Update</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={updateForm.status}
                  onChange={(e) => setUpdateForm((p) => ({ ...p, status: e.target.value }))}
                  className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                >
                  <option value="awarded">Work Awarded</option>
                  <option value="work-started">Work Started</option>
                  <option value="in-progress">Work In Progress</option>
                  <option value="on-hold">On Hold</option>
                  <option value="completed">Completed</option>
                </select>
                <input
                  type="text"
                  value={updateForm.title}
                  onChange={(e) => setUpdateForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Update Title (e.g. Plinth Beam Completed)"
                  className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                />
              </div>
              <textarea
                rows={2}
                value={updateForm.note}
                onChange={(e) => setUpdateForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="Additional details..."
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
              />
              <div className="flex justify-end">
                <button type="submit" disabled={savingUpdate} className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                  {savingUpdate ? 'Posting...' : 'Publish Update'}
                </button>
              </div>
            </form>

            <div className="space-y-2.5">
              {[...(project.updates || [])].reverse().map((u, i) => (
                <div key={u._id || i} className="p-3.5 border border-[#E2E8F0] rounded-xs">
                  <div className="flex justify-between items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(u.status).classes}`}>{getPortalStatusMeta(u.status).label}</span>
                    <span className="text-xs text-[#64748B]">{formatDateShort(u.createdAt)} • {u.updatedByName}</span>
                  </div>
                  <div className="font-semibold text-sm text-[#0A2540]">{u.title}</div>
                  {u.note && <p className="text-xs text-[#475569] mt-0.5">{u.note}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="space-y-6">
            <form onSubmit={handleRecordPayment} className="p-4 sm:p-5 bg-[#FAF9F6] border border-[#0A2540] rounded-xs space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#0A2540]">Record Payment Made to Vendor (Neevevara → Vendor)</h2>
                <p className="text-xs text-[#64748B]">Record each instalment with UTR/Transaction ID and slip. It becomes permanently visible in the vendor&apos;s login.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={payForm.amount}
                    onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder="e.g. 250000"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={payForm.paymentDate}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Payment Method</label>
                  <select
                    value={payForm.paymentMethod}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  >
                    <option value="NEFT">NEFT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="IMPS">IMPS</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Description / Instalment Note *</label>
                  <input
                    type="text"
                    required
                    value={payForm.description}
                    onChange={(e) => setPayForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="e.g. 1st Advance Instalment / Roof Slab Payment"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">UTR / Transaction ID</label>
                  <input
                    type="text"
                    value={payForm.transactionRef}
                    onChange={(e) => setPayForm((p) => ({ ...p, transactionRef: e.target.value }))}
                    placeholder="UTR / Cheque / Ref No."
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="px-4 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer inline-flex items-center gap-2">
                  {uploadingSlip ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                  <span>{payForm.receiptUrl ? 'Slip Attached (Change)' : 'Upload Payment Slip (PDF / Image)'}</span>
                  <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={uploadingSlip} onChange={handleSlipUpload} className="hidden" />
                </label>

                <button type="submit" disabled={savingPayment} className="px-6 py-2 bg-[#0A2540] text-white text-xs sm:text-sm font-semibold rounded-xs">
                  {savingPayment ? 'Recording...' : 'Record Vendor Payment'}
                </button>
              </div>
            </form>

            {/* Existing Payments */}
            <div className="overflow-x-auto border border-[#E2E8F0] rounded-xs">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Description</th>
                    <th className="p-3">Method &amp; UTR</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(payments || []).length === 0 ? (
                    <tr><td colSpan={6} className="p-6 text-center text-[#64748B]">No payments recorded yet for this project.</td></tr>
                  ) : (
                    payments.map((pay) => (
                      <tr key={pay._id}>
                        <td className="p-3 whitespace-nowrap">{formatDateShort(pay.paymentDate)}</td>
                        <td className="p-3">
                          <div className="font-semibold text-[#0A2540]">{pay.description}</div>
                          <div className="text-[11px] text-[#64748B]">{pay.paymentRef}</div>
                        </td>
                        <td className="p-3">{pay.paymentMethod} {pay.transactionRef && `• ${pay.transactionRef}`}</td>
                        <td className="p-3 font-bold text-[#0A2540]">{formatInr(pay.amount)}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(pay.status).classes}`}>
                            {getPortalStatusMeta(pay.status).label}
                          </span>
                        </td>
                        <td className="p-3">
                          {pay.receiptUrl ? (
                            <a href={pay.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-[#07558F] font-semibold hover:underline inline-flex items-center gap-1">
                              <FiDownload size={13} /> Slip
                            </a>
                          ) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminVendorProjectDetail;
