import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { runSeed } from '../src/seed.js';

let app;

// Valid 1x1 PNG buffer matching magic bytes & >=12 bytes
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

beforeAll(async () => {
  const testUrl = new URL(env.mongoUri);
  testUrl.pathname = `/${(testUrl.pathname.replace(/^\//, '') || 'arpiva')}_test`;
  process.env.SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'mahimahi3286@gmail.com';
  process.env.SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Arpiva,@11';
  await connectDb(testUrl.toString());
  await mongoose.connection.dropDatabase();
  await runSeed({ disconnect: false, uriOverride: testUrl.toString() });
  app = createApp();
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('ARPIVA MERN Backend API', () => {
  it('returns 200 on /api/v1/health with MongoDB up', async () => {
    const res = await request(app).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database.status).toBe('up');
  });

  it('rejects public ADMIN registration with 403', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Bad Actor',
        email: `bad-admin-${Date.now()}@example.com`,
        password: 'Password123',
        role: 'ADMIN',
      })
      .expect(403);
  });

  it('logs in seeded admin mahimahi3286@gmail.com and accesses /admin/dashboard, /reports CSV, /complaints', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahimahi3286@gmail.com', password: 'Arpiva,@11' })
      .expect(200);
    expect(login.body.user.role).toBe('ADMIN');
    expect(login.body.accessToken).toBeTruthy();

    const dash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(dash.body.metrics.totalNgos).toBeGreaterThanOrEqual(2);
    expect(dash.body.charts).toBeTruthy();

    const csv = await request(app)
      .get('/api/v1/admin/reports?format=csv')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
  });

  it('returns seeded categories and verified NGOs publicly', async () => {
    const cats = await request(app).get('/api/v1/categories').expect(200);
    expect(cats.body.length).toBeGreaterThanOrEqual(8);

    const ngos = await request(app).get('/api/v1/ngos').expect(200);
    expect(ngos.body.length).toBeGreaterThanOrEqual(2);
    expect(ngos.body[0].isVerified).toBe(true);
  });

  it('runs complete E2E workflow: Upload -> Donate -> NGO Accept -> Picker Pickup Proof & Delivery Proof -> NGO Confirm Receipt & Distribute', async () => {
    const ts = Date.now();
    // 1. Admin login
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahimahi3286@gmail.com', password: 'Arpiva,@11' })
      .expect(200);
    const adminToken = adminLogin.body.accessToken;

    // 2. Register Donor & login seeded NGO
    const donorReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Test Donor', email: `donor-${ts}@test.local`, password: 'Password123', role: 'DONOR' })
      .expect(201);
    const donorToken = donorReg.body.accessToken;

    const ngoLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'seva.vidya@arpiva.local', password: 'NgoSeedPassword123' })
      .expect(200);
    const ngoToken = ngoLogin.body.accessToken;

    const ngoMe = await request(app).get('/api/v1/ngos/me').set('Authorization', `Bearer ${ngoToken}`).expect(200);

    // 3. NGO creates requirement
    const reqRes = await request(app)
      .post('/api/v1/ngos/requirements')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        title: `Test Drive ${ts}`,
        items: [{ categoryName: 'Books', itemName: 'Math Textbooks', requiredQuantity: 10, unit: 'books' }],
      })
      .expect(201);
    expect(reqRes.body.title).toContain('Test Drive');

    // 4. Register Picker, upload doc, Admin approves
    const pickerReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Test Picker', email: `picker-${ts}@test.local`, password: 'Password123', role: 'PICKER' })
      .expect(201);
    const pickerToken = pickerReg.body.accessToken;

    const pickerProfile = await request(app)
      .post('/api/v1/pickers/register')
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({ fullName: 'Test Picker', mobile: '9999988888', addressLine: '12 Main St', city: 'Jaipur', pincode: '302001' })
      .expect(201);

    await request(app)
      .post('/api/v1/pickers/me/documents')
      .set('Authorization', `Bearer ${pickerToken}`)
      .attach('file', TINY_PNG, 'id.png')
      .expect(201);

    await request(app)
      .post(`/api/v1/admin/pickers/${pickerProfile.body.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED', reason: 'Verified in test' })
      .expect(200);

    // 5. Donor uploads photo, creates address, submits donation
    const uploadRes = await request(app)
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${donorToken}`)
      .attach('file', TINY_PNG, 'books.png')
      .expect(201);
    expect(uploadRes.body.url).toContain('/api/v1/uploads/');

    const addrRes = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        addressLine: '22 Park Ave',
        city: 'Jaipur',
        state: 'RJ',
        pincode: '302015',
        latitude: 26.9124,
        longitude: 75.7873,
      })
      .expect(201);

    const donRes = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: ngoMe.body.id,
        addressId: addrRes.body._id,
        pickupDate: new Date(Date.now() + 86400000).toISOString(),
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [{ categoryName: 'Books', itemName: 'Science Books', quantity: 5, unit: 'books', condition: 'GOOD' }],
        evidenceFileIds: [uploadRes.body.id],
      })
      .expect(201);
    const donationId = donRes.body.id;
    expect(donRes.body.itemPhotos.length).toBe(1);

    // 6. NGO accepts donation
    await request(app)
      .post(`/api/v1/ngos/me/donations/${donationId}/accept`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({})
      .expect(200);

    // 7. Picker picks job, arrives, uploads pickup proof, confirms pickup, starts transit, arrives NGO, uploads delivery proof, confirms delivery
    await request(app)
      .post(`/api/v1/pickers/donations/${donationId}/pick`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({})
      .expect(200);

    await request(app)
      .post(`/api/v1/pickers/assignments/${donationId}/arrive-pickup`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({})
      .expect(200);

    // Confirming pickup WITHOUT proof must fail with 400
    await request(app)
      .post(`/api/v1/pickers/assignments/${donationId}/confirm-pickup`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({})
      .expect(400);

    await request(app)
      .post(`/api/v1/pickers/assignments/${donationId}/pickup-proof`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .attach('file', TINY_PNG, 'pickup.png')
      .expect(201);

    await request(app)
      .post(`/api/v1/pickers/assignments/${donationId}/confirm-pickup`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({})
      .expect(200);

    await request(app)
      .post(`/api/v1/pickers/assignments/${donationId}/start-transit`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({})
      .expect(200);

    await request(app)
      .post(`/api/v1/pickers/assignments/${donationId}/arrive-delivery`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({})
      .expect(200);

    await request(app)
      .post(`/api/v1/pickers/assignments/${donationId}/delivery-proof`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .attach('file', TINY_PNG, 'delivery.png')
      .expect(201);

    const delivered = await request(app)
      .post(`/api/v1/pickers/assignments/${donationId}/confirm-delivery`)
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({})
      .expect(200);
    expect(delivered.body.status).toBe('DELIVERED');

    // 8. NGO confirms receipt & distributes
    await request(app)
      .post(`/api/v1/ngos/me/donations/${donationId}/confirm-receipt`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({})
      .expect(200);

    const completed = await request(app)
      .post(`/api/v1/ngos/me/donations/${donationId}/distribute`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ itemName: 'Science Books', distributedQuantity: 5, remainingQuantity: 0, unit: 'books', beneficiarySummary: '5 school students', markCompleted: true })
      .expect(200);
    expect(completed.body.status).toBe('COMPLETED');

    // 9. Donor tracks full timeline & proof photos
    const tracking = await request(app)
      .get(`/api/v1/donations/${donationId}/tracking`)
      .set('Authorization', `Bearer ${donorToken}`)
      .expect(200);
    expect(tracking.body.itemPhotos.length).toBe(1);
    expect(tracking.body.pickupProofPhotos.length).toBe(1);
    expect(tracking.body.deliveryProofPhotos.length).toBe(1);
    expect(tracking.body.distributions.length).toBe(1);
  });

  it('runs Marketplace flow: NGO requests product -> Donor buys & pays total -> NGO receives delivery, plus NGO adds picker', async () => {
    const ts = Date.now();
    const ngoLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'seva.vidya@arpiva.local', password: 'NgoSeedPassword123' })
      .expect(200);
    const ngoToken = ngoLogin.body.accessToken;
    const ngoMe = await request(app).get('/api/v1/ngos/me').set('Authorization', `Bearer ${ngoToken}`).expect(200);

    // NGO adds individual picker
    const newPicker = await request(app)
      .post('/api/v1/ngos/me/pickers')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        fullName: 'Individual NGO Picker',
        email: `ngopicker-${ts}@test.local`,
        mobile: `97${String(ts).slice(-8)}`,
        password: 'Password123',
        addressLine: '55 Ngo St',
        city: 'Jaipur',
        pincode: '302015',
      })
      .expect(201);
    expect(newPicker.body.verificationStatus).toBe('VERIFIED');

    // Browse Marketplace products
    const products = await request(app).get('/api/v1/products').expect(200);
    expect(products.body.length).toBeGreaterThanOrEqual(10);
    const chosen = products.body[0];

    // NGO adds Marketplace product to wishlist request
    await request(app)
      .post('/api/v1/ngos/requirements/from-marketplace')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ productId: chosen.id, requiredQuantity: 5 })
      .expect(201);

    // Register Donor & checkout Marketplace order
    const donorReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Mkt Donor', email: `mkt-${ts}@test.local`, password: 'Password123', role: 'DONOR' })
      .expect(201);
    const donorToken = donorReg.body.accessToken;

    const orderRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: ngoMe.body.id,
        items: [{ productId: chosen.id, quantity: 3 }],
        paymentMethod: 'CHECKOUT_SIMULATED',
        donorNote: 'For school students',
      })
      .expect(201);
    expect(orderRes.body.totalAmountInr).toBe(chosen.priceInr * 3);
    expect(orderRes.body.status).toBe('ORDERED');

    // NGO confirms delivery receipt
    const confirmed = await request(app)
      .post(`/api/v1/ngos/me/marketplace-orders/${orderRes.body._id}/confirm-delivery`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({})
      .expect(200);
    expect(confirmed.body.status).toBe('RECEIVED_BY_NGO');
  });

  it('runs Emergency Incident Relief flow: Browse seeded incidents -> Community appeal -> Admin verifies -> Donor donates -> Tracks contributions', async () => {
    const ts = Date.now();
    const listRes = await request(app).get('/api/v1/incidents').expect(200);
    expect(listRes.body.length).toBeGreaterThanOrEqual(3);

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahimahi3286@gmail.com', password: 'Arpiva,@11' })
      .expect(200);
    const adminToken = adminLogin.body.accessToken;

    const donorReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Relief Supporter', email: `rel-${ts}@test.local`, password: 'Password123', role: 'DONOR' })
      .expect(201);
    const donorToken = donorReg.body.accessToken;

    // Report new flood incident
    const repRes = await request(app)
      .post('/api/v1/incidents/report')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        title: `Test Flash Flood Relief ${ts}`,
        incidentType: 'FLOOD',
        location: 'Patna, Bihar',
        affectedFamiliesCount: 8,
        goalAmountInr: 40000,
        beneficiarySummary: '8 riverside homes affected',
        story: 'Urgent ration and shelter kits required.',
      })
      .expect(201);
    expect(repRes.body.verificationStatus).toBe('PENDING');

    // Admin approves & opens panel
    await request(app)
      .post(`/api/v1/admin/incidents/${repRes.body.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);

    // Donor contributes INR 1000
    const donRes = await request(app)
      .post(`/api/v1/incidents/${repRes.body.id}/donate`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ amountInr: 1000, message: 'Stay safe and strong!' })
      .expect(201);
    expect(donRes.body.campaign.raisedAmountInr).toBe(1000);
    expect(donRes.body.campaign.supportersCount).toBe(1);

    const myContribs = await request(app)
      .get('/api/v1/incidents/contributions/my')
      .set('Authorization', `Bearer ${donorToken}`)
      .expect(200);
    expect(myContribs.body.length).toBe(1);
  });

  it('supports NGO direct picker assignment and Animals & Birds items + amount donations', async () => {
    const ts = Date.now();
    // Login Karuna Jeev Animal Sanctuary & verify Animals & Birds Marketplace + Fund
    const karunaLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'karuna.jeev@arpiva.local', password: 'NgoSeedPassword123' })
      .expect(200);
    const ngoToken = karunaLogin.body.accessToken;
    const ngoMe = await request(app).get('/api/v1/ngos/me').set('Authorization', `Bearer ${ngoToken}`).expect(200);
    expect(ngoMe.body.organizationName).toContain('Karuna Jeev');

    const animalProds = await request(app).get('/api/v1/products?category=Animals%20%26%20Birds').expect(200);
    expect(animalProds.body.length).toBeGreaterThanOrEqual(4);

    // NGO adds picker individually
    const pickerRes = await request(app)
      .post('/api/v1/ngos/me/pickers')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        fullName: 'Sanctuary Runner',
        email: `sanctuary-pk-${ts}@test.local`,
        mobile: `96${String(ts).slice(-8)}`,
        password: 'Password123',
        addressLine: '12 Jeev Marg',
        city: 'Jaipur',
        pincode: '302020',
      })
      .expect(201);

    // Donor submits Animals & Birds item donation and contributes INR 250 to Animal Welfare campaign
    const donorReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Animal Friend', email: `animal-${ts}@test.local`, password: 'Password123', role: 'DONOR' })
      .expect(201);
    const donorToken = donorReg.body.accessToken;

    const addrRes = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        addressLine: '8 Bird Park',
        city: 'Jaipur',
        state: 'RJ',
        pincode: '302020',
        latitude: 26.8601,
        longitude: 75.7801,
      })
      .expect(201);

    const donRes = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: ngoMe.body.id,
        addressId: addrRes.body._id,
        pickupDate: new Date(Date.now() + 86400000).toISOString(),
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [{ categoryName: 'Animals & Birds', itemName: 'Millet Grain Bag', quantity: 2, unit: 'bags', condition: 'NEW' }],
      })
      .expect(201);

    // NGO accepts then directly assigns its picker
    await request(app)
      .post(`/api/v1/ngos/me/donations/${donRes.body.id}/accept`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({})
      .expect(200);

    const assigned = await request(app)
      .post(`/api/v1/ngos/me/donations/${donRes.body.id}/assign-picker`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ pickerId: pickerRes.body._id })
      .expect(200);
    expect(assigned.body.status).toBe('PICKER_ASSIGNED');

    // Donor donates amount to ANIMAL_WELFARE campaign
    const incidents = await request(app).get('/api/v1/incidents?type=ANIMAL_WELFARE').expect(200);
    expect(incidents.body.length).toBeGreaterThanOrEqual(1);
    const amtRes = await request(app)
      .post(`/api/v1/incidents/${incidents.body[0].id}/donate`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ amountInr: 250, message: 'Feed stray dogs & birds' })
      .expect(201);
    expect(amtRes.body.contribution.amountInr).toBe(250);
  });

  it('safely escapes regex search queries, rejects invalid donation items & short picker passwords, and guards Marketplace stock atomically', async () => {
    const ts = Date.now();
    // 1. Regex special-character search queries must return 200 rather than 500
    await request(app).get('/api/v1/ngos?search=%5Btest(').expect(200);
    await request(app).get('/api/v1/products?search=%5Btest(').expect(200);
    await request(app).get('/api/v1/incidents?search=%5Btest(').expect(200);

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahimahi3286@gmail.com', password: 'Arpiva,@11' })
      .expect(200);
    await request(app)
      .get('/api/v1/admin/users?search=%5Btest(')
      .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
      .expect(200);

    // 2. Reject short picker password on NGO picker creation
    const ngoLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'seva.vidya@arpiva.local', password: 'NgoSeedPassword123' })
      .expect(200);
    await request(app)
      .post('/api/v1/ngos/me/pickers')
      .set('Authorization', `Bearer ${ngoLogin.body.accessToken}`)
      .send({
        fullName: 'Short Pw Picker',
        email: `shortpw-${ts}@test.local`,
        mobile: `95${String(ts).slice(-8)}`,
        password: '123',
        addressLine: '1 Test St',
        city: 'Jaipur',
        pincode: '302001',
      })
      .expect(400);

    // 3. Reject empty itemName or zero quantity in POST /donations
    const donorReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Validation Donor', email: `val-${ts}@test.local`, password: 'Password123', role: 'DONOR' })
      .expect(201);
    const donorToken = donorReg.body.accessToken;

    const addrRes = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        addressLine: '22 Check Lane',
        city: 'Jaipur',
        state: 'RJ',
        pincode: '302001',
        latitude: 26.9124,
        longitude: 75.7873,
      })
      .expect(201);

    const ngosRes = await request(app).get('/api/v1/ngos').expect(200);
    const jaipurNgo = ngosRes.body.find((n) => n.city === 'Jaipur') || ngosRes.body[0];
    const targetNgoId = jaipurNgo.id;

    await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: targetNgoId,
        addressId: addrRes.body._id,
        pickupDate: new Date(Date.now() + 86400000).toISOString(),
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [{ categoryName: 'Clothes', itemName: '   ', quantity: 1, unit: 'pieces', condition: 'GOOD' }],
      })
      .expect(400);

    // 4. Atomic Marketplace stock guard + rollback across duplicate lines
    const prodsRes = await request(app).get('/api/v1/products').expect(200);
    const prod = prodsRes.body.find((p) => Number(p.stockQty) > 0);
    expect(prod).toBeTruthy();
    const initialStock = Number(prod.stockQty);

    await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: targetNgoId,
        items: [{ productId: prod.id, quantity: initialStock + 10 }],
      })
      .expect(400);

    // Duplicate lines summing above initialStock must roll back first decrement
    await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: targetNgoId,
        items: [
          { productId: prod.id, quantity: initialStock },
          { productId: prod.id, quantity: 1 },
        ],
      })
      .expect(400);

    const prodsAfterRes = await request(app).get('/api/v1/products').expect(200);
    const prodAfter = prodsAfterRes.body.find((p) => p.id === prod.id);
    expect(Number(prodAfter.stockQty)).toBe(initialStock);
  });

  it('enforces 50 km radius location matching for NGOs and Donors on listing and physical item donations', async () => {
    const ts = Date.now();
    // 1. Jaipur donor coordinates must return Jaipur NGOs (<= 50 km) and exclude Udaipur NGO (~335 km away)
    const jaipurNearby = await request(app)
      .get('/api/v1/ngos?lat=26.9124&lng=75.7873&radiusKm=50')
      .expect(200);
    expect(jaipurNearby.body.length).toBeGreaterThanOrEqual(2);
    expect(jaipurNearby.body.every((n) => typeof n.distanceKm === 'number' && n.distanceKm <= 50)).toBe(true);
    expect(jaipurNearby.body.some((n) => n.organizationName.includes('Asha Annapurna'))).toBe(false);

    // 2. Udaipur coordinates must return Udaipur NGO and exclude Jaipur NGOs
    const udaipurNearby = await request(app)
      .get('/api/v1/ngos?lat=24.5854&lng=73.7125&radiusKm=50')
      .expect(200);
    expect(udaipurNearby.body.some((n) => n.organizationName.includes('Asha Annapurna'))).toBe(true);
    expect(udaipurNearby.body.some((n) => n.organizationName.includes('Seva Vidya'))).toBe(false);

    // 3. NGO registration without latitude/longitude must fail with 400
    const ngoReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Geo NGO', email: `geongo-${ts}@test.local`, password: 'Password123', role: 'NGO' })
      .expect(201);
    await request(app)
      .post('/api/v1/ngos/register')
      .set('Authorization', `Bearer ${ngoReg.body.accessToken}`)
      .send({ organizationName: 'No Coords NGO', location: 'Jaipur', description: 'Missing coords' })
      .expect(400);
    await request(app)
      .post('/api/v1/ngos/register')
      .set('Authorization', `Bearer ${ngoReg.body.accessToken}`)
      .send({
        organizationName: 'Geo Verified Test NGO',
        location: 'Jaipur, Rajasthan',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302015',
        latitude: 26.905,
        longitude: 75.79,
        description: 'Pinned within Jaipur',
      })
      .expect(201);

    // 4. Donor address without coordinates must fail with 400
    const donorReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Geo Donor', email: `geodonor-${ts}@test.local`, password: 'Password123', role: 'DONOR' })
      .expect(201);
    const donorToken = donorReg.body.accessToken;

    await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ addressLine: '1 Missing Coords', city: 'Jaipur', state: 'RJ', pincode: '302001' })
      .expect(400);

    // Save Jaipur pickup address
    const jprAddr = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        addressLine: '55 MI Road',
        city: 'Jaipur',
        state: 'RJ',
        pincode: '302001',
        latitude: 26.9124,
        longitude: 75.7873,
      })
      .expect(201);

    // 5. Reject item donation to Udaipur NGO (> 50 km away)
    const udaipurNgo = udaipurNearby.body.find((n) => n.organizationName.includes('Asha Annapurna'));
    const farReject = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: udaipurNgo.id,
        addressId: jprAddr.body._id,
        pickupDate: new Date(Date.now() + 86400000).toISOString(),
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [{ categoryName: 'Food', itemName: 'Dry Rations', quantity: 2, unit: 'packs', condition: 'NEW' }],
      })
      .expect(400);
    expect(farReject.body.message).toContain('50 km');

    // 6. Allow item donation to Jaipur NGO (<= 50 km) and persist distanceKm
    const nearNgo = jaipurNearby.body[0];
    const okDonation = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: nearNgo.id,
        addressId: jprAddr.body._id,
        pickupDate: new Date(Date.now() + 86400000).toISOString(),
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [{ categoryName: 'Books', itemName: 'Story Books', quantity: 3, unit: 'books', condition: 'GOOD' }],
      })
      .expect(201);
    expect(typeof okDonation.body.distanceKm).toBe('number');
    expect(okDonation.body.distanceKm).toBeLessThanOrEqual(50);
  });

  it('sorts incidents by live GPS distance, broadcasts real-time SSE events, and records live responder updates', async () => {
    const { default: http } = await import('node:http');
    const ts = Date.now();

    // 1. Query incidents with Jaipur live GPS coords -> nearest incident within 50 km comes first
    const nearbyIncs = await request(app).get('/api/v1/incidents?lat=26.9124&lng=75.7873').expect(200);
    expect(nearbyIncs.body.length).toBeGreaterThanOrEqual(4);
    expect(nearbyIncs.body[0].within50Km).toBe(true);
    expect(nearbyIncs.body[0].distanceKm).toBeLessThanOrEqual(50);

    const onlyLocal = await request(app).get('/api/v1/incidents?lat=26.9124&lng=75.7873&onlyNearby=true&radiusKm=50').expect(200);
    expect(onlyLocal.body.every((i) => i.distanceKm <= 50)).toBe(true);

    // 2. Donor reports geo-tagged crisis; Admin logs in; verified NGO dispatches real-time response over live SSE
    const donorReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Live Reporter', email: `reporter-${ts}@test.local`, password: 'Password123', role: 'DONOR' })
      .expect(201);
    const repRes = await request(app)
      .post('/api/v1/incidents/report')
      .set('Authorization', `Bearer ${donorReg.body.accessToken}`)
      .send({
        title: `Live GPS Flash Flood ${ts}`,
        incidentType: 'FLOOD',
        location: 'Sodala, Jaipur',
        latitude: 26.898,
        longitude: 75.77,
        affectedFamiliesCount: 6,
        goalAmountInr: 35000,
        beneficiarySummary: '6 flooded homes near Sodala underpass',
        story: 'Urgent dry food and rescue support required.',
      })
      .expect(201);
    expect(repRes.body.latitude).toBe(26.898);

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahimahi3286@gmail.com', password: 'Arpiva,@11' })
      .expect(200);
    await request(app)
      .post(`/api/v1/admin/incidents/${repRes.body.id}/verify`)
      .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);

    const ngoLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'seva.vidya@arpiva.local', password: 'NgoSeedPassword123' })
      .expect(200);

    // Connect real SSE stream and verify real-time push on POST /incidents/:id/respond
    const srv = http.createServer(app);
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const { port } = srv.address();
    const ac = new AbortController();
    try {
      const sseResp = await fetch(`http://127.0.0.1:${port}/api/v1/incidents/stream`, { signal: ac.signal });
      expect(sseResp.status).toBe(200);
      const reader = sseResp.body.getReader();
      const decoder = new TextDecoder();

      const firstChunk = await reader.read();
      expect(decoder.decode(firstChunk.value)).toContain('event: connected');

      const respondRes = await request(app)
        .post(`/api/v1/incidents/${repRes.body.id}/respond`)
        .set('Authorization', `Bearer ${ngoLogin.body.accessToken}`)
        .send({
          status: 'ON_SITE',
          message: 'Volunteer team arrived on site with water and ration packs.',
          latitude: 26.8982,
          longitude: 75.7705,
        })
        .expect(201);
      expect(respondRes.body.responseStatus).toBe('ON_SITE');
      expect(respondRes.body.liveResponses[0].responderName).toContain('Seva Vidya');

      const secondChunk = await reader.read();
      const sseText = decoder.decode(secondChunk.value);
      expect(sseText).toContain('event: incident_response');
      expect(sseText).toContain('ON_SITE');
      await reader.cancel();
    } finally {
      ac.abort();
      await new Promise((resolve) => srv.close(resolve));
    }
  });

  it('enforces one-time approve guards, protects ADMIN accounts from suspension, and validates PATCH /donations/:id items', async () => {
    const ts = Date.now();
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'mahimahi3286@gmail.com', password: 'Arpiva,@11' })
      .expect(200);
    const adminToken = adminLogin.body.accessToken;
    const adminId = adminLogin.body.user.id;

    // 1. Admin cannot be suspended
    await request(app)
      .patch(`/api/v1/admin/users/${adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ active: false, reason: 'Self-disable attempt' })
      .expect(403);

    // 2. Seeded verified NGO cannot be re-approved while already VERIFIED
    const ngos = await request(app).get('/api/v1/admin/ngos').set('Authorization', `Bearer ${adminToken}`).expect(200);
    const verifiedNgo = ngos.body.find((n) => n.verificationStatus === 'VERIFIED');
    expect(verifiedNgo).toBeTruthy();
    await request(app)
      .post(`/api/v1/admin/ngos/${verifiedNgo._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(400);

    // 3. Verified picker cannot be re-approved while already VERIFIED
    const pkUser = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'OneTime Picker', email: `otp-${ts}@test.local`, password: 'Password123', role: 'PICKER' })
      .expect(201);
    const pkProfile = await request(app)
      .post('/api/v1/pickers/register')
      .set('Authorization', `Bearer ${pkUser.body.accessToken}`)
      .send({ fullName: 'OneTime Picker', mobile: `94${String(ts).slice(-8)}`, addressLine: '1 Road', city: 'Jaipur', pincode: '302001' })
      .expect(201);
    await request(app)
      .post(`/api/v1/admin/pickers/${pkProfile.body.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);
    await request(app)
      .post(`/api/v1/admin/pickers/${pkProfile.body.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(400);

    // 4. Verified incident cannot be re-approved while already VERIFIED
    const incs = await request(app).get('/api/v1/admin/incidents').set('Authorization', `Bearer ${adminToken}`).expect(200);
    const verifiedInc = incs.body.find((i) => i.verificationStatus === 'VERIFIED');
    expect(verifiedInc).toBeTruthy();
    await request(app)
      .post(`/api/v1/admin/incidents/${verifiedInc._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(400);

    // 5. PATCH /donations/:id rejects empty itemName or invalid quantity
    const donorReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'Patch Donor', email: `patchd-${ts}@test.local`, password: 'Password123', role: 'DONOR' })
      .expect(201);
    const donorToken = donorReg.body.accessToken;
    const addr = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ addressLine: '10 MI Rd', city: 'Jaipur', state: 'RJ', pincode: '302001', latitude: 26.9124, longitude: 75.7873 })
      .expect(201);
    const pubNgos = await request(app).get('/api/v1/ngos?lat=26.9124&lng=75.7873&radiusKm=50').expect(200);
    const don = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: pubNgos.body[0].id,
        addressId: addr.body._id,
        pickupDate: new Date(Date.now() + 86400000).toISOString(),
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [{ categoryName: 'Books', itemName: 'Notebooks', quantity: 2, unit: 'packs', condition: 'NEW' }],
      })
      .expect(201);
    await request(app)
      .patch(`/api/v1/donations/${don.body.id}`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ items: [{ categoryName: 'Books', itemName: '   ', quantity: 0 }] })
      .expect(400);
  });

  it('exposes liveness, readiness, DB pool status, indexes, injection defense, and structured field errors', async () => {
    const health = await request(app).get('/api/v1/health').expect(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.database.status).toBe('up');
    expect(health.body.database.pool.maxPoolSize).toBeGreaterThanOrEqual(2);
    expect(health.body.storage.status).toBe('ok');

    const live = await request(app).get('/api/v1/health/live').expect(200);
    expect(live.body.status).toBe('alive');

    const ready = await request(app).get('/api/v1/health/ready').expect(200);
    expect(ready.body.ready).toBe(true);

    // Sync & verify custom database indexes exist on core collections
    await Promise.all([
      mongoose.model('User').syncIndexes(),
      mongoose.model('Ngo').syncIndexes(),
      mongoose.model('Donation').syncIndexes(),
      mongoose.model('IncidentCampaign').syncIndexes(),
      mongoose.model('MarketplaceOrder').syncIndexes(),
      mongoose.model('Notification').syncIndexes(),
    ]);
    const donIndexes = await mongoose.model('Donation').collection.indexes();
    expect(donIndexes.some((idx) => idx.key?.ngoId === 1 && idx.key?.status === 1)).toBe(true);
    expect(donIndexes.some((idx) => idx.key?.['assignments.pickerId'] === 1)).toBe(true);

    // NoSQL operator injection ($ne / $gt) & dot-path traversal blocked with 400
    await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: { $ne: null }, password: { $gt: '' } })
      .expect(400);
    await request(app)
      .get('/api/v1/ngos?filter[$where]=1')
      .expect(400);
    await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'a@b.com', 'profile.role': 'ADMIN', password: 'Password123' })
      .expect(400);

    // SQL injection probes in auth/search blocked with 400
    await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: "' OR '1'='1", password: 'Password123' })
      .expect(400);
    await request(app)
      .get('/api/v1/ngos?search=test%20UNION%20SELECT%20passwordHash%20FROM%20users')
      .expect(400);
    await request(app)
      .get('/api/v1/ngos?search=x%3B%20DROP%20TABLE%20users%3B--')
      .expect(400);

    // Zod validation errors expose descriptive fieldErrors
    const badReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'A', email: 'not-an-email', password: 'short' })
      .expect(400);
    expect(badReg.body.fieldErrors).toBeTruthy();
    expect(badReg.body.fieldErrors.fullName).toBeTruthy();
    expect(badReg.body.fieldErrors.email).toBeTruthy();
    expect(badReg.body.fieldErrors.password).toBeTruthy();
  });
});
