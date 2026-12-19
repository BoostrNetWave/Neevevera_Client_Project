import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import app from '../app.js';
import User from '../models/User.js';
import Vendor from '../models/Vendor.js';
import VendorDiscipline from '../models/VendorDiscipline.js';
import VendorPortalSetting from '../models/VendorPortalSetting.js';
import Tender from '../models/Tender.js';
import TenderApplication from '../models/TenderApplication.js';
import VendorProject from '../models/VendorProject.js';
import VendorPayment from '../models/VendorPayment.js';
import Customer from '../models/Customer.js';
import CustomerProject from '../models/CustomerProject.js';
import CustomerPayment from '../models/CustomerPayment.js';

let mongod;
let adminToken;
let discCivil;
let discPlumbing;

beforeAll(async () => {
  process.env.JWT_SECRET = 'workflow-e2e-test-secret';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Vendor.deleteMany({}),
    VendorDiscipline.deleteMany({}),
    VendorPortalSetting.deleteMany({}),
    Tender.deleteMany({}),
    TenderApplication.deleteMany({}),
    VendorProject.deleteMany({}),
    VendorPayment.deleteMany({}),
    Customer.deleteMany({}),
    CustomerProject.deleteMany({}),
    CustomerPayment.deleteMany({}),
  ]);

  const adminUser = await User.create({
    name: 'Directorate Admin',
    email: 'admin-crm@neevevara.com',
    password: 'AdminPass123!',
    role: 'admin',
    isActive: true,
  });

  adminToken = jwt.sign(
    { id: adminUser._id, role: adminUser.role, tokenVersion: adminUser.tokenVersion ?? 0 },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  [discCivil, discPlumbing] = await VendorDiscipline.insertMany([
    { name: 'Civil Work', slug: 'civil-work', isActive: true, sortOrder: 1 },
    { name: 'Plumbing', slug: 'plumbing', isActive: true, sortOrder: 2 },
  ]);

  await VendorPortalSetting.create({
    key: 'default',
    defaultDisciplinesSeeded: true,
  });
});

