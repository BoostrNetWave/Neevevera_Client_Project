import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import app from '../app.js';
import User from '../models/User.js';
import DsrItem from '../models/DsrItem.js';
import DsrSetting from '../models/DsrSetting.js';
import CompanyInfo from '../models/CompanyInfo.js';

let mongod;
let adminToken;

beforeAll(async () => {
  process.env.JWT_SECRET = 'calc-company-test-secret';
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
    DsrItem.deleteMany({}),
    DsrSetting.deleteMany({}),
    CompanyInfo.deleteMany({}),
  ]);

  const adminUser = await User.create({
    name: 'Calc Admin',
    email: 'calc-admin@neevevara.com',
    password: 'Password123!',
    role: 'admin',
    isActive: true,
  });

  adminToken = jwt.sign(
    { id: adminUser._id, role: adminUser.role, tokenVersion: adminUser.tokenVersion ?? 0 },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
});

describe('Calculator Settings & Extended Company Info Integration', () => {
  test('Admin updates Calculator Settings & Templates while preserving DSR calculation formulas', async () => {
    const item = await DsrItem.create({
      itemNo: '13.43.1',
      category: 'Finishing & Painting',
      title: 'Acrylic Emulsion Paint',
      unit: 'sqm',
      baseRate: 100,
      loadingMin: 15,
      loadingMax: 20,
      costIndex: 100,
      isVerified: true,
      isActive: true,
    });

    const initialConfig = await request(app).get('/api/dsr/calculator-config');
    expect(initialConfig.status).toBe(200);
    expect(initialConfig.body.data.uiContent.pageHeading).toBe('Construction Cost Calculator');

    // Enable estimator + update UI headings/labels & quick templates without modifying loading rates
    const updateRes = await request(app)
      .put('/api/dsr/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        isEstimatorActive: true,
        rateSource: 'CPWD Approved 2026 Schedule',
        rateVersion: 'DSR-2026-R1',
        uiContent: {
          pageHeading: 'Project Cost Estimator',
          areaTabLabel: 'By Floor Area',
          dsrTabLabel: 'By Work Item',
          requestQuoteLabel: 'Get Formal Quote',
        },
        quickTemplates: [
          {
            id: 'custom-paint',
            name: 'Standard Painting Pack',
            isActive: true,
            items: [{ itemNo: '13.43.1', quantity: 200 }],
          },
          {
            id: 'hidden-tpl',
            name: 'Disabled Template',
            isActive: false,
            items: [{ itemNo: '13.43.1', quantity: 10 }],
          },
        ],
      });

    expect(updateRes.status).toBe(200);

    const updatedConfig = await request(app).get('/api/dsr/calculator-config');
    expect(updatedConfig.status).toBe(200);
    expect(updatedConfig.body.data.isEstimatorActive).toBe(true);
    expect(updatedConfig.body.data.rateSource).toBe('CPWD Approved 2026 Schedule');
    expect(updatedConfig.body.data.uiContent.pageHeading).toBe('Project Cost Estimator');
    expect(updatedConfig.body.data.uiContent.areaTabLabel).toBe('By Floor Area');
    // Inactive template must not appear in public config
    expect(updatedConfig.body.data.quickTemplates).toHaveLength(1);
    expect(updatedConfig.body.data.quickTemplates[0].name).toBe('Standard Painting Pack');

    // Verify DSR mathematical formula remains completely intact (baseRate 100, +15%..+20% => 115..120 per sqm * 10 = 1150..1200)
    const calcRes = await request(app)
      .post('/api/dsr/estimate')
      .send({ lines: [{ itemId: String(item._id), quantity: 10 }] });
    expect(calcRes.status).toBe(200);
    expect(calcRes.body.totals.min).toBe(1150);
    expect(calcRes.body.totals.max).toBe(1200);
  });

  test('Admin updates extended CompanyInfo fields and public GET returns them cleanly', async () => {
    const putRes = await request(app)
      .put('/api/company')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Neevevara Infrastructure Ltd.',
        shortName: 'NEEVEVARA',
        address: 'Plot 10, Corporate Tower',
        city: 'Cuttack',
        state: 'Odisha',
        pinCode: '753001',
        phones: ['+91 8596911655', '0674-4110763'],
        whatsappNumber: '918596911655',
        email: 'desk@neevevara.com',
        supportHours: 'Mon–Sat, 9:30 AM – 6:00 PM',
        footerDescription: 'Trusted engineering and construction delivery.',
        copyrightText: '© 2026 Neevevara Infrastructure Ltd.',
        social: {
          linkedin: 'https://linkedin.com/company/neevevara',
        },
        branches: [
          {
            id: 'odisha',
            badge: 'ODISHA REGIONAL OFFICE',
            title: 'Odisha Civil Engineering Directorate',
            fullAddress: '3rd Floor, Block A, Radianz Complex, Cuttack – 754001',
            email: 'odisha.hq@neevevara.com',
            phones: [{ label: 'Phone', value: '+91 8596911655' }],
          },
        ],
      });

    expect(putRes.status).toBe(200);

    const getRes = await request(app).get('/api/company');
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.city).toBe('Cuttack');
    expect(getRes.body.data.pinCode).toBe('753001');
    expect(getRes.body.data.phones).toEqual(['+91 8596911655', '0674-4110763']);
    expect(getRes.body.data.whatsappNumber).toBe('918596911655');
    expect(getRes.body.data.branches[0].fullAddress).toContain('Radianz Complex');
    expect(getRes.body.data.supportHours).toBe('Mon–Sat, 9:30 AM – 6:00 PM');
    expect(getRes.body.data.copyrightText).toBe('© 2026 Neevevara Infrastructure Ltd.');
    expect(getRes.body.data.social.linkedin).toBe('https://linkedin.com/company/neevevara');
  });
});
