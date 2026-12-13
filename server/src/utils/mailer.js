import nodemailer from 'nodemailer';

let cachedKey = null;
let cachedTransporter = null;

function getTransporter() {
  const user = (process.env.NODEMAILER_USER || process.env.SMTP_USER || process.env.EMAIL_USER || '').trim();
  const pass = (process.env.NODEMAILER_PASS || process.env.SMTP_PASS || process.env.EMAIL_PASS || '').trim();

  if (!user || !pass) {
    return null;
  }

  const host = (process.env.SMTP_HOST || '').trim();
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true';
  const service = (process.env.EMAIL_SERVICE || 'gmail').trim();
  const key = JSON.stringify({ host, port, secure, service, user, pass });

  if (cachedTransporter && cachedKey === key) {
    return { transporter: cachedTransporter, user };
  }

  const transportConfig = host
    ? { host, port, secure, auth: { user, pass } }
    : { service, auth: { user, pass } };

  cachedTransporter = nodemailer.createTransport(transportConfig);
  cachedKey = key;
  return { transporter: cachedTransporter, user };
}

const sendEmail = async ({ to, bcc, subject, text, html, attachments, replyTo }) => {
  if (process.env.NODE_ENV === 'test' && process.env.FORCE_TEST_EMAIL !== 'true') {
    return { sent: false, skipped: true };
  }

  if (!to && (!bcc || (Array.isArray(bcc) && bcc.length === 0))) {
    return { sent: false, skipped: true, error: 'No recipient specified' };
  }

  const resolved = getTransporter();
  if (!resolved) {
    console.log(`[EMAIL SKIPPED] Email credentials not set in .env | To: ${to || 'bcc'} | Subject: ${subject}`);
    return { sent: false, skipped: true, error: 'Email credentials not configured' };
  }

  const { transporter, user } = resolved;

  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || `"NEEVEVARA PVT LTD" <${user}>`,
      to,
      bcc,
      replyTo,
      subject,
      text,
      html,
      attachments,
    });
    console.log(`[EMAIL SENT] To: ${to || 'bcc'} | Subject: ${subject}`);
    return { sent: true, messageId: info?.messageId };
  } catch (err) {
    console.error('[EMAIL ERROR]', err.message);
    return { sent: false, error: err.message };
  }
};

export default sendEmail;
