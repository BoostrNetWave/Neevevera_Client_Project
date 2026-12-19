import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import app from '../app.js';
import User from '../models/User.js';
import DynamicPage from '../models/DynamicPage.js';
import NavItem from '../models/NavItem.js';

let mongod;
let adminToken;

beforeAll(async () => {
  process.env.JWT_SECRET = 'page-builder-test-secret';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), DynamicPage.deleteMany({}), NavItem.deleteMany({})]);

  const adminUser = await User.create({
    name: 'Page Admin',
    email: 'page-admin@neevevara.com',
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

describe('Dynamic Page Builder & Navigation Management', () => {
  const sampleSections = [
    {
      id: 'sec_hero',
      type: 'hero',
      heading: 'Engineering Excellence',
      subheading: 'Overview',
      body: 'Structured infrastructure execution.',
      button: { label: 'Send Enquiry', linkType: 'enquiry', target: '/enquiry' },
    },
    {
      id: 'sec_text',
      type: 'text',
      heading: 'Quality Standard',
      body: 'Certified third-party materials testing.',
    },
    {
      id: 'sec_img_txt',
      type: 'image_text',
      heading: 'Site Supervision',
      body: 'Daily engineering oversight.',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/site.jpg',
      imagePosition: 'right',
    },
    {
      id: 'sec_gallery',
      type: 'gallery',
      heading: 'Recent Milestones',
      images: [{ url: 'https://res.cloudinary.com/demo/image/upload/g1.jpg', caption: 'Pier Cap' }],
    },
    {
      id: 'sec_cards',
      type: 'cards',
      heading: 'Core Pillars',
      cards: [
        {
          title: 'Design',
          description: 'Structural RCC and steel detailing',
          button: { label: 'View Services', linkType: 'internal', target: '/services' },
        },
      ],
    },
    {
      id: 'sec_cta',
      type: 'cta',
      heading: 'Discuss Your Site',
      button: { label: 'External Brief', linkType: 'external', target: 'https://example.com/brief' },
    },
  ];

  test('creates draft page with 6 structured sections, enforces draft privacy, then publishes & connects to nav', async () => {
    const createRes = await request(app)
      .post('/api/pages/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Turnkey Overview',
        slug: 'turnkey-overview',
        sections: sampleSections,
        status: 'draft',
        navPlacement: 'main',
      });

    expect(createRes.status).toBe(201);
    const pageId = createRes.body.data._id;

    // Draft page must NOT be accessible publicly or listed in nav
    const draftPublic = await request(app).get('/api/pages/public/turnkey-overview');
    expect(draftPublic.status).toBe(404);

    const draftNav = await request(app).get('/api/pages/public/nav');
    expect(draftNav.status).toBe(200);
    expect(draftNav.body.data.main.some((i) => i.to === '/turnkey-overview')).toBe(false);
    expect(draftNav.body.data.more.some((i) => i.to === '/turnkey-overview')).toBe(false);
    // Core navigation items are also dynamic
    expect(draftNav.body.data.main.some((i) => i.key === 'home')).toBe(true);

    // Publish page -> visible publicly and inside main nav
    const pubRes = await request(app)
      .patch(`/api/pages/admin/${pageId}/publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'published' });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.status).toBe('published');

    const livePublic = await request(app).get('/api/pages/public/turnkey-overview');
    expect(livePublic.status).toBe(200);
    expect(livePublic.body.data.sections).toHaveLength(6);

    const mainNav = await request(app).get('/api/pages/public/nav');
    expect(mainNav.body.data.main.some((i) => i.to === '/turnkey-overview')).toBe(true);

    // Navigation Management moves page from main to more dropdown independently
    const moveRes = await request(app)
      .patch(`/api/pages/admin/${pageId}/navigation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        navPlacement: 'more',
        navLabel: 'Turnkey Guide',
        navDescription: 'Execution scope overview',
        navOrder: 2,
      });
    expect(moveRes.status).toBe(200);

    const moreNav = await request(app).get('/api/pages/public/nav');
    expect(moreNav.body.data.main.some((i) => i.to === '/turnkey-overview')).toBe(false);
    const movedItem = moreNav.body.data.more.find((i) => i.to === '/turnkey-overview');
    expect(movedItem).toBeDefined();
    expect(movedItem.label).toBe('Turnkey Guide');

    // Core navigation items can be renamed, reordered, and moved
    const adminNavList = await request(app)
      .get('/api/pages/admin/nav-items')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminNavList.status).toBe(200);
    const homeNav = adminNavList.body.data.find((i) => i.key === 'home');
    expect(homeNav).toBeDefined();

    const renameRes = await request(app)
      .put(`/api/pages/admin/nav-items/${homeNav._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ label: 'Start Here', order: 10 });
    expect(renameRes.status).toBe(200);

    const updatedPublicNav = await request(app).get('/api/pages/public/nav');
    expect(updatedPublicNav.body.data.main.find((i) => i.key === 'home')?.label).toBe('Start Here');

    // Reorder & remove a core nav item completely ("decide it will exist or not")
    const aboutNav = adminNavList.body.data.find((i) => i.key === 'about');
    const reorderRes = await request(app)
      .put('/api/pages/admin/nav-items/reorder')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [
          { id: aboutNav._id, order: 1, placement: 'main' },
          { id: homeNav._id, order: 2, placement: 'main' },
        ],
      });
    expect(reorderRes.status).toBe(200);

    const delNavRes = await request(app)
      .delete(`/api/pages/admin/nav-items/${aboutNav._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delNavRes.status).toBe(200);

    const afterDeleteNav = await request(app).get('/api/pages/public/nav');
    expect(afterDeleteNav.body.data.main.some((i) => i.key === 'about')).toBe(false);
  });

  test('rejects reserved slugs, unsupported section types, and unsafe javascript button URLs', async () => {
    const reservedRes = await request(app)
      .post('/api/pages/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'About Copy', slug: 'about', sections: [] });
    expect(reservedRes.status).toBe(400);

    const badSectionRes = await request(app)
      .post('/api/pages/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Bad Section Page',
        slug: 'bad-section-page',
        sections: [{ id: 's1', type: 'raw_html_script', body: '<script>alert(1)</script>' }],
      });
    expect(badSectionRes.status).toBe(400);

    const unsafeUrlRes = await request(app)
      .post('/api/pages/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Unsafe Button Page',
        slug: 'unsafe-button-page',
        sections: [
          {
            id: 's1',
            type: 'cta',
            heading: 'Test',
            button: { label: 'Click', linkType: 'external', target: 'javascript:alert(1)' },
          },
        ],
      });
    expect(unsafeUrlRes.status).toBe(400);
  });

  test('supports Custom Form section creation, validation, and public submission into Enquiry', async () => {
    const createRes = await request(app)
      .post('/api/pages/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Site Soil Audit Request',
        slug: 'site-soil-audit',
        status: 'published',
        sections: [
          {
            id: 'form_sec_1',
            type: 'form',
            heading: 'Request Soil Inspection',
            submitLabel: 'Send Audit Request',
            successMessage: 'Audit request recorded!',
            formFields: [
              { id: 'f_name', label: 'Full Name', type: 'text', required: true },
              { id: 'f_email', label: 'Email Address', type: 'email', required: true },
              { id: 'f_phone', label: 'Phone Number', type: 'phone', required: false },
              { id: 'f_type', label: 'Plot Type', type: 'select', required: true, options: ['Residential', 'Commercial'] },
            ],
          },
        ],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.sections[0].type).toBe('form');
    expect(createRes.body.data.sections[0].formFields.length).toBe(4);

    // Rejects missing required field
    const missingRes = await request(app)
      .post('/api/pages/public/site-soil-audit/submit')
      .send({
        sectionId: 'form_sec_1',
        values: { f_name: 'Ravi Sharma', f_email: 'ravi@example.com' },
      });
    expect(missingRes.status).toBe(400);

    // Accepts valid custom form submission
    const submitRes = await request(app)
      .post('/api/pages/public/site-soil-audit/submit')
      .send({
        sectionId: 'form_sec_1',
        values: {
          f_name: 'Ravi Sharma',
          f_email: 'ravi@example.com',
          f_phone: '9876543210',
          f_type: 'Residential',
        },
      });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.message).toBe('Audit request recorded!');
  });
});
