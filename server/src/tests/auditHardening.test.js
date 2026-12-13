import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../app.js';

vi.mock('../utils/mailer.js', () => ({
  default: vi.fn().mockResolvedValue({ sent: true, messageId: 'mock-id' }),
}));

import sendEmail from '../utils/mailer.js';
import {
  escapeHtml,
  notifyEnquirySubmitted,
  notifyBlogPublished,
  notifyServiceCreated,
  notifyPartnerVerifiedToAdmin,
  notifyInspectionConfirmed,
} from '../utils/emailNotifications.js';
import { escapeRegex, pickFields, stripUnsafeHtml } from '../utils/sanitize.js';

describe('Production Audit Hardening & Email Notifications', () => {
  const prevAdminEmail = process.env.ADMIN_EMAIL;
  const prevClientUrl = process.env.CLIENT_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ADMIN_EMAIL = 'desk@neevevara.com';
    process.env.CLIENT_URL = 'https://www.neevevara.com';
  });

  afterEach(() => {
    process.env.ADMIN_EMAIL = prevAdminEmail;
    process.env.CLIENT_URL = prevClientUrl;
  });

  it('sets Helmet security headers on API responses', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.body.project).toBe('Neevevara Pvt. Ltd.');
  });

  it('escapes HTML characters in email helper', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('sends both admin alert and customer confirmation on enquiry submission', async () => {
    await notifyEnquirySubmitted({
      _id: 'enq-123',
      type: 'contact',
      name: 'Ramesh <Test>',
      email: 'ramesh@example.com',
      phone: '+91 9876543210',
      projectScope: 'G+3 commercial building',
    });

    expect(sendEmail).toHaveBeenCalledTimes(2);
    const adminCall = sendEmail.mock.calls[0][0];
    const customerCall = sendEmail.mock.calls[1][0];
    expect(adminCall.to).toBe('desk@neevevara.com');
    expect(adminCall.html).toContain('Ramesh &lt;Test&gt;');
    expect(adminCall.html).toContain('https://www.neevevara.com/admin/enquiries');
    expect(customerCall.to).toBe('ramesh@example.com');
  });

  it('notifies subscribers via BCC with live CLIENT_URL when blog is published (never localhost or dev gmail)', async () => {
    await notifyBlogPublished(
      { title: 'IS 456 Concrete Guide', slug: 'is-456-guide', excerpt: 'Technical brief', isPublished: true },
      ['sub1@example.com', 'sub2@example.com']
    );

    expect(sendEmail).toHaveBeenCalledTimes(1);
    const payload = sendEmail.mock.calls[0][0];
    expect(payload.bcc).toEqual(['sub1@example.com', 'sub2@example.com']);
    expect(payload.html).toContain('https://www.neevevara.com/insights/is-456-guide');
    expect(payload.html).not.toContain('localhost');
    expect(payload.to).not.toContain('ayankhan');
  });

  it('notifies ADMIN_EMAIL on new service creation with live CLIENT_URL (never dev gmail)', async () => {
    await notifyServiceCreated({ title: 'Marine Piling', slug: 'marine-piling' });

    expect(sendEmail).toHaveBeenCalledTimes(1);
    const payload = sendEmail.mock.calls[0][0];
    expect(payload.to).toBe('desk@neevevara.com');
    expect(payload.html).toContain('https://www.neevevara.com/services/marine-piling');
    expect(payload.to).not.toContain('fannekhan');
  });

  it('notifies admin when partner verifies email and sends inspection confirmation cleanly', async () => {
    await notifyPartnerVerifiedToAdmin({
      name: 'Partner One',
      email: 'partner@example.com',
      phone: '+91 9000011111',
      city: 'Bhubaneswar',
      pin: '751006',
    });
    await notifyInspectionConfirmed(
      {
        bookingRef: 'SIB-9999',
        customerName: 'Customer One',
        customerEmail: 'cust@example.com',
        visitStartTime: new Date('2026-12-10T05:30:00Z'),
        siteAddress: 'Plot 4, Jharpada',
        amountPaise: 100000,
        currency: 'INR',
      },
      'pay_test_123'
    );

    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendEmail.mock.calls[0][0].to).toBe('desk@neevevara.com');
    expect(sendEmail.mock.calls[1][0].to).toBe('cust@example.com');
    expect(sendEmail.mock.calls[1][0].html).toContain('SIB-9999');
  });

  it('escapes regex metacharacters and caps length to prevent ReDoS', () => {
    const evil = '(a+)+$^[test].*\\'.repeat(15);
    const escaped = escapeRegex(evil);
    expect(escaped.length).toBeLessThanOrEqual(200);
    expect(() => new RegExp(escaped, 'i')).not.toThrow();
    expect(escapeRegex('a+b(c)?')).toBe('a\\+b\\(c\\)\\?');
  });

  it('whitelists allowed keys and strips unsafe HTML vectors', () => {
    const clean = pickFields(
      { name: 'Ramesh', status: 'won', internalNote: 'hacked', conversionStatus: 'converted' },
      ['name', 'email']
    );
    expect(clean).toEqual({ name: 'Ramesh' });

    const dirtyHtml = '<p>Hello</p><script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">click</a>';
    const sanitized = stripUnsafeHtml(dirtyHtml);
    expect(sanitized).toContain('<p>Hello</p>');
    expect(sanitized).not.toContain('<script');
    expect(sanitized).not.toContain('onerror');
    expect(sanitized).not.toContain('javascript:');
  });
});
