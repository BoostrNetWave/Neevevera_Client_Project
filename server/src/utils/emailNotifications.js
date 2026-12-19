import sendEmail from './mailer.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getAdminEmail() {
  return (
    process.env.ADMIN_EMAIL ||
    process.env.NODEMAILER_USER ||
    process.env.SMTP_USER ||
    process.env.EMAIL_USER ||
    ''
  ).trim();
}

export function getClientUrl() {
  return (process.env.CLIENT_URL || 'https://www.neevevara.com').trim().replace(/\/+$/, '');
}

function wrapLayout(title, bodyHtml) {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 620px; margin: 0 auto; color: #111822; border: 1px solid #E5E3DC; border-radius: 6px; overflow: hidden;">
      <div style="background-color: #07558F; color: #ffffff; padding: 16px 24px;">
        <div style="font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; opacity: 0.85;">Neevevara Private Limited</div>
        <h2 style="margin: 4px 0 0 0; font-size: 18px; font-weight: 700;">${escapeHtml(title)}</h2>
      </div>
      <div style="padding: 24px; background-color: #ffffff; font-size: 14px; line-height: 1.6;">
        ${bodyHtml}
      </div>
      <div style="background-color: #FAF9F6; border-top: 1px solid #E5E3DC; padding: 14px 24px; font-size: 12px; color: #6B6B67;">
        Neevevara Private Limited &bull; 2nd Floor, Snowdrop Building, Plot No. 4, Jharpada, Cuttack Road, Bhubaneswar – 751006<br/>
        Ph: +91 8596911655, 0674-4110763 &bull; <a href="${getClientUrl()}" style="color: #07558F;">www.neevevara.com</a>
      </div>
    </div>
  `;
}

function dispatchNonBlocking(promise, label) {
  return Promise.resolve(promise).catch((err) => {
    console.error(`[EmailNotification:${label}]`, err.message);
  });
}

// ── 1. Enquiries & DSR Quotations ────────────────────────────────────────────
export function notifyEnquirySubmitted(enquiry) {
  const adminTo = getAdminEmail();
  const baseUrl = getClientUrl();
  const tasks = [];

  if (adminTo) {
    tasks.push(
      sendEmail({
        to: adminTo,
        replyTo: enquiry.email,
        subject: `[${(enquiry.type || 'enquiry').toUpperCase()}] New Lead — ${enquiry.name}`,
        text: `New ${enquiry.type || 'enquiry'} from ${enquiry.name} (${enquiry.email}, ${enquiry.phone}). Scope: ${enquiry.projectScope || 'N/A'}`,
        html: wrapLayout('New Client Enquiry Received', `
          <table border="0" cellpadding="6" style="width: 100%; border-collapse: collapse;">
            <tr><td style="color:#6B6B67;width:140px;"><strong>Type:</strong></td><td>${escapeHtml(enquiry.type || 'contact')}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Name:</strong></td><td>${escapeHtml(enquiry.name)}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Email:</strong></td><td>${escapeHtml(enquiry.email)}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Phone:</strong></td><td>${escapeHtml(enquiry.phone)}</td></tr>
            ${enquiry.pinCode ? `<tr><td style="color:#6B6B67;"><strong>PIN Code:</strong></td><td>${escapeHtml(enquiry.pinCode)}</td></tr>` : ''}
            ${enquiry.serviceCategory ? `<tr><td style="color:#6B6B67;"><strong>Category:</strong></td><td>${escapeHtml(enquiry.serviceCategory)}</td></tr>` : ''}
            ${enquiry.referralCodeUsed ? `<tr><td style="color:#6B6B67;"><strong>Referral Code:</strong></td><td>${escapeHtml(enquiry.referralCodeUsed)}</td></tr>` : ''}
            <tr><td style="color:#6B6B67;vertical-align:top;"><strong>Scope:</strong></td><td>${escapeHtml(enquiry.projectScope || 'N/A')}</td></tr>
          </table>
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/enquiries" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Review in Admin CMS</a></p>
        `),
      })
    );
  }

  if (enquiry.email) {
    tasks.push(
      sendEmail({
        to: enquiry.email,
        subject: 'We received your enquiry | Neevevara Private Limited',
        text: `Dear ${enquiry.name},\n\nThank you for contacting Neevevara Private Limited. Our engineering desk has received your enquiry (Ref: ${enquiry._id}) and will respond within 24 working hours.\n\nRegards,\nNeevevara Private Limited\n+91 8596911655`,
        html: wrapLayout('Enquiry Received', `
          <p>Dear ${escapeHtml(enquiry.name)},</p>
          <p>Thank you for reaching out to <strong>Neevevara Private Limited</strong>. Your submission has been logged with our central engineering and estimating desk.</p>
          <p><strong>Reference ID:</strong> ${escapeHtml(enquiry._id)}</p>
          <p>Our team will review your requirements and get back to you within <strong>24 working hours</strong>. For urgent assistance, call us at <strong>+91 8596911655</strong>.</p>
        `),
      })
    );
  }

  return dispatchNonBlocking(Promise.all(tasks), 'Enquiry');
}

// ── 2. Career Applications ───────────────────────────────────────────────────
export function notifyCareerApplication({ job, application }) {
  const adminTo = getAdminEmail();
  const baseUrl = getClientUrl();
  const tasks = [];

  if (adminTo) {
    tasks.push(
      sendEmail({
        to: adminTo,
        replyTo: application.email,
        subject: `[CAREERS] New Application: ${job.title} — ${application.name}`,
        text: `New application for ${job.title} from ${application.name} (${application.email}, ${application.phone}). Resume: ${application.resumeUrl || 'N/A'}`,
        html: wrapLayout(`New Application: ${job.title}`, `
          <p><strong>Candidate:</strong> ${escapeHtml(application.name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(application.email)}</p>
          <p><strong>Phone:</strong> ${escapeHtml(application.phone)}</p>
          ${application.resumeUrl ? `<p><strong>Resume:</strong> <a href="${escapeHtml(application.resumeUrl)}">View Uploaded Document</a></p>` : ''}
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/applications" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Open Applications</a></p>
        `),
      })
    );
  }

  if (application.email) {
    tasks.push(
      sendEmail({
        to: application.email,
        subject: `Application Received — ${job.title} | Neevevara Private Limited`,
        text: `Dear ${application.name},\n\nThank you for applying for "${job.title}" at Neevevara Private Limited. Our HR & Technical Evaluation Cell will review your credentials and contact shortlisted candidates.\n\nRegards,\nNeevevara HR Desk`,
        html: wrapLayout('Career Application Received', `
          <p>Dear ${escapeHtml(application.name)},</p>
          <p>Thank you for applying for <strong>${escapeHtml(job.title)}</strong> at Neevevara Private Limited.</p>
          <p>Our HR &amp; Technical Evaluation Cell will review your credentials and contact shortlisted candidates.</p>
        `),
      })
    );
  }

  return dispatchNonBlocking(Promise.all(tasks), 'CareerApplication');
}

// ── 3. Vendor / Freelancer Enrolment ─────────────────────────────────────────
export function notifyVendorRegistered(vendor) {
  const adminTo = getAdminEmail();
  const baseUrl = getClientUrl();
  const tasks = [];
  const label = vendor.applicantType === 'freelancer' ? 'Freelancer / Technical Professional' : 'Vendor / Contractor';

  if (adminTo) {
    tasks.push(
      sendEmail({
        to: adminTo,
        replyTo: vendor.email,
        subject: `[PROCUREMENT] New ${label} Enrolment — ${vendor.companyName || vendor.contactPerson}`,
        text: `New ${label} registration: ${vendor.companyName || vendor.contactPerson} (${vendor.email}, ${vendor.phone}).`,
        html: wrapLayout(`New ${label} Enrolment`, `
          <p><strong>Applicant / Firm:</strong> ${escapeHtml(vendor.companyName || vendor.contactPerson)}</p>
          <p><strong>Contact Person:</strong> ${escapeHtml(vendor.contactPerson)}</p>
          <p><strong>Email:</strong> ${escapeHtml(vendor.email)}</p>
          <p><strong>Phone:</strong> ${escapeHtml(vendor.phone)}</p>
          ${vendor.tradeCategory ? `<p><strong>Category:</strong> ${escapeHtml(vendor.tradeCategory)}</p>` : ''}
          ${Array.isArray(vendor.disciplines) && vendor.disciplines.length > 0 ? `<p><strong>Services:</strong> ${escapeHtml(vendor.disciplines.map((d) => d.name).join(', '))}</p>` : ''}
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/vendors" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Review in Admin CMS</a></p>
        `),
      })
    );
  }

  if (vendor.email) {
    tasks.push(
      sendEmail({
        to: vendor.email,
        subject: 'Registration Received | Neevevara Procurement Desk',
        text: `Dear ${vendor.contactPerson || vendor.companyName},\n\nWe have received your ${label} empanelment registration. Our procurement desk will review your submission within 2-3 business days.\n\nRegards,\nNeevevara Procurement Desk`,
        html: wrapLayout('Empanelment Registration Received', `
          <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
          <p>Thank you for registering with Neevevara Private Limited as a <strong>${escapeHtml(label)}</strong>.</p>
          <p>Our procurement desk will review your details and statutory documents within <strong>2–3 business days</strong>.</p>
        `),
      })
    );
  }

  return dispatchNonBlocking(Promise.all(tasks), 'VendorRegistered');
}

export function notifyVendorStatusChanged(vendor) {
  if (!vendor?.email || !['approved', 'rejected', 'changes-requested'].includes(vendor.status)) return Promise.resolve();
  const isApproved = vendor.status === 'approved';
  const statusLabel = vendor.status.replace(/-/g, ' ').toUpperCase();
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `Empanelment Application ${isApproved ? 'Approved' : 'Update'} | Neevevara Private Limited`,
      text: `Dear ${vendor.contactPerson || vendor.companyName},\n\nYour vendor/freelancer empanelment status has been updated to: ${statusLabel}.${vendor.adminNotes ? `\nNotes: ${vendor.adminNotes}` : ''}\n\nRegards,\nNeevevara Procurement Desk`,
      html: wrapLayout(`Empanelment ${isApproved ? 'Approved' : 'Status Update'}`, `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p>Your registration status with Neevevara Private Limited has been updated to: <strong>${escapeHtml(statusLabel)}</strong>.</p>
        ${vendor.adminNotes ? `<p><strong>Notes:</strong> ${escapeHtml(vendor.adminNotes)}</p>` : ''}
      `),
    }),
    'VendorStatus'
  );
}

// ── 4. Researcher R&D Applications ───────────────────────────────────────────
export function notifyResearcherRegistered(researcher) {
  const adminTo = getAdminEmail();
  const baseUrl = getClientUrl();
  const tasks = [];

  if (adminTo) {
    tasks.push(
      sendEmail({
        to: adminTo,
        replyTo: researcher.email,
        subject: `[R&D] New Researcher Application — ${researcher.name}`,
        text: `New R&D researcher application from ${researcher.name} (${researcher.institution}).`,
        html: wrapLayout('New R&D Researcher Application', `
          <p><strong>Name:</strong> ${escapeHtml(researcher.name)}</p>
          <p><strong>Institution:</strong> ${escapeHtml(researcher.institution)}</p>
          <p><strong>Qualification:</strong> ${escapeHtml(researcher.highestQualification)}</p>
          <p><strong>Email:</strong> ${escapeHtml(researcher.email)} | <strong>Phone:</strong> ${escapeHtml(researcher.phone)}</p>
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/researchers" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Review in Admin CMS</a></p>
        `),
      })
    );
  }

  if (researcher.email) {
    tasks.push(
      sendEmail({
        to: researcher.email,
        subject: 'R&D Collaboration Registration Received | Neevevara Private Limited',
        text: `Dear ${researcher.name},\n\nThank you for applying to collaborate with Neevevara R&D. Our technical committee will review your profile within 3 business days.\n\nRegards,\nNeevevara R&D Division`,
        html: wrapLayout('R&D Registration Received', `
          <p>Dear ${escapeHtml(researcher.name)},</p>
          <p>We have received your civil engineering R&amp;D collaboration application. Our technical committee will review your profile within <strong>3 business days</strong>.</p>
        `),
      })
    );
  }

  return dispatchNonBlocking(Promise.all(tasks), 'ResearcherRegistered');
}

export function notifyResearcherStatusChanged(researcher) {
  if (!researcher?.email || !['approved', 'rejected'].includes(researcher.status)) return Promise.resolve();
  const isApproved = researcher.status === 'approved';
  return dispatchNonBlocking(
    sendEmail({
      to: researcher.email,
      subject: `R&D Application ${isApproved ? 'Approved' : 'Update'} | Neevevara Private Limited`,
      text: `Dear ${researcher.name},\n\nYour Neevevara R&D application status has been updated to: ${researcher.status.toUpperCase()}.${researcher.adminNotes ? `\nNotes: ${researcher.adminNotes}` : ''}`,
      html: wrapLayout(`R&D Application ${isApproved ? 'Approved' : 'Status Update'}`, `
        <p>Dear ${escapeHtml(researcher.name)},</p>
        <p>Your Neevevara R&amp;D collaboration status is now: <strong>${escapeHtml(researcher.status.toUpperCase())}</strong>.</p>
        ${researcher.adminNotes ? `<p><strong>Committee Notes:</strong> ${escapeHtml(researcher.adminNotes)}</p>` : ''}
      `),
    }),
    'ResearcherStatus'
  );
}

// ── 5. Newsletter & CMS Publishing ───────────────────────────────────────────
export function notifyNewsletterSubscribed(email, name) {
  if (!email) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: email,
      subject: 'Subscribed to Neevevara Engineering Dispatch',
      text: `Hello${name ? ` ${name}` : ''},\n\nYou are now subscribed to Neevevara Private Limited technical briefs and field updates.\nVisit: ${baseUrl}/insights`,
      html: wrapLayout('Newsletter Subscription Confirmed', `
        <p>Hello${name ? ` ${escapeHtml(name)}` : ''},</p>
        <p>You are subscribed to <strong>Neevevara Private Limited</strong> technical engineering dispatches, rate updates, and project notes.</p>
        <p><a href="${baseUrl}/insights" style="color:#07558F;font-weight:bold;">Browse Engineering Insights &rarr;</a></p>
      `),
    }),
    'NewsletterSubscribed'
  );
}

export function notifyBlogPublished(blog, subscriberEmails = []) {
  if (!blog?.isPublished) return Promise.resolve();
  const recipients = Array.from(new Set(subscriberEmails.filter(Boolean)));
  const adminTo = getAdminEmail();
  if (recipients.length === 0 && !adminTo) return Promise.resolve();

  const url = `${getClientUrl()}/insights/${encodeURIComponent(blog.slug)}`;
  return dispatchNonBlocking(
    sendEmail({
      to: adminTo || recipients[0],
      bcc: recipients.length > 0 ? recipients : undefined,
      subject: `New Engineering Insight: ${blog.title} | Neevevara`,
      text: `${blog.title}\n\n${blog.excerpt || 'Read our latest technical dispatch.'}\n\nRead here: ${url}`,
      html: wrapLayout('New Technical Insight Published', `
        <h3 style="margin-top:0;color:#111822;">${escapeHtml(blog.title)}</h3>
        ${blog.excerpt ? `<p>${escapeHtml(blog.excerpt)}</p>` : ''}
        <p style="margin-top:16px;"><a href="${url}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Read Article</a></p>
      `),
    }),
    'BlogPublished'
  );
}

export function notifyServiceCreated(service) {
  const adminTo = getAdminEmail();
  if (!adminTo) return Promise.resolve();
  const url = `${getClientUrl()}/services/${encodeURIComponent(service.slug)}`;
  return dispatchNonBlocking(
    sendEmail({
      to: adminTo,
      subject: `[CMS] New Service Vertical Added: ${service.title}`,
      text: `Service created: ${service.title}. View: ${url}`,
      html: wrapLayout('CMS Service Added', `
        <p>A new engineering service vertical has been created in CMS: <strong>${escapeHtml(service.title)}</strong>.</p>
        <p><a href="${url}" style="color:#07558F;font-weight:bold;">View Service Page &rarr;</a></p>
      `),
    }),
    'ServiceCreated'
  );
}

// ── 6. Marketing Partner Notifications ───────────────────────────────────────
export function notifyPartnerVerifiedToAdmin(partner) {
  const adminTo = getAdminEmail();
  if (!adminTo) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: adminTo,
      subject: `[PARTNER] Email Verified — Ready for Review: ${partner.name}`,
      text: `Marketing Partner ${partner.name} (${partner.email}, ${partner.phone}, ${partner.city}) verified their email and is awaiting admin approval.`,
      html: wrapLayout('Partner Application Ready for Review', `
        <p><strong>Name:</strong> ${escapeHtml(partner.name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(partner.email)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(partner.phone)}</p>
        <p><strong>City / PIN:</strong> ${escapeHtml(partner.city)} (${escapeHtml(partner.pin)})</p>
        <p style="margin-top:16px;"><a href="${baseUrl}/admin/marketing-partners" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Review Partner</a></p>
      `),
    }),
    'PartnerVerifiedAdmin'
  );
}

export function notifyPartnerDecision(partner, action, reason) {
  if (!partner?.email) return Promise.resolve();
  const label = action === 'reject' ? 'Application Update' : 'Account Suspended';
  return dispatchNonBlocking(
    sendEmail({
      to: partner.email,
      subject: `Marketing Partner ${label} | Neevevara Private Limited`,
      text: `Hello ${partner.name},\n\nYour Neevevara Marketing Partner status has been updated (${action}).\nReason: ${reason}\n\nRegards,\nNeevevara Directorate`,
      html: wrapLayout(`Marketing Partner ${label}`, `
        <p>Dear ${escapeHtml(partner.name)},</p>
        <p>Your Neevevara Marketing Partner account status has been updated (${escapeHtml(action)}).</p>
        <p><strong>Details:</strong> ${escapeHtml(reason)}</p>
      `),
    }),
    'PartnerDecision'
  );
}

// ── 7. Site Inspection Lifecycle Emails ──────────────────────────────────────
export function notifyInspectionConfirmed(booking, paymentId) {
  if (!booking?.customerEmail) return Promise.resolve();
  const visitDate = new Date(booking.visitStartTime).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'short',
  });
  return dispatchNonBlocking(
    sendEmail({
      to: booking.customerEmail,
      subject: `Booking Confirmed — ${booking.bookingRef} | Neevevara Pvt. Ltd.`,
      html: wrapLayout('Site Inspection Confirmed', `
        <p>Dear ${escapeHtml(booking.customerName)},</p>
        <p>Your site inspection has been <strong>confirmed</strong>.</p>
        <table border="0" cellpadding="5">
          <tr><td><strong>Booking Ref:</strong></td><td>${escapeHtml(booking.bookingRef)}</td></tr>
          <tr><td><strong>Visit Date:</strong></td><td>${escapeHtml(visitDate)} (IST)</td></tr>
          <tr><td><strong>Site:</strong></td><td>${escapeHtml(booking.siteAddress)}</td></tr>
          <tr><td><strong>Token Paid:</strong></td><td>₹${escapeHtml(booking.amountPaise / 100)} ${escapeHtml(booking.currency)}</td></tr>
          ${paymentId ? `<tr><td><strong>Payment Ref:</strong></td><td>${escapeHtml(paymentId)}</td></tr>` : ''}
        </table>
        <p>Our engineering team will contact you before the visit. Please keep this reference handy.</p>
      `),
    }),
    'InspectionConfirmed'
  );
}

export function notifyInspectionUpdate(booking, { heading, summary, reason }) {
  if (!booking?.customerEmail) return Promise.resolve();
  const visitDate = booking.visitStartTime
    ? new Date(booking.visitStartTime).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'full',
        timeStyle: 'short',
      })
    : '';
  return dispatchNonBlocking(
    sendEmail({
      to: booking.customerEmail,
      subject: `${heading} — ${booking.bookingRef} | Neevevara Pvt. Ltd.`,
      html: wrapLayout(heading, `
        <p>Dear ${escapeHtml(booking.customerName)},</p>
        <p>${escapeHtml(summary)}</p>
        <p><strong>Booking Ref:</strong> ${escapeHtml(booking.bookingRef)}${visitDate ? `<br/><strong>Visit Date:</strong> ${escapeHtml(visitDate)} (IST)` : ''}</p>
        ${reason ? `<p><strong>Notes:</strong> ${escapeHtml(reason)}</p>` : ''}
      `),
    }),
    'InspectionUpdate'
  );
}

// ── 8. Vendor Tender & Payment Notifications ─────────────────────────────────
export function notifyVendorTenderSelected({ vendor, tender, project }) {
  if (!vendor?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `Tender Awarded: ${tender.title} (${project.projectCode}) | Neevevara Pvt. Ltd.`,
      html: wrapLayout('Congratulations — Quotation Selected', `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p>Your quotation for <strong>${escapeHtml(tender.title)}</strong> (${escapeHtml(tender.tenderRef)}) has been <strong>selected</strong>.</p>
        <table border="0" cellpadding="6" style="width:100%;border-collapse:collapse;">
          <tr><td style="color:#6B6B67;width:150px;"><strong>Project Code:</strong></td><td>${escapeHtml(project.projectCode)}</td></tr>
          <tr><td style="color:#6B6B67;"><strong>Location:</strong></td><td>${escapeHtml(tender.location)}</td></tr>
          <tr><td style="color:#6B6B67;"><strong>Agreed Amount:</strong></td><td>₹${Number(project.agreedAmount || 0).toLocaleString('en-IN')}</td></tr>
        </table>
        <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Open Project Workspace</a></p>
      `),
    }),
    'VendorTenderSelected'
  );
}

export function notifyVendorPaymentRecorded({ vendor, project, payment }) {
  if (!vendor?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `Payment Recorded: ₹${Number(payment.amount || 0).toLocaleString('en-IN')} (${payment.paymentRef}) | Neevevara`,
      html: wrapLayout('Vendor Payment Recorded', `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p>Neevevara Private Limited has recorded a payment for <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.projectCode)}).</p>
        <table border="0" cellpadding="6" style="width:100%;border-collapse:collapse;">
          <tr><td style="color:#6B6B67;width:150px;"><strong>Payment Ref:</strong></td><td>${escapeHtml(payment.paymentRef)}</td></tr>
          <tr><td style="color:#6B6B67;"><strong>Amount:</strong></td><td>₹${Number(payment.amount || 0).toLocaleString('en-IN')}</td></tr>
          <tr><td style="color:#6B6B67;"><strong>Method:</strong></td><td>${escapeHtml(payment.paymentMethod)}</td></tr>
          ${payment.transactionRef ? `<tr><td style="color:#6B6B67;"><strong>UTR / Ref:</strong></td><td>${escapeHtml(payment.transactionRef)}</td></tr>` : ''}
          <tr><td style="color:#6B6B67;"><strong>Description:</strong></td><td>${escapeHtml(payment.description)}</td></tr>
        </table>
        <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View Payment Receipt</a></p>
      `),
    }),
    'VendorPaymentRecorded'
  );
}

// ── 9. Customer Portal Notifications ─────────────────────────────────────────
export function notifyCustomerQuotationSent({ customer, project }) {
  if (!customer?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: customer.email,
      subject: `Quotation Ready: ${project.title} (${project.orderCode}) | Neevevara Pvt. Ltd.`,
      html: wrapLayout('Project Quotation Ready for Review', `
        <p>Dear ${escapeHtml(customer.fullName)},</p>
        <p>Our engineering team has reviewed your request <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.orderCode)}) and shared a quotation.</p>
        <table border="0" cellpadding="6" style="width:100%;border-collapse:collapse;">
          ${project.quotedAmount ? `<tr><td style="color:#6B6B67;width:150px;"><strong>Quoted Amount:</strong></td><td>₹${Number(project.quotedAmount).toLocaleString('en-IN')}</td></tr>` : ''}
          ${project.estimatedDuration ? `<tr><td style="color:#6B6B67;"><strong>Est. Duration:</strong></td><td>${escapeHtml(project.estimatedDuration)}</td></tr>` : ''}
        </table>
        <p style="margin-top:16px;"><a href="${baseUrl}/customer/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Review & Confirm Project</a></p>
      `),
    }),
    'CustomerQuotationSent'
  );
}

export function notifyCustomerPaymentStatus({ customer, project, payment }) {
  if (!customer?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: customer.email,
      subject: `Payment ${payment.status === 'verified' ? 'Verified' : 'Update'}: ${payment.paymentRef} | Neevevara`,
      html: wrapLayout('Customer Payment Status Update', `
        <p>Dear ${escapeHtml(customer.fullName)},</p>
        <p>Your payment record <strong>${escapeHtml(payment.paymentRef)}</strong> for <strong>${escapeHtml(project.title)}</strong> is now <strong>${escapeHtml(payment.status)}</strong>.</p>
        <p><strong>Amount:</strong> ₹${Number(payment.amount || 0).toLocaleString('en-IN')}</p>
        ${payment.adminNote ? `<p><strong>Admin Note:</strong> ${escapeHtml(payment.adminNote)}</p>` : ''}
        <p style="margin-top:16px;"><a href="${baseUrl}/customer/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View in Customer Portal</a></p>
      `),
    }),
    'CustomerPaymentStatus'
  );
}

// ── 10. Extended Vendor & Tender CRM Lifecycle Emails ────────────────────────
export function notifyVendorProfileEditSubmittedToAdmin(vendor, changedKeys = [], note = '') {
  const adminTo = getAdminEmail();
  if (!adminTo || !vendor) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: adminTo,
      replyTo: vendor.email,
      subject: `[VENDOR APPROVAL] Profile Edits Pending — ${vendor.companyName || vendor.contactPerson}`,
      text: `${vendor.contactPerson || vendor.companyName} (${vendor.email}) submitted profile changes for approval: ${changedKeys.join(', ')}.`,
      html: wrapLayout('Vendor Profile Edits Pending Approval', `
        <p><strong>Vendor:</strong> ${escapeHtml(vendor.companyName || vendor.contactPerson)} (${escapeHtml(vendor.contactPerson)})</p>
        <p><strong>Email:</strong> ${escapeHtml(vendor.email)}</p>
        <p><strong>Changed Fields:</strong> ${escapeHtml(changedKeys.join(', '))}</p>
        ${note ? `<p><strong>Vendor Note:</strong> ${escapeHtml(note)}</p>` : ''}
        <p style="margin-top:16px;"><a href="${baseUrl}/admin/vendors" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Review in Admin Console</a></p>
      `),
    }),
    'VendorProfileEditAdmin'
  );
}

export function notifyVendorServicesAddedToAdmin(vendor, addedNames = []) {
  const adminTo = getAdminEmail();
  if (!adminTo || !vendor || addedNames.length === 0) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: adminTo,
      replyTo: vendor.email,
      subject: `[VENDOR SERVICE REQUEST] ${vendor.companyName || vendor.contactPerson} added ${addedNames.length} service(s)`,
      text: `${vendor.contactPerson} requested approval for additional services: ${addedNames.join(', ')}.`,
      html: wrapLayout('New Vendor Service Approval Request', `
        <p><strong>Vendor:</strong> ${escapeHtml(vendor.companyName || vendor.contactPerson)} (${escapeHtml(vendor.contactPerson)})</p>
        <p><strong>Email:</strong> ${escapeHtml(vendor.email)}</p>
        <p><strong>Requested Services:</strong> ${escapeHtml(addedNames.join(', '))}</p>
        <p style="margin-top:16px;"><a href="${baseUrl}/admin/vendors" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Approve or Review Services</a></p>
      `),
    }),
    'VendorServicesAddedAdmin'
  );
}

export function notifyVendorChangesReviewed(vendor, decision, changedFields = [], note = '') {
  if (!vendor?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  const approved = decision === 'approve';
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `Profile Changes ${approved ? 'Approved' : 'Update Required'} | Neevevara Vendor Portal`,
      text: `Dear ${vendor.contactPerson || vendor.companyName},\n\nYour requested profile changes (${changedFields.join(', ')}) have been ${approved ? 'approved' : 'rejected'}.${note ? `\nNotes: ${note}` : ''}`,
      html: wrapLayout(`Profile Edit Request ${approved ? 'Approved' : 'Returned'}`, `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p>Your submitted profile changes (<strong>${escapeHtml(changedFields.join(', '))}</strong>) have been <strong>${approved ? 'Approved' : 'Returned for Review'}</strong>.</p>
        ${note ? `<p><strong>Admin Note:</strong> ${escapeHtml(note)}</p>` : ''}
        <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Open Vendor Portal</a></p>
      `),
    }),
    'VendorChangesReviewed'
  );
}

export function notifyVendorDisciplineDecision(vendor, disciplineName, status, note = '') {
  if (!vendor?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  const label = String(status || '').replace(/-/g, ' ').toUpperCase();
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `Service Status Updated: ${disciplineName} (${label}) | Neevevara`,
      text: `Dear ${vendor.contactPerson || vendor.companyName},\n\nYour service discipline "${disciplineName}" status is now: ${label}.${note ? `\nNote: ${note}` : ''}`,
      html: wrapLayout('Vendor Service Status Update', `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p>The status of your service discipline <strong>${escapeHtml(disciplineName)}</strong> is now: <strong>${escapeHtml(label)}</strong>.</p>
        ${note ? `<p><strong>Admin Note:</strong> ${escapeHtml(note)}</p>` : ''}
        <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View Your Services</a></p>
      `),
    }),
    'VendorDisciplineDecision'
  );
}

export function notifyTenderPublishedToVendors({ tender, vendors = [] }) {
  if (!tender || !Array.isArray(vendors) || vendors.length === 0) return Promise.resolve();
  const baseUrl = getClientUrl();
  const deadlineText = tender.deadline
    ? new Date(tender.deadline).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'See portal';

  const tasks = vendors
    .filter((v) => v?.email)
    .map((v) =>
      sendEmail({
        to: v.email,
        subject: `New Tender Available: ${tender.title} (${tender.tenderRef}) | Neevevara`,
        text: `Dear ${v.contactPerson || v.companyName},\n\nA new project tender "${tender.title}" (${tender.tenderRef}) at ${tender.location} is open for your quotation. Deadline: ${deadlineText}.\nView & apply: ${baseUrl}/vendors/dashboard`,
        html: wrapLayout('New Work Tender Open for Quotation', `
          <p>Dear ${escapeHtml(v.contactPerson || v.companyName)},</p>
          <p>A new work tender matching your approved profile has been published by <strong>Neevevara Private Limited</strong>.</p>
          <table border="0" cellpadding="6" style="width:100%;border-collapse:collapse;">
            <tr><td style="color:#6B6B67;width:150px;"><strong>Tender Ref:</strong></td><td>${escapeHtml(tender.tenderRef)}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Title:</strong></td><td>${escapeHtml(tender.title)}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Location:</strong></td><td>${escapeHtml(tender.location)}</td></tr>
            ${tender.projectArea ? `<tr><td style="color:#6B6B67;"><strong>Area / Scope:</strong></td><td>${escapeHtml(tender.projectArea)}</td></tr>` : ''}
            <tr><td style="color:#6B6B67;"><strong>Deadline:</strong></td><td>${escapeHtml(deadlineText)}</td></tr>
          </table>
          <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View Tender &amp; Submit Quotation</a></p>
        `),
      })
    );

  return dispatchNonBlocking(Promise.allSettled(tasks), 'TenderPublished');
}

export function notifyTenderApplicationSubmitted({ tender, vendor, application }) {
  const adminTo = getAdminEmail();
  const baseUrl = getClientUrl();
  const tasks = [];

  if (adminTo) {
    tasks.push(
      sendEmail({
        to: adminTo,
        replyTo: vendor?.email,
        subject: `[TENDER QUOTATION] ${tender.tenderRef} — ₹${Number(application.quotationAmount || 0).toLocaleString('en-IN')} by ${vendor?.companyName || vendor?.contactPerson}`,
        text: `New quotation submitted for ${tender.title} (${tender.tenderRef}) by ${vendor?.contactPerson} (${vendor?.email}): ₹${application.quotationAmount}, Est. time: ${application.completionTime}.`,
        html: wrapLayout('New Vendor Quotation Submitted', `
          <p><strong>Tender:</strong> ${escapeHtml(tender.title)} (${escapeHtml(tender.tenderRef)})</p>
          <p><strong>Vendor:</strong> ${escapeHtml(vendor?.companyName || vendor?.contactPerson)} (${escapeHtml(vendor?.contactPerson)})</p>
          <p><strong>Quoted Amount:</strong> ₹${Number(application.quotationAmount || 0).toLocaleString('en-IN')}</p>
          <p><strong>Completion Time:</strong> ${escapeHtml(application.completionTime)}</p>
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/tenders/${tender._id}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Compare Quotations</a></p>
        `),
      })
    );
  }

  if (vendor?.email) {
    tasks.push(
      sendEmail({
        to: vendor.email,
        subject: `Quotation Submitted: ${tender.title} (${tender.tenderRef}) | Neevevara`,
        html: wrapLayout('Quotation Submission Confirmed', `
          <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
          <p>We have received your quotation for <strong>${escapeHtml(tender.title)}</strong> (${escapeHtml(tender.tenderRef)}).</p>
          <p><strong>Quoted Amount:</strong> ₹${Number(application.quotationAmount || 0).toLocaleString('en-IN')} &bull; <strong>Est. Time:</strong> ${escapeHtml(application.completionTime)}</p>
          <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Track Application Status</a></p>
        `),
      })
    );
  }

  return dispatchNonBlocking(Promise.allSettled(tasks), 'TenderApplicationSubmitted');
}

export function notifyTenderApplicationStatus({ tender, vendor, application }) {
  if (!vendor?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  const statusLabel = String(application.status || '').replace(/-/g, ' ').toUpperCase();
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `Tender Application ${statusLabel}: ${tender.title} (${tender.tenderRef})`,
      text: `Dear ${vendor.contactPerson || vendor.companyName},\n\nYour quotation status for ${tender.title} (${tender.tenderRef}) is now: ${statusLabel}.${application.adminNote ? `\nNote: ${application.adminNote}` : ''}`,
      html: wrapLayout('Tender Application Status Update', `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p>Your application status for <strong>${escapeHtml(tender.title)}</strong> (${escapeHtml(tender.tenderRef)}) has been updated to: <strong>${escapeHtml(statusLabel)}</strong>.</p>
        ${application.adminNote ? `<p><strong>Admin Note:</strong> ${escapeHtml(application.adminNote)}</p>` : ''}
        <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Open Vendor Portal</a></p>
      `),
    }),
    'TenderApplicationStatus'
  );
}

export function notifyVendorProjectUpdated({ vendor, project, update }) {
  if (!vendor?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  const stageLabel = String(update?.status || project.status || '').replace(/-/g, ' ').toUpperCase();
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `Project Update (${project.projectCode}): ${update?.title || stageLabel} | Neevevara`,
      text: `Dear ${vendor.contactPerson || vendor.companyName},\n\nProject "${project.title}" (${project.projectCode}) stage updated to ${stageLabel}: ${update?.title || ''}\n${update?.note || ''}`,
      html: wrapLayout('Vendor Project Progress Update', `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p>An update has been posted on your project <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.projectCode)}):</p>
        <table border="0" cellpadding="6" style="width:100%;border-collapse:collapse;">
          <tr><td style="color:#6B6B67;width:140px;"><strong>Stage:</strong></td><td>${escapeHtml(stageLabel)}</td></tr>
          <tr><td style="color:#6B6B67;"><strong>Title:</strong></td><td>${escapeHtml(update?.title || stageLabel)}</td></tr>
          ${update?.note ? `<tr><td style="color:#6B6B67;vertical-align:top;"><strong>Details:</strong></td><td>${escapeHtml(update.note)}</td></tr>` : ''}
        </table>
        <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Open Project Workspace</a></p>
      `),
    }),
    'VendorProjectUpdated'
  );
}

export function notifyVendorProjectDocumentAdded({ vendor, project, document, uploadedByRole }) {
  const baseUrl = getClientUrl();
  if (uploadedByRole === 'vendor') {
    const adminTo = getAdminEmail();
    if (!adminTo) return Promise.resolve();
    return dispatchNonBlocking(
      sendEmail({
        to: adminTo,
        replyTo: vendor?.email,
        subject: `[VENDOR DOC] ${project.projectCode}: ${document.title}`,
        html: wrapLayout('Vendor Uploaded Project Document', `
          <p><strong>Project:</strong> ${escapeHtml(project.title)} (${escapeHtml(project.projectCode)})</p>
          <p><strong>Vendor:</strong> ${escapeHtml(vendor?.companyName || vendor?.contactPerson || 'Vendor')}</p>
          <p><strong>Document:</strong> ${escapeHtml(document.title)} (${escapeHtml(document.category)})</p>
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/vendor-projects/${project._id}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View in Project Workspace</a></p>
        `),
      }),
      'VendorDocToAdmin'
    );
  }
  if (!vendor?.email) return Promise.resolve();
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `New Project Document Shared (${project.projectCode}): ${document.title} | Neevevara`,
      html: wrapLayout('New Document / Agreement Shared', `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p>Neevevara uploaded <strong>${escapeHtml(document.title)}</strong> (${escapeHtml(document.category)}) to your project <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.projectCode)}).</p>
        <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Open Agreements &amp; Documents</a></p>
      `),
    }),
    'VendorDocToVendor'
  );
}

export function notifyVendorProjectMessage({ vendor, project, message, senderRole }) {
  const baseUrl = getClientUrl();
  if (senderRole === 'vendor') {
    const adminTo = getAdminEmail();
    if (!adminTo) return Promise.resolve();
    return dispatchNonBlocking(
      sendEmail({
        to: adminTo,
        replyTo: vendor?.email,
        subject: `[VENDOR MESSAGE] ${project.projectCode} — ${vendor?.companyName || vendor?.contactPerson}`,
        html: wrapLayout('New Message from Vendor', `
          <p><strong>Project:</strong> ${escapeHtml(project.title)} (${escapeHtml(project.projectCode)})</p>
          <p><strong>Sender:</strong> ${escapeHtml(message.senderName)}</p>
          ${message.text ? `<div style="background:#FAF9F6;padding:12px;border-left:3px solid #07558F;">${escapeHtml(message.text)}</div>` : '<p><em>Attachment(s) sent.</em></p>'}
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/vendor-projects/${project._id}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Reply in Admin Workspace</a></p>
        `),
      }),
      'VendorMsgToAdmin'
    );
  }
  if (!vendor?.email) return Promise.resolve();
  return dispatchNonBlocking(
    sendEmail({
      to: vendor.email,
      subject: `New Message on ${project.projectCode}: ${project.title} | Neevevara`,
      html: wrapLayout('New Project Message from Neevevara', `
        <p>Dear ${escapeHtml(vendor.contactPerson || vendor.companyName)},</p>
        <p><strong>${escapeHtml(message.senderName)}</strong> sent a message regarding <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.projectCode)}):</p>
        ${message.text ? `<div style="background:#FAF9F6;padding:12px;border-left:3px solid #07558F;">${escapeHtml(message.text)}</div>` : '<p><em>Attachment(s) shared in workspace.</em></p>'}
        <p style="margin-top:16px;"><a href="${baseUrl}/vendors/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View &amp; Reply</a></p>
      `),
    }),
    'VendorMsgToVendor'
  );
}

// ── 11. Extended Customer Project CRM Lifecycle Emails ───────────────────────
export function notifyCustomerProjectCreated({ customer, project }) {
  const adminTo = getAdminEmail();
  const baseUrl = getClientUrl();
  const tasks = [];

  if (adminTo) {
    tasks.push(
      sendEmail({
        to: adminTo,
        replyTo: customer?.email,
        subject: `[NEW CLIENT PROJECT] ${project.orderCode}: ${project.title} — ${customer?.fullName}`,
        text: `New customer project request ${project.orderCode} from ${customer?.fullName} (${customer?.email}, ${project.contactPhone}) at ${project.location}.`,
        html: wrapLayout('New Customer Service / Project Request', `
          <table border="0" cellpadding="6" style="width:100%;border-collapse:collapse;">
            <tr><td style="color:#6B6B67;width:140px;"><strong>Order Code:</strong></td><td>${escapeHtml(project.orderCode)}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Customer:</strong></td><td>${escapeHtml(customer?.fullName)} (${escapeHtml(customer?.email)})</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Phone:</strong></td><td>${escapeHtml(project.contactPhone || customer?.phone)}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Service:</strong></td><td>${escapeHtml(project.serviceName)}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Project:</strong></td><td>${escapeHtml(project.title)}</td></tr>
            <tr><td style="color:#6B6B67;"><strong>Location:</strong></td><td>${escapeHtml(project.location)}</td></tr>
          </table>
          <div style="background:#FAF9F6;padding:12px;border-left:3px solid #07558F;margin-top:12px;">${escapeHtml(project.description)}</div>
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/customer-projects/${project._id}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Review &amp; Prepare Quotation</a></p>
        `),
      })
    );
  }

  if (customer?.email) {
    tasks.push(
      sendEmail({
        to: customer.email,
        subject: `Request Received (${project.orderCode}): ${project.title} | Neevevara`,
        html: wrapLayout('Service Request Received', `
          <p>Dear ${escapeHtml(customer.fullName)},</p>
          <p>Thank you for submitting your project request <strong>${escapeHtml(project.title)}</strong> (Order Ref: <strong>${escapeHtml(project.orderCode)}</strong>).</p>
          <p>Our engineering team is reviewing your scope and will send you a quotation shortly. You will receive email updates for every milestone.</p>
          <p style="margin-top:16px;"><a href="${baseUrl}/customer/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Track Your Request</a></p>
        `),
      })
    );
  }

  return dispatchNonBlocking(Promise.allSettled(tasks), 'CustomerProjectCreated');
}

export function notifyCustomerQuotationConfirmedToAdmin({ customer, project, note = '' }) {
  const adminTo = getAdminEmail();
  if (!adminTo) return Promise.resolve();
  const baseUrl = getClientUrl();
  return dispatchNonBlocking(
    sendEmail({
      to: adminTo,
      replyTo: customer?.email,
      subject: `[PROJECT CONFIRMED] ${project.orderCode}: ${project.title} — ${customer?.fullName}`,
      html: wrapLayout('Customer Confirmed Quotation', `
        <p><strong>${escapeHtml(customer?.fullName)}</strong> has confirmed the quotation for <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.orderCode)}).</p>
        ${project.quotedAmount ? `<p><strong>Confirmed Amount:</strong> ₹${Number(project.quotedAmount).toLocaleString('en-IN')}</p>` : ''}
        ${note ? `<p><strong>Customer Note:</strong> ${escapeHtml(note)}</p>` : ''}
        <p style="margin-top:16px;"><a href="${baseUrl}/admin/customer-projects/${project._id}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Open Project Console</a></p>
      `),
    }),
    'CustomerQuotationConfirmedAdmin'
  );
}

export function notifyCustomerProjectStageUpdated({ customer, project, update }) {
  if (!customer?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  const stageLabel = String(update?.status || project.status || '').replace(/-/g, ' ').toUpperCase();
  return dispatchNonBlocking(
    sendEmail({
      to: customer.email,
      subject: `Project Progress (${project.orderCode}): ${update?.title || stageLabel} | Neevevara`,
      text: `Dear ${customer.fullName},\n\nYour project "${project.title}" (${project.orderCode}) stage is now ${stageLabel}.\n${update?.title ? `Milestone: ${update.title}\n` : ''}${update?.note || ''}\nView tracker: ${baseUrl}/customer/dashboard`,
      html: wrapLayout('Project Progress Update', `
        <p>Dear ${escapeHtml(customer.fullName)},</p>
        <p>There is a new update on your project <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.orderCode)}):</p>
        <table border="0" cellpadding="6" style="width:100%;border-collapse:collapse;">
          <tr><td style="color:#6B6B67;width:140px;"><strong>Progress Stage:</strong></td><td><strong>${escapeHtml(stageLabel)}</strong></td></tr>
          <tr><td style="color:#6B6B67;"><strong>Milestone:</strong></td><td>${escapeHtml(update?.title || stageLabel)}</td></tr>
          ${update?.note ? `<tr><td style="color:#6B6B67;vertical-align:top;"><strong>Details:</strong></td><td>${escapeHtml(update.note)}</td></tr>` : ''}
        </table>
        <p style="margin-top:16px;"><a href="${baseUrl}/customer/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View Live Project Tracker</a></p>
      `),
    }),
    'CustomerProjectStageUpdated'
  );
}

export function notifyCustomerPaymentRequested({ customer, project, paymentRequest }) {
  if (!customer?.email) return Promise.resolve();
  const baseUrl = getClientUrl();
  const dueText = paymentRequest.dueDate
    ? new Date(paymentRequest.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';
  return dispatchNonBlocking(
    sendEmail({
      to: customer.email,
      subject: `Payment Request (${paymentRequest.paymentRef}): ₹${Number(paymentRequest.amount || 0).toLocaleString('en-IN')} | Neevevara`,
      html: wrapLayout('Project Payment Request', `
        <p>Dear ${escapeHtml(customer.fullName)},</p>
        <p>Neevevara Private Limited has raised a payment request for <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.orderCode)}):</p>
        <table border="0" cellpadding="6" style="width:100%;border-collapse:collapse;">
          <tr><td style="color:#6B6B67;width:140px;"><strong>Reference:</strong></td><td>${escapeHtml(paymentRequest.paymentRef)}</td></tr>
          <tr><td style="color:#6B6B67;"><strong>Amount:</strong></td><td><strong>₹${Number(paymentRequest.amount || 0).toLocaleString('en-IN')}</strong></td></tr>
          <tr><td style="color:#6B6B67;"><strong>Description:</strong></td><td>${escapeHtml(paymentRequest.description)}</td></tr>
          ${dueText ? `<tr><td style="color:#6B6B67;"><strong>Due Date:</strong></td><td>${escapeHtml(dueText)}</td></tr>` : ''}
        </table>
        <p style="margin-top:16px;"><a href="${baseUrl}/customer/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Pay Online or Upload Payment Slip</a></p>
      `),
    }),
    'CustomerPaymentRequested'
  );
}

export function notifyCustomerPaymentSubmitted({ customer, project, payment }) {
  const adminTo = getAdminEmail();
  const baseUrl = getClientUrl();
  const tasks = [];

  if (adminTo) {
    tasks.push(
      sendEmail({
        to: adminTo,
        replyTo: customer?.email,
        subject: `[CUSTOMER PAYMENT] ₹${Number(payment.amount || 0).toLocaleString('en-IN')} (${payment.status}) — ${project.orderCode}`,
        html: wrapLayout('Customer Payment Recorded', `
          <p><strong>Project:</strong> ${escapeHtml(project.title)} (${escapeHtml(project.orderCode)})</p>
          <p><strong>Customer:</strong> ${escapeHtml(customer?.fullName)} (${escapeHtml(customer?.email)})</p>
          <p><strong>Payment Ref:</strong> ${escapeHtml(payment.paymentRef)} &bull; <strong>Method:</strong> ${escapeHtml(payment.paymentMethod)}</p>
          <p><strong>Amount:</strong> ₹${Number(payment.amount || 0).toLocaleString('en-IN')} &bull; <strong>Status:</strong> ${escapeHtml(payment.status)}</p>
          ${payment.transactionRef ? `<p><strong>UTR / Txn ID:</strong> ${escapeHtml(payment.transactionRef)}</p>` : ''}
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/customer-projects/${project._id}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Verify Payment in Admin Console</a></p>
        `),
      })
    );
  }

  if (customer?.email) {
    tasks.push(
      sendEmail({
        to: customer.email,
        subject: `Payment ${payment.status === 'verified' ? 'Confirmed' : 'Submitted for Verification'}: ${payment.paymentRef} | Neevevara`,
        html: wrapLayout('Payment Details Recorded', `
          <p>Dear ${escapeHtml(customer.fullName)},</p>
          <p>Your payment of <strong>₹${Number(payment.amount || 0).toLocaleString('en-IN')}</strong> (${escapeHtml(payment.paymentRef)}) for <strong>${escapeHtml(project.title)}</strong> has been recorded with status: <strong>${escapeHtml(payment.status)}</strong>.</p>
          <p style="margin-top:16px;"><a href="${baseUrl}/customer/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View Payment Ledger</a></p>
        `),
      })
    );
  }

  return dispatchNonBlocking(Promise.allSettled(tasks), 'CustomerPaymentSubmitted');
}

export function notifyCustomerDocumentAdded({ customer, project, document, uploadedByRole }) {
  const baseUrl = getClientUrl();
  if (uploadedByRole === 'customer') {
    const adminTo = getAdminEmail();
    if (!adminTo) return Promise.resolve();
    return dispatchNonBlocking(
      sendEmail({
        to: adminTo,
        replyTo: customer?.email,
        subject: `[CLIENT DOCUMENT] ${project.orderCode}: ${document.title}`,
        html: wrapLayout('Customer Uploaded Document / Agreement', `
          <p><strong>Project:</strong> ${escapeHtml(project.title)} (${escapeHtml(project.orderCode)})</p>
          <p><strong>Customer:</strong> ${escapeHtml(customer?.fullName)} (${escapeHtml(customer?.email)})</p>
          <p><strong>Document:</strong> ${escapeHtml(document.title)} (${escapeHtml(document.category)})</p>
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/customer-projects/${project._id}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View Document</a></p>
        `),
      }),
      'CustomerDocToAdmin'
    );
  }
  if (!customer?.email) return Promise.resolve();
  return dispatchNonBlocking(
    sendEmail({
      to: customer.email,
      subject: `New Document Shared (${project.orderCode}): ${document.title} | Neevevara`,
      html: wrapLayout('New Document / Agreement Added', `
        <p>Dear ${escapeHtml(customer.fullName)},</p>
        <p>Neevevara uploaded <strong>${escapeHtml(document.title)}</strong> (${escapeHtml(document.category)}) to your project <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.orderCode)}).</p>
        <p style="margin-top:16px;"><a href="${baseUrl}/customer/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View in Customer Portal</a></p>
      `),
    }),
    'CustomerDocToCustomer'
  );
}

export function notifyCustomerProjectMessage({ customer, project, message, senderRole }) {
  const baseUrl = getClientUrl();
  if (senderRole === 'customer') {
    const adminTo = getAdminEmail();
    if (!adminTo) return Promise.resolve();
    return dispatchNonBlocking(
      sendEmail({
        to: adminTo,
        replyTo: customer?.email,
        subject: `[CLIENT MESSAGE] ${project.orderCode} — ${customer?.fullName}`,
        html: wrapLayout('New Message from Customer', `
          <p><strong>Project:</strong> ${escapeHtml(project.title)} (${escapeHtml(project.orderCode)})</p>
          <p><strong>Customer:</strong> ${escapeHtml(customer?.fullName)} (${escapeHtml(customer?.email)})</p>
          ${message.text ? `<div style="background:#FAF9F6;padding:12px;border-left:3px solid #07558F;">${escapeHtml(message.text)}</div>` : '<p><em>Attachment(s) sent.</em></p>'}
          <p style="margin-top:16px;"><a href="${baseUrl}/admin/customer-projects/${project._id}" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Reply to Customer</a></p>
        `),
      }),
      'CustomerMsgToAdmin'
    );
  }
  if (!customer?.email) return Promise.resolve();
  return dispatchNonBlocking(
    sendEmail({
      to: customer.email,
      subject: `New Message on ${project.orderCode}: ${project.title} | Neevevara`,
      html: wrapLayout('New Message from Neevevara Engineering Team', `
        <p>Dear ${escapeHtml(customer.fullName)},</p>
        <p><strong>${escapeHtml(message.senderName)}</strong> sent a message on your project <strong>${escapeHtml(project.title)}</strong> (${escapeHtml(project.orderCode)}):</p>
        ${message.text ? `<div style="background:#FAF9F6;padding:12px;border-left:3px solid #07558F;">${escapeHtml(message.text)}</div>` : '<p><em>Attachment(s) shared.</em></p>'}
        <p style="margin-top:16px;"><a href="${baseUrl}/customer/dashboard" style="background:#07558F;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">View &amp; Reply</a></p>
      `),
    }),
    'CustomerMsgToCustomer'
  );
}
