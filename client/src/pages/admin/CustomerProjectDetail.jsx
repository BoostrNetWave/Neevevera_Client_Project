import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiAlertCircle, FiArrowLeft, FiCheck, FiDownload, FiLoader, FiSend, FiUpload, FiX } from 'react-icons/fi';
import {
  addAdminCustomerProjectDocument,
  createAdminCustomerPaymentRequest,
  fetchAdminCustomerProjectDetail,
  postAdminCustomerProjectMessage,
  updateAdminCustomerProject,
  verifyAdminCustomerPayment,
} from '../../services/customer.api';
import { uploadAdminDocument } from '../../services/vendor.api';
import { formatDateShort, formatInr, getPortalStatusMeta } from '../../utils/textFormat';

const AdminCustomerProjectDetail = () => {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'messages' | 'documents' | 'payments'
  const [banner, setBanner] = useState({ type: '', text: '' });

  // Send Quotation form
  const [quoteForm, setQuoteForm] = useState({ quotedAmount: '', estimatedDuration: '', quotationNote: '' });
  const [savingQuote, setSavingQuote] = useState(false);

  // Update Progress form
  const [progressForm, setProgressForm] = useState({ status: 'work-started', updateTitle: '', updateNote: '' });
  const [savingProgress, setSavingProgress] = useState(false);

  // Messages
  const [msgText, setMsgText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Documents
  const [docForm, setDocForm] = useState({ title: '', category: 'agreement', url: '', publicId: '', mimeType: '' });
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);

  // Payment Request form (Customer -> Neevevara)
  const [payReqForm, setPayReqForm] = useState({ amount: '', description: '', dueDate: '' });
  const [savingPayReq, setSavingPayReq] = useState(false);

  const loadDetail = useCallback(async () => {
    try {
      const res = await fetchAdminCustomerProjectDetail(id);
      setData(res?.data || null);
      if (res?.data?.project) {
        const p = res.data.project;
        setQuoteForm({
          quotedAmount: p.quotedAmount ? String(p.quotedAmount) : '',
          estimatedDuration: p.estimatedDuration || '',
          quotationNote: p.quotationNote || '',
        });
        setProgressForm((prev) => ({ ...prev, status: p.status }));
      }
    } catch {
      setBanner({ type: 'error', text: 'Unable to load customer project.' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    fetchAdminCustomerProjectDetail(id)
      .then((res) => {
        if (!active) return;
        setData(res?.data || null);
        if (res?.data?.project) {
          const p = res.data.project;
          setQuoteForm({
            quotedAmount: p.quotedAmount ? String(p.quotedAmount) : '',
            estimatedDuration: p.estimatedDuration || '',
            quotationNote: p.quotationNote || '',
          });
          setProgressForm((prev) => ({ ...prev, status: p.status }));
        }
      })
      .catch(() => {
        if (active) setBanner({ type: 'error', text: 'Unable to load customer project.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleSendQuotation = async (e) => {
    e.preventDefault();
    setSavingQuote(true);
    try {
      const res = await updateAdminCustomerProject(id, {
        action: 'send-quotation',
        quotedAmount: Number(quoteForm.quotedAmount),
        estimatedDuration: quoteForm.estimatedDuration.trim(),
        quotationNote: quoteForm.quotationNote.trim(),
      });
      if (res?.success) {
        setBanner({ type: 'success', text: 'Quotation shared with customer.' });
        await loadDetail();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to share quotation.' });
    } finally {
      setSavingQuote(false);
    }
  };

  const handleUpdateProgress = async (e) => {
    e.preventDefault();
    setSavingProgress(true);
    try {
      const res = await updateAdminCustomerProject(id, progressForm);
      if (res?.success) {
        setProgressForm((p) => ({ ...p, updateTitle: '', updateNote: '' }));
        setBanner({ type: 'success', text: 'Project progress updated.' });
        await loadDetail();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to update progress.' });
    } finally {
      setSavingProgress(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    setSendingMsg(true);
    try {
      const res = await postAdminCustomerProjectMessage(id, { text: msgText.trim() });
      if (res?.success) {
        setMsgText('');
        setData((prev) => (prev ? { ...prev, project: { ...prev.project, messages: res.messages || [] } } : prev));
      }
    } catch {
      setBanner({ type: 'error', text: 'Failed to send message.' });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (docForm.category === 'agreement' && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setBanner({ type: 'error', text: 'Agreements must be uploaded as a PDF file only.' });
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: 'error', text: 'File exceeds 10 MB limit.' });
      e.target.value = '';
      return;
    }
    setUploadingDoc(true);
    try {
      const res = await uploadAdminDocument(file, 'customerDocument');
      if (res?.url) {
        setDocForm((p) => ({ ...p, title: p.title || file.name, url: res.url, publicId: res.publicId || '', mimeType: res.mimeType || file.type }));
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.error || err?.response?.data?.message || 'Upload failed (PDF/JPG/PNG up to 10 MB).' });
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleSaveDoc = async (e) => {
    e.preventDefault();
    if (!docForm.title.trim() || !docForm.url) return;
    setSavingDoc(true);
    try {
      const res = await addAdminCustomerProjectDocument(id, docForm);
      if (res?.success) {
        setDocForm({ title: '', category: 'agreement', url: '', publicId: '', mimeType: '' });
        setBanner({ type: 'success', text: 'Document saved.' });
        await loadDetail();
      }
    } catch {
      setBanner({ type: 'error', text: 'Failed to save document.' });
    } finally {
      setSavingDoc(false);
    }
  };

  const handleCreatePaymentRequest = async (e) => {
    e.preventDefault();
    setSavingPayReq(true);
    try {
      const res = await createAdminCustomerPaymentRequest(id, {
        amount: Number(payReqForm.amount),
        description: payReqForm.description.trim(),
        dueDate: payReqForm.dueDate || undefined,
      });
      if (res?.success) {
        setPayReqForm({ amount: '', description: '', dueDate: '' });
        setBanner({ type: 'success', text: 'Payment request sent to customer.' });
        await loadDetail();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.message || 'Failed to create payment request.' });
    } finally {
      setSavingPayReq(false);
    }
  };

  const handleVerifyPayment = async (paymentId, status) => {
    const adminNote = status === 'rejected' ? window.prompt('Reason for rejecting this payment (optional):') || '' : '';
    try {
      await verifyAdminCustomerPayment(paymentId, { status, adminNote });
      setBanner({ type: 'success', text: `Payment marked as ${status}.` });
      await loadDetail();
    } catch {
      setBanner({ type: 'error', text: 'Failed to verify payment.' });
    }
  };

  if (loading) return <div className="p-8 text-sm text-[#64748B]">Loading customer project...</div>;
  if (!data?.project) return <div className="p-8 text-sm text-red-600">Project not found.</div>;

  const { project, payments, totalPaid } = data;
  const cust = project.customerId || {};

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <Link to="/admin/customer-projects" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#07558F] hover:underline">
        <FiArrowLeft size={15} /> Back to Customer Projects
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

      <div className="bg-white border border-[#E2E8F0] rounded-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div>
            <div className="text-xs font-bold text-[#07558F]">{project.orderCode} • {project.serviceName}</div>
            <h1 className="font-display text-2xl font-bold text-[#0A2540]">{project.title}</h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1">
              Customer: <strong>{cust.fullName}</strong> ({cust.phone} • {cust.email}) • {project.location}
            </p>
          </div>
          <span className={`px-3 py-1 text-xs font-semibold rounded-full border self-start ${getPortalStatusMeta(project.status).classes}`}>
            {getPortalStatusMeta(project.status).label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
            <div className="text-xs text-[#64748B]">Quoted Amount</div>
            <div className="text-xl font-bold text-[#0A2540]">{project.quotedAmount ? formatInr(project.quotedAmount) : 'Not Shared'}</div>
          </div>
          <div className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
            <div className="text-xs text-[#64748B]">Verified Received</div>
            <div className="text-xl font-bold text-emerald-700">{formatInr(totalPaid)}</div>
          </div>
          <div className="p-3.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
            <div className="text-xs text-[#64748B]">Project Area</div>
            <div className="text-xl font-bold text-[#0A2540]">{project.projectArea || '—'}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Quotation & Progress' },
            { id: 'messages', label: `Messages (${project.messages?.length || 0})` },
            { id: 'documents', label: `Documents (${project.documents?.length || 0})` },
            { id: 'payments', label: `Customer Payments (${payments?.length || 0})` },
          ].map((t) => (
            <button key={t.id} type="button" onClick={() => setActiveTab(t.id)} className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xs ${activeTab === t.id ? 'bg-[#0A2540] text-white' : 'bg-[#FAF9F6] border border-[#E2E8F0] text-[#334155]'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-sm p-5 sm:p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs text-sm">
              <div className="font-bold text-[#0A2540] mb-1">Customer Requirement</div>
              <p className="text-[#334155] whitespace-pre-line">{project.description}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Send / Update Quotation */}
              <form onSubmit={handleSendQuotation} className="p-4 border border-[#CBD5E1] rounded-xs space-y-3">
                <h2 className="font-display text-base font-bold text-[#0A2540]">Share Quotation with Customer</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Quoted Amount (₹) *</label>
                    <input type="number" min="1" required value={quoteForm.quotedAmount} onChange={(e) => setQuoteForm((p) => ({ ...p, quotedAmount: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Est. Duration</label>
                    <input type="text" value={quoteForm.estimatedDuration} onChange={(e) => setQuoteForm((p) => ({ ...p, estimatedDuration: e.target.value }))} placeholder="e.g. 6 Months" className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Quotation Note</label>
                  <textarea rows={2} value={quoteForm.quotationNote} onChange={(e) => setQuoteForm((p) => ({ ...p, quotationNote: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
                </div>
                <button type="submit" disabled={savingQuote} className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                  {savingQuote ? 'Sharing...' : 'Send Quotation'}
                </button>
              </form>

              {/* Post Progress Update */}
              <form onSubmit={handleUpdateProgress} className="p-4 border border-[#CBD5E1] rounded-xs space-y-3">
                <h2 className="font-display text-base font-bold text-[#0A2540]">Update Project Progress Stage</h2>
                <div className="grid grid-cols-2 gap-3">
                  <select value={progressForm.status} onChange={(e) => setProgressForm((p) => ({ ...p, status: e.target.value }))} className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs">
                    <option value="request-received">Request Received</option>
                    <option value="under-review">Under Review</option>
                    <option value="quotation-sent">Quotation Shared</option>
                    <option value="confirmed">Project Confirmed</option>
                    <option value="work-started">Work Started</option>
                    <option value="in-progress">In Progress</option>
                    <option value="on-hold">On Hold</option>
                    <option value="completed">Completed</option>
                  </select>
                  <input type="text" value={progressForm.updateTitle} onChange={(e) => setProgressForm((p) => ({ ...p, updateTitle: e.target.value }))} placeholder="Milestone title" className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
                </div>
                <textarea rows={2} value={progressForm.updateNote} onChange={(e) => setProgressForm((p) => ({ ...p, updateNote: e.target.value }))} placeholder="Details shown in customer tracker..." className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
                <button type="submit" disabled={savingProgress} className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                  {savingProgress ? 'Updating...' : 'Post Progress Update'}
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'messages' && (
          <div className="space-y-4">
            <div className="max-h-80 overflow-y-auto space-y-3 p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs">
              {(project.messages || []).map((m, i) => {
                const isAdmin = m.senderRole === 'admin';
                return (
                  <div key={m._id || i} className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] rounded-sm p-3 text-sm ${isAdmin ? 'bg-[#0A2540] text-white' : 'bg-white border border-[#CBD5E1]'}`}>
                      <div className={`text-[11px] font-semibold mb-1 ${isAdmin ? 'text-amber-300' : 'text-[#07558F]'}`}>{m.senderName} • {formatDateShort(m.createdAt)}</div>
                      <p className="whitespace-pre-line">{m.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={handleSendMessage} className="flex gap-2">
              <input type="text" value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Write message to customer..." className="flex-1 px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-xs" />
              <button type="submit" disabled={sendingMsg} className="px-5 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1.5">
                <FiSend size={13} /> Send
              </button>
            </form>
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="space-y-4">
            <form onSubmit={handleSaveDoc} className="p-4 bg-[#FAF9F6] border border-[#E2E8F0] rounded-xs flex flex-wrap gap-3 items-end">
              <input type="text" value={docForm.title} onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))} placeholder="Document Name" className="flex-1 min-w-[200px] px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs" />
              <select value={docForm.category} onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))} className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs">
                <option value="quotation">Quotation</option>
                <option value="agreement">Agreement (PDF Only)</option>
                <option value="drawing">Drawing</option>
                <option value="update">Site Photo / Update</option>
              </select>
              <label className="px-3.5 py-2 bg-white border border-[#0A2540] text-[#0A2540] text-xs font-semibold rounded-xs cursor-pointer inline-flex items-center gap-1.5">
                {uploadingDoc ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                <span>
                  {docForm.url
                    ? 'File Uploaded'
                    : docForm.category === 'agreement'
                      ? 'Upload PDF Only'
                      : 'Upload File'}
                </span>
                <input
                  type="file"
                  accept={docForm.category === 'agreement' ? 'application/pdf,.pdf' : '.pdf,image/jpeg,image/png,image/webp'}
                  onChange={handleDocUpload}
                  className="hidden"
                />
              </label>
              <button type="submit" disabled={savingDoc || !docForm.url} className="px-4 py-2 bg-[#0A2540] disabled:opacity-50 text-white text-xs font-semibold rounded-xs">
                Save Document
              </button>
            </form>

            {(project.documents || []).map((doc, i) => (
              <div key={doc._id || i} className="p-3 border border-[#E2E8F0] rounded-xs flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-[#0A2540]">{doc.title}</div>
                  <div className="text-xs text-[#64748B] capitalize">{doc.category} • {doc.uploadedByName}</div>
                </div>
                <a href={doc.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 bg-[#0A2540] text-white text-xs font-semibold rounded-xs inline-flex items-center gap-1">
                  <FiDownload size={13} /> View
                </a>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="space-y-5">
            <form onSubmit={handleCreatePaymentRequest} className="p-4 bg-[#FAF9F6] border border-[#0A2540] rounded-xs space-y-3">
              <div className="text-sm font-bold text-[#0A2540]">Request Payment from Customer (Customer → Neevevara)</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input type="number" min="1" required value={payReqForm.amount} onChange={(e) => setPayReqForm((p) => ({ ...p, amount: e.target.value }))} placeholder="Amount (₹)" className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs" />
                <input type="text" required value={payReqForm.description} onChange={(e) => setPayReqForm((p) => ({ ...p, description: e.target.value }))} placeholder="Milestone description (e.g. Booking Advance)" className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs" />
                <input type="date" value={payReqForm.dueDate} onChange={(e) => setPayReqForm((p) => ({ ...p, dueDate: e.target.value }))} className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-xs" />
              </div>
              <button type="submit" disabled={savingPayReq} className="px-4 py-2 bg-[#0A2540] text-white text-xs font-semibold rounded-xs">
                {savingPayReq ? 'Sending...' : 'Create Payment Request'}
              </button>
            </form>

            <div className="overflow-x-auto border border-[#E2E8F0] rounded-xs">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Description</th>
                    <th className="p-3">Method &amp; UTR</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Verify / Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(payments || []).map((pay) => (
                    <tr key={pay._id}>
                      <td className="p-3 whitespace-nowrap">{formatDateShort(pay.paymentDate || pay.createdAt)}</td>
                      <td className="p-3">{pay.description}</td>
                      <td className="p-3">{pay.paymentMethod} {pay.transactionRef && `• ${pay.transactionRef}`}</td>
                      <td className="p-3 font-bold text-[#0A2540]">{formatInr(pay.amount)}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${getPortalStatusMeta(pay.status).classes}`}>
                          {getPortalStatusMeta(pay.status).label}
                        </span>
                      </td>
                      <td className="p-3 space-x-2">
                        {pay.receiptUrl && (
                          <a href={pay.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-[#07558F] font-semibold hover:underline">
                            View Slip
                          </a>
                        )}
                        {pay.status === 'pending-verification' && (
                          <>
                            <button type="button" onClick={() => handleVerifyPayment(pay._id, 'verified')} className="px-2.5 py-1 bg-emerald-700 text-white text-xs font-semibold rounded-xs">
                              Verify
                            </button>
                            <button type="button" onClick={() => handleVerifyPayment(pay._id, 'rejected')} className="px-2.5 py-1 bg-red-50 border border-red-300 text-red-700 text-xs font-semibold rounded-xs">
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminCustomerProjectDetail;
