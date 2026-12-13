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

let mongod;
let adminToken;
let discCivil;
let discElectrical;
let discPlumbing;

beforeAll(async () => {
  process.env.JWT_SECRET = 'vendor-portal-test-secret-key';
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
  ]);

  const adminUser = await User.create({
    name: 'Portal Admin',
    email: 'admin-vendor@neevevara.com',
    password: 'AdminPass123!',
    role: 'admin',
    isActive: true,
  });

  adminToken = jwt.sign(
    { id: adminUser._id, role: adminUser.role, tokenVersion: adminUser.tokenVersion ?? 0 },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  [discCivil, discElectrical, discPlumbing] = await VendorDiscipline.insertMany([
    { name: 'Civil Work', slug: 'civil-work', isActive: true, sortOrder: 1 },
    { name: 'Electrical Work', slug: 'electrical-work', isActive: true, sortOrder: 2 },
    { name: 'Plumbing', slug: 'plumbing', isActive: true, sortOrder: 3 },
  ]);

  await VendorPortalSetting.create({
    key: 'default',
    defaultDisciplinesSeeded: true,
    nomineeEnabled: true,
    nomineeRequired: false,
    allowProfileEdits: true,
    requireApprovalForEdits: true,
  });
});

describe('Vendor Portal & Admin Management Integration', () => {
  const baseRegistration = () => ({
    contactPerson: 'ramesh sharma',
    companyName: 'sharma builders',
    email: 'ramesh@builders.in',
    phone: '9876543210',
    vendorType: 'Contractor',
    password: 'VendorPass123',
    disciplineIds: [String(discCivil._id), String(discPlumbing._id)],
    addressLine: 'plot 42, saheed nagar',
    city: 'bhubaneswar',
    state: 'odisha',
    pinCode: '751007',
    country: 'india',
    aadhaarNumber: '123456789012',
    panNumber: 'abcde1234f',
    nomineeName: 'sita sharma',
    nomineeRelationship: 'spouse',
  });

  test('registers one vendor across multiple disciplines with formatting and Aadhaar masking', async () => {
    const res = await request(app).post('/api/vendors').send(baseRegistration());
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();

    const v = res.body.data.vendor;
    expect(v.contactPerson).toBe('Ramesh Sharma');
    expect(v.companyName).toBe('Sharma Builders');
    expect(v.city).toBe('Bhubaneswar');
    expect(v.panNumber).toBe('ABCDE1234F');
    expect(v.aadhaarNumber).toBeUndefined();
    expect(v.passwordHash).toBeUndefined();
    expect(v.aadhaarMasked).toBe('XXXX-XXXX-9012');
    expect(v.disciplines).toHaveLength(2);
    expect(v.disciplines.map((d) => d.name).sort()).toEqual(['Civil Work', 'Plumbing']);
    expect(v.disciplines.every((d) => d.status === 'pending-review')).toBe(true);
  });

  test('validates Aadhaar digits, PAN format, and empty discipline selections', async () => {
    const badAadhaar = await request(app)
      .post('/api/vendors')
      .send({ ...baseRegistration(), aadhaarNumber: '1234ABCD5678' });
    expect(badAadhaar.status).toBe(400);

    const shortAadhaar = await request(app)
      .post('/api/vendors')
      .send({ ...baseRegistration(), aadhaarNumber: '12345' });
    expect(shortAadhaar.status).toBe(400);

    const badPan = await request(app)
      .post('/api/vendors')
      .send({ ...baseRegistration(), panNumber: 'BADPAN' });
    expect(badPan.status).toBe(400);

    const noServices = await request(app)
      .post('/api/vendors')
      .send({ ...baseRegistration(), disciplineIds: [] });
    expect(noServices.status).toBe(400);
  });

  test('existing vendor logs in, adds more services, and edits profile without overwriting approved values', async () => {
    const regRes = await request(app).post('/api/vendors').send(baseRegistration());
    const vendorId = regRes.body.data.id;

    // Approve vendor + Civil Work
    await request(app)
      .patch(`/api/vendors/${vendorId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', approveAllPendingDisciplines: false });

    await request(app)
      .patch(`/api/vendors/${vendorId}/disciplines/${discCivil._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });

    // Login as vendor
    const loginRes = await request(app).post('/api/vendors/login').send({
      email: 'ramesh@builders.in',
      password: 'VendorPass123',
    });
    expect(loginRes.status).toBe(200);
    const vendorToken = loginRes.body.token;
    expect(loginRes.body.data.aadhaarNumber).toBeUndefined();

    // Add Electrical Work without duplicating vendor account
    const addSvcRes = await request(app)
      .post('/api/vendors/me/disciplines')
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({ disciplineIds: [String(discElectrical._id)] });
    expect(addSvcRes.status).toBe(200);
    expect(addSvcRes.body.data.disciplines).toHaveLength(3);

    const civilEntry = addSvcRes.body.data.disciplines.find((d) => d.name === 'Civil Work');
    const elecEntry = addSvcRes.body.data.disciplines.find((d) => d.name === 'Electrical Work');
    expect(civilEntry.status).toBe('approved');
    expect(elecEntry.status).toBe('pending-review');

    // Total Vendor records must remain 1
    expect(await Vendor.countDocuments()).toBe(1);

    // Edit city & address — must be stored as pendingChanges without replacing Bhubaneswar yet
    const editRes = await request(app)
      .put('/api/vendors/me/profile')
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({ city: 'cuttack', addressLine: 'link road, plot 9' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.message).toBe('Your changes have been submitted and are waiting for approval.');
    expect(editRes.body.data.city).toBe('Bhubaneswar'); // approved value preserved
    expect(editRes.body.data.pendingChanges.fields.city).toBe('Cuttack');
    expect(editRes.body.data.status).toBe('changes-pending-approval');

    // Admin approves pending profile changes
    const approveChangesRes = await request(app)
      .patch(`/api/vendors/${vendorId}/changes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'approve', note: 'Verified' });
    expect(approveChangesRes.status).toBe(200);
    expect(approveChangesRes.body.data.city).toBe('Cuttack');
    expect(approveChangesRes.body.data.pendingChanges).toBeNull();
    expect(approveChangesRes.body.data.status).toBe('approved');
  });

  test('admin filters work, Aadhaar stays masked in listings, and only authorized Admin reveals Aadhaar', async () => {
    const regRes = await request(app).post('/api/vendors').send(baseRegistration());
    const vendorId = regRes.body.data.id;
    const vendorToken = regRes.body.token;

    // Vendor token cannot access Admin endpoints
    const unauthList = await request(app)
      .get('/api/vendors')
      .set('Authorization', `Bearer ${vendorToken}`);
    expect(unauthList.status).toBe(401);

    const unauthReveal = await request(app)
      .get(`/api/vendors/${vendorId}/identity`)
      .set('Authorization', `Bearer ${vendorToken}`);
    expect(unauthReveal.status).toBe(401);

    // Admin listing returns masked Aadhaar and supports discipline + location filters
    const listRes = await request(app)
      .get(`/api/vendors?disciplineId=${discCivil._id}&location=751007`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(1);
    expect(listRes.body.items[0].aadhaarMasked).toBe('XXXX-XXXX-9012');
    expect(listRes.body.items[0].aadhaarNumber).toBeUndefined();

    // Admin reveal endpoint returns full Aadhaar & logs editHistory
    const revealRes = await request(app)
      .get(`/api/vendors/${vendorId}/identity`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(revealRes.status).toBe(200);
    expect(revealRes.body.data.aadhaarNumber).toBe('123456789012');

    const detailRes = await request(app)
      .get(`/api/vendors/${vendorId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.body.data.editHistory.some((h) => h.action === 'Viewed Sensitive Identity Details')).toBe(true);
  });

  test('admin discipline management controls public availability and nominee settings', async () => {
    // Disable all disciplines -> public API should return empty array cleanly
    await request(app)
      .patch(`/api/vendors/admin/disciplines/${discCivil._id}/toggle`)
      .set('Authorization', `Bearer ${adminToken}`);
    await request(app)
      .patch(`/api/vendors/admin/disciplines/${discElectrical._id}/toggle`)
      .set('Authorization', `Bearer ${adminToken}`);
    await request(app)
      .patch(`/api/vendors/admin/disciplines/${discPlumbing._id}/toggle`)
      .set('Authorization', `Bearer ${adminToken}`);

    const emptyPublic = await request(app).get('/api/vendors/disciplines');
    expect(emptyPublic.status).toBe(200);
    expect(emptyPublic.body.data).toHaveLength(0);

    // Admin creates a new service and requires nominee
    const createDisc = await request(app)
      .post('/api/vendors/admin/disciplines')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'interior carpentry', description: 'Modular woodwork' });
    expect(createDisc.status).toBe(201);
    expect(createDisc.body.data.name).toBe('Interior Carpentry');

    await request(app)
      .put('/api/vendors/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nomineeEnabled: true, nomineeRequired: true });

    // Missing nominee should be rejected now
    const payload = baseRegistration();
    delete payload.nomineeName;
    payload.disciplineIds = [String(createDisc.body.data._id)];
    const res = await request(app).post('/api/vendors').send(payload);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Nominee/i);
  });
});
