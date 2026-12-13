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
        <p>You are subscribed to <strong>Neevevara Private Limited</strong> technical engineering dispatches, DSR updates, and project notes.</p>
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