describe('Complete Vendor Tender -> Workspace -> Payment Workflow & Customer Project -> Payment Workflow', () => {
  test('runs complete Vendor lifecycle: multi-type registration -> approval -> tender audience -> quotation comparison -> selection -> workspace -> multi-instalment payments', async () => {
    // 1. Arush Yadav registers as BOTH Contractor & Supplier with Civil + Plumbing
    const arushRes = await request(app).post('/api/vendors/register').send({
      contactPerson: 'arush yadav',
      companyName: 'yadav civil & supply',
      email: 'arush@yadav.in',
      phone: '9876543210',
      vendorTypes: ['Contractor', 'Supplier'],
      password: 'VendorPass123',
      disciplineIds: [String(discCivil._id), String(discPlumbing._id)],
      addressLine: 'Plot 12, Patia',
      city: 'bhubaneswar',
      state: 'odisha',
      pinCode: '751024',
      country: 'india',
    });
    expect(arushRes.status).toBe(201);
    const arushId = arushRes.body.data.id;
    const arushToken = arushRes.body.token;
    expect(arushRes.body.data.vendor.vendorTypes).toEqual(['Contractor', 'Supplier']);

    // Second vendor registers
    const otherRes = await request(app).post('/api/vendors/register').send({
      contactPerson: 'rohit verma',
      email: 'rohit@verma.in',
      phone: '9876500001',
      vendorTypes: ['Contractor'],
      password: 'VendorPass123',
      disciplineIds: [String(discCivil._id)],
      addressLine: 'Unit 9',
      city: 'bhubaneswar',
      state: 'odisha',
      pinCode: '751022',
    });
    const otherId = otherRes.body.data.id;
    const otherToken = otherRes.body.token;

    // 2. Unapproved vendor sees 0 available tenders
    const unapprovedTenders = await request(app)
      .get('/api/tenders/vendor/available')
      .set('Authorization', `Bearer ${arushToken}`);
    expect(unapprovedTenders.status).toBe(200);
    expect(unapprovedTenders.body.vendorApproved).toBe(false);
    expect(unapprovedTenders.body.data).toHaveLength(0);

    // 3. Admin approves Arush + both services, and approves Rohit + Civil
    await request(app)
      .patch(`/api/vendors/${arushId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', approveAllPendingDisciplines: true });

    await request(app)
      .patch(`/api/vendors/${otherId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', approveAllPendingDisciplines: true });

    // 4. Admin creates Tender A for Selected Vendors (only Arush) and Tender B by Civil Work discipline (both)
    const futureDeadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const privateTenderRes = await request(app)
      .post('/api/tenders/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'VIP Farmhouse Renovation',
        description: 'Selective invitation tender',
        location: 'Cuttack Road, Bhubaneswar',
        audienceMode: 'selected_vendors',
        selectedVendorIds: [arushId],
        requiredDisciplines: [String(discCivil._id)],
        deadline: futureDeadline,
      });
    expect(privateTenderRes.status).toBe(201);

    const bungalowTenderRes = await request(app)
      .post('/api/tenders/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: '3000 Sq. Ft. Bungalow Construction',
        description: 'Complete RCC structure, masonry, and plumbing works.',
        requirements: 'As per structural drawings',
        location: 'Patia, Bhubaneswar',
        projectArea: '3000 sq.ft.',
        audienceMode: 'by_discipline',
        requiredDisciplines: [String(discCivil._id)],
        deadline: futureDeadline,
        attachments: [{ title: 'Floor Plan.pdf', url: 'https://res.cloudinary.com/demo/raw/plan.pdf' }],
      });
    expect(bungalowTenderRes.status).toBe(201);
    const bungalowTenderId = bungalowTenderRes.body.data._id;

    // Arush sees both tenders; Rohit only sees Bungalow Tender (forbidden from privateTender)
    const arushTenders = await request(app)
      .get('/api/tenders/vendor/available')
      .set('Authorization', `Bearer ${arushToken}`);
    expect(arushTenders.body.data).toHaveLength(2);
    expect(arushTenders.body.data[0].selectedVendorIds).toBeUndefined();

    const rohitTenders = await request(app)
      .get('/api/tenders/vendor/available')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(rohitTenders.body.data).toHaveLength(1);
    expect(rohitTenders.body.data[0]._id).toBe(bungalowTenderId);

    const rohitForbidden = await request(app)
      .post(`/api/tenders/vendor/available/${privateTenderRes.body.data._id}/apply`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ quotationAmount: 500000, completionTime: '2 Months' });
    expect(rohitForbidden.status).toBe(403);

    // 5. Both Arush and Rohit submit quotations for 3000 sq. ft. Bungalow
    const arushApply = await request(app)
      .post(`/api/tenders/vendor/available/${bungalowTenderId}/apply`)
      .set('Authorization', `Bearer ${arushToken}`)
      .send({
        quotationAmount: 1850000,
        completionTime: '5 Months',
        workIncluded: 'Full civil structure and plumbing piping',
        workExcluded: 'Sanitary fittings supply',
        attachments: [{ title: 'Arush Quote.pdf', url: 'https://res.cloudinary.com/demo/quote-arush.pdf' }],
      });
    expect(arushApply.status).toBe(201);
    const arushAppId = arushApply.body.data._id;

    const rohitApply = await request(app)
      .post(`/api/tenders/vendor/available/${bungalowTenderId}/apply`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ quotationAmount: 1920000, completionTime: '6 Months' });
    expect(rohitApply.status).toBe(201);

    // 6. Admin compares quotations & selects Arush
    const adminTenderView = await request(app)
      .get(`/api/tenders/admin/${bungalowTenderId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminTenderView.status).toBe(200);
    expect(adminTenderView.body.data.applications).toHaveLength(2);

    const selectRes = await request(app)
      .post(`/api/tenders/admin/${bungalowTenderId}/applications/${arushAppId}/select`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNote: 'Approved based on Civil experience' });
    expect(selectRes.status).toBe(200);
    const projectId = selectRes.body.data.project._id;

    // Verify Rohit's app became not-selected and Rohit cannot access Arush's workspace
    const rohitAppDoc = await TenderApplication.findById(rohitApply.body.data._id);
    expect(rohitAppDoc.status).toBe('not-selected');

    const rohitWorkspaceBlock = await request(app)
      .get(`/api/vendor-projects/vendor/${projectId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(rohitWorkspaceBlock.status).toBe(404);

    // 7. Arush & Admin exchange private messages, agreements, work updates & 3 dated payments
    const vMsg = await request(app)
      .post(`/api/vendor-projects/vendor/${projectId}/messages`)
      .set('Authorization', `Bearer ${arushToken}`)
      .send({ text: 'Ready to mobilize crew on Monday.' });
    expect(vMsg.status).toBe(201);

    const aDoc = await request(app)
      .post(`/api/vendor-projects/admin/${projectId}/documents`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Signed Turnkey Agreement.pdf',
        category: 'agreement',
        url: 'https://res.cloudinary.com/demo/agreement.pdf',
      });
    expect(aDoc.status).toBe(201);

    const aUpdate = await request(app)
      .post(`/api/vendor-projects/admin/${projectId}/updates`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'work-started', title: 'Foundation Excavation Started', note: 'Site cleared and marked.' });
    expect(aUpdate.status).toBe(201);

    // Record 3 separate instalment payments to Arush
    const instalments = [
      { amount: 500000, paymentDate: '2026-10-01', description: '1st Advance Instalment', paymentMethod: 'NEFT', transactionRef: 'UTR111111', receiptUrl: 'https://res.cloudinary.com/demo/slip1.pdf' },
      { amount: 450000, paymentDate: '2026-11-01', description: '2nd Plinth Milestone', paymentMethod: 'RTGS', transactionRef: 'UTR222222', receiptUrl: 'https://res.cloudinary.com/demo/slip2.png' },
      { amount: 400000, paymentDate: '2026-12-01', description: '3rd Roof Slab Milestone', paymentMethod: 'IMPS', transactionRef: 'UTR333333', receiptUrl: 'https://res.cloudinary.com/demo/slip3.pdf' },
    ];
    for (const p of instalments) {
      const pRes = await request(app)
        .post(`/api/vendor-projects/admin/${projectId}/payments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(p);
      expect(pRes.status).toBe(201);
    }

    // Arush logs in and views permanent row-wise payment ledger
    const arushPaymentsRes = await request(app)
      .get('/api/vendor-projects/vendor-payments')
      .set('Authorization', `Bearer ${arushToken}`);
    expect(arushPaymentsRes.status).toBe(200);
    expect(arushPaymentsRes.body.data).toHaveLength(3);
    expect(arushPaymentsRes.body.summary.totalPaid).toBe(1350000);
  });

  test('runs complete Customer lifecycle: register -> request service -> admin quotation -> customer confirms -> progress updates -> customer payment proof -> admin verification & cross-role isolation', async () => {
    // 1. Customer registers
    const custReg = await request(app).post('/api/customers/register').send({
      fullName: 'Priya Nair',
      email: 'priya@customer.in',
      phone: '9876541111',
      password: 'CustomerPass123',
      city: 'Bhubaneswar',
      pinCode: '751007',
    });
    expect(custReg.status).toBe(201);
    const customerToken = custReg.body.token;

    // Cross-token security: customer token cannot access vendor APIs
    const crossVendorCheck = await request(app)
      .get('/api/vendors/me')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(crossVendorCheck.status).toBe(401);

    // 2. Customer creates service request (including custom serviceId = 'custom' edge case)
    const reqRes = await request(app)
      .post('/api/customers/me/projects')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        serviceId: 'custom',
        serviceName: 'Villa Construction',
        title: 'Duplex Villa at Khandagiri',
        description: 'G+1 residential villa with compound wall.',
        location: 'Khandagiri, Bhubaneswar',
        projectArea: '2800 sq.ft.',
      });
    expect(reqRes.status).toBe(201);
    const custProjId = reqRes.body.data._id;

    // 3. Admin shares quotation
    const quoteRes = await request(app)
      .patch(`/api/customers/admin/projects/${custProjId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        action: 'send-quotation',
        quotedAmount: 4200000,
        estimatedDuration: '9 Months',
        quotationNote: 'Turnkey finish including RCC and plumbing.',
      });
    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.data.status).toBe('quotation-sent');

    // 4. Customer confirms quotation
    const confirmRes = await request(app)
      .post(`/api/customers/me/projects/${custProjId}/confirm`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ note: 'Approved, please proceed.' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe('confirmed');

    // 5. Admin posts work started & requests booking advance payment
    await request(app)
      .patch(`/api/customers/admin/projects/${custProjId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'work-started', updateTitle: 'Site Layout & Excavation Started' });

    const payReqRes = await request(app)
      .post(`/api/customers/admin/projects/${custProjId}/payment-requests`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 500000, description: 'Mobilization Advance' });
    expect(payReqRes.status).toBe(201);
    const paymentRequestId = payReqRes.body.data._id;

    // 6. Customer submits offline UPI receipt -> pending-verification
    const offlinePayRes = await request(app)
      .post(`/api/customers/me/projects/${custProjId}/payments/offline`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        paymentRequestId,
        amount: 500000,
        description: 'Mobilization Advance',
        paymentMethod: 'UPI',
        transactionRef: 'UPI9988776655',
        receiptUrl: 'https://res.cloudinary.com/demo/upi-receipt.jpg',
      });
    expect(offlinePayRes.status).toBe(200);
    expect(offlinePayRes.body.data.status).toBe('pending-verification');

    // 7. Admin verifies customer payment -> verified & updates project summary
    const verifyRes = await request(app)
      .patch(`/api/customers/admin/payments/${paymentRequestId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified', adminNote: 'Credited in HDFC Bank' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.status).toBe('verified');

    const custDetail = await request(app)
      .get(`/api/customers/me/projects/${custProjId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custDetail.status).toBe(200);
    expect(custDetail.body.data.totalPaid).toBe(500000);

    // 8. Agreement upload enforces PDF-only on Customer Project while allowing images for drawings
    const imgAgreementBlock = await request(app)
      .post(`/api/customers/me/projects/${custProjId}/documents`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        title: 'Photo Agreement',
        category: 'agreement',
        url: 'https://res.cloudinary.com/demo/photo.png',
        mimeType: 'image/png',
      });
    expect(imgAgreementBlock.status).toBe(400);

    const pdfAgreementOk = await request(app)
      .post(`/api/customers/me/projects/${custProjId}/documents`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        title: 'Signed Customer Agreement.pdf',
        category: 'agreement',
        url: 'https://res.cloudinary.com/demo/customer-agreement.pdf',
        mimeType: 'application/pdf',
      });
    expect(pdfAgreementOk.status).toBe(201);
  });

  test('Same email works across Customer & Vendor portals, auto-recognizes Neevevara internal vendor, and toggles badge', async () => {
    const sharedEmail = 'team.member@neevevara.com';

    const custReg = await request(app).post('/api/customers/register').send({
      fullName: 'Neevevara Rep',
      email: sharedEmail,
      phone: '9876500011',
      password: 'Password@123',
    });
    expect(custReg.status).toBe(201);

    const vendReg = await request(app).post('/api/vendors/register').send({
      contactPerson: 'Neevevara Rep',
      companyName: 'Neevevara Engineering Unit',
      email: sharedEmail,
      phone: '9876500011',
      city: 'Bhubaneswar',
      state: 'Odisha',
      pinCode: '751006',
      vendorTypes: ['Contractor', 'Engineer / Consultant'],
      password: 'Password@123',
    });
    expect(vendReg.status).toBe(201);
    expect(vendReg.body.data.vendor.isInternalVendor).toBe(true);
    const vendId = vendReg.body.data.id;

    // Admin can filter official vendors & toggle internal flag
    const internalList = await request(app)
      .get('/api/vendors?isInternalVendor=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(internalList.status).toBe(200);
    expect(internalList.body.data.some((v) => v._id === vendId)).toBe(true);

    const toggleRes = await request(app)
      .patch(`/api/vendors/${vendId}/internal`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isInternalVendor: false });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.data.isInternalVendor).toBe(false);
  });
});
