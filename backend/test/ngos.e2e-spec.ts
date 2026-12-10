import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import {
  DonationStatus,
  Prisma,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');

function createPhase5PrismaMock() {
  const adminId = randomUUID();
  const users: any[] = [
    {
      id: adminId,
      fullName: 'Platform Admin',
      email: 'admin@arpiva.local',
      mobile: '9999999999',
      passwordHash: 'seeded-hash',
      role: UserRole.ADMIN,
      active: true,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];
  const profiles: any[] = [];
  const addresses: any[] = [];
  const refreshTokens: any[] = [];
  const ngos: any[] = [];
  const ngoDocuments: any[] = [];
  const ngoRequirements: any[] = [];
  const ngoRequirementItems: any[] = [];
  const auditLogs: any[] = [];

  const catBooksId = randomUUID();
  const categories: any[] = [
    {
      id: catBooksId,
      categoryName: 'Books',
      description: 'Textbooks',
      isActive: true,
      createdAt: new Date(),
    },
  ];

  const donations: any[] = [];
  const donationItems: any[] = [];
  const statusEvents: any[] = [];
  const distributionRecords: any[] = [];
  const evidenceFiles: any[] = [];
  const notifications: any[] = [];

  const attachUser = (u: any, select?: any) => {
    const full = {
      ...u,
      profile: profiles.find((p) => p.userId === u.id) ?? null,
      addresses: addresses.filter((a) => a.userId === u.id),
    };
    if (select && !select.passwordHash) {
      const { passwordHash: _ignored, ...rest } = full;
      return rest;
    }
    return full;
  };

  const hydrateNgo = (n: any) => ({
    ...n,
    user: users.find((u) => u.id === n.userId) ?? null,
    documents: ngoDocuments.filter((d) => d.ngoId === n.id),
    requirements: ngoRequirements
      .filter((r) => r.ngoId === n.id)
      .map((r) => ({
        ...r,
        items: ngoRequirementItems
          .filter((i) => i.requirementId === r.id)
          .map((i) => ({
            ...i,
            category: categories.find((c) => c.id === i.categoryId) ?? null,
          })),
      })),
  });

  const hydrateDonation = (d: any) => ({
    ...d,
    donor: users.find((u) => u.id === d.donorId) ?? null,
    ngo: ngos.find((n) => n.id === d.ngoId) ?? null,
    address: addresses.find((a) => a.id === d.addressId) ?? null,
    items: donationItems
      .filter((i) => i.donationId === d.id)
      .map((i) => ({
        ...i,
        category: categories.find((c) => c.id === i.categoryId) ?? null,
      })),
    evidenceFiles: evidenceFiles.filter((e) => e.donationId === d.id),
    statusEvents: statusEvents.filter((s) => s.donationId === d.id),
    distributions: distributionRecords.filter((r) => r.donationId === d.id),
    assignments: [],
  });

  const prisma: any = {
    checkConnection: async () => ({ connected: true, latencyMs: 1 }),
    user: {
      create: async ({ data, select }: any) => {
        if (users.some((u) => u.email === data.email)) {
          throw new Prisma.PrismaClientKnownRequestError('Unique', {
            code: 'P2002',
            clientVersion: '6.19.3',
          });
        }
        const user = {
          id: randomUUID(),
          fullName: data.fullName,
          email: data.email,
          mobile: data.mobile ?? null,
          passwordHash: data.passwordHash,
          role: data.role ?? UserRole.DONOR,
          active: true,
          emailVerified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        users.push(user);
        if (data.profile?.create) {
          profiles.push({ id: randomUUID(), userId: user.id, language: 'English' });
        }
        return attachUser(user, select);
      },
      findUnique: async ({ where, select }: any) => {
        const match = users.find((u) => u.id === where.id);
        return match ? attachUser(match, select) : null;
      },
    },
    refreshToken: {
      create: async ({ data }: any) => {
        const r = { id: randomUUID(), ...data, revokedAt: null };
        refreshTokens.push(r);
        return r;
      },
    },
    category: {
      findMany: async ({ where }: any) =>
        categories.filter((c) => {
          if (where?.isActive !== undefined && c.isActive !== where.isActive) return false;
          if (where?.id?.in && !where.id.in.includes(c.id)) return false;
          return true;
        }),
    },
    address: {
      create: async ({ data }: any) => {
        const a = { id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() };
        addresses.push(a);
        return a;
      },
      findUnique: async ({ where }: any) => addresses.find((a) => a.id === where.id) ?? null,
      updateMany: async () => ({ count: 0 }),
    },
    ngo: {
      findUnique: async ({ where }: any) => {
        const match = ngos.find(
          (n) => (where.id && n.id === where.id) || (where.userId && n.userId === where.userId),
        );
        return match ? hydrateNgo(match) : null;
      },
      findMany: async ({ where }: any) => {
        return ngos
          .filter((n) => {
            if (where?.isActive !== undefined && n.isActive !== where.isActive) return false;
            if (where?.verificationStatus && n.verificationStatus !== where.verificationStatus) {
              return false;
            }
            return true;
          })
          .map(hydrateNgo);
      },
      create: async ({ data }: any) => {
        const ngo = {
          id: randomUUID(),
          ...data,
          rejectionReason: null,
          verifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        ngos.push(ngo);
        return hydrateNgo(ngo);
      },
      update: async ({ where, data }: any) => {
        const ngo = ngos.find(
          (n) => (where.id && n.id === where.id) || (where.userId && n.userId === where.userId),
        );
        Object.assign(ngo, data, { updatedAt: new Date() });
        return hydrateNgo(ngo);
      },
    },
    ngoDocument: {
      create: async ({ data }: any) => {
        const doc = {
          id: randomUUID(),
          ...data,
          verificationStatus: VerificationStatus.PENDING,
          uploadedAt: new Date(),
        };
        ngoDocuments.push(doc);
        return doc;
      },
      findUnique: async ({ where, include }: any) => {
        const doc = ngoDocuments.find((d) => d.id === where.id);
        if (!doc) return null;
        if (include?.ngo) {
          const ngo = ngos.find((n) => n.id === doc.ngoId);
          return { ...doc, ngo };
        }
        return doc;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const d of ngoDocuments) {
          if (d.ngoId === where.ngoId) {
            Object.assign(d, data);
            count++;
          }
        }
        return { count };
      },
    },
    ngoRequirement: {
      create: async ({ data }: any) => {
        const req = {
          id: randomUUID(),
          ngoId: data.ngoId,
          title: data.title,
          description: data.description,
          status: 'ACTIVE',
          requiredBy: data.requiredBy ?? null,
          createdAt: new Date(),
        };
        ngoRequirements.push(req);
        for (const item of data.items.create) {
          ngoRequirementItems.push({
            id: randomUUID(),
            requirementId: req.id,
            ...item,
            receivedQuantity: 0,
          });
        }
        return {
          ...req,
          items: ngoRequirementItems
            .filter((i) => i.requirementId === req.id)
            .map((i) => ({ ...i, category: categories.find((c) => c.id === i.categoryId) })),
        };
      },
      findMany: async ({ where }: any) =>
        ngoRequirements
          .filter((r) => r.ngoId === where.ngoId)
          .map((r) => ({
            ...r,
            items: ngoRequirementItems
              .filter((i) => i.requirementId === r.id)
              .map((i) => ({ ...i, category: categories.find((c) => c.id === i.categoryId) })),
          })),
      findUnique: async ({ where }: any) =>
        ngoRequirements.find((r) => r.id === where.id) ?? null,
      update: async ({ where, data }: any) => {
        const req = ngoRequirements.find((r) => r.id === where.id);
        Object.assign(req, data);
        return req;
      },
    },
    auditLog: {
      create: async ({ data }: any) => {
        const log = { id: randomUUID(), ...data, createdAt: new Date() };
        auditLogs.push(log);
        return log;
      },
    },
    donation: {
      create: async ({ data }: any) => {
        const d = {
          id: randomUUID(),
          donationCode: data.donationCode,
          donorId: data.donorId,
          ngoId: data.ngoId,
          addressId: data.addressId,
          description: data.description,
          pickupDate: data.pickupDate,
          pickupTimeSlot: data.pickupTimeSlot,
          status: data.status,
          idempotencyKey: data.idempotencyKey ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        donations.push(d);
        for (const item of data.items.create) {
          donationItems.push({ id: randomUUID(), donationId: d.id, ...item });
        }
        statusEvents.push({
          id: randomUUID(),
          donationId: d.id,
          ...data.statusEvents.create,
          createdAt: new Date(),
        });
        return hydrateDonation(d);
      },
      findMany: async ({ where }: any) =>
        donations
          .filter((d) => {
            if (where?.ngoId && d.ngoId !== where.ngoId) return false;
            if (where?.status) {
              if (typeof where.status === 'string' && d.status !== where.status) return false;
              if (where.status.in && !where.status.in.includes(d.status)) return false;
            }
            return true;
          })
          .map(hydrateDonation),
      count: async ({ where }: any) =>
        donations.filter((d) => {
          if (where?.ngoId && d.ngoId !== where.ngoId) return false;
          if (where?.status) {
            if (typeof where.status === 'string' && d.status !== where.status) return false;
            if (where.status.in && !where.status.in.includes(d.status)) return false;
          }
          return true;
        }).length,
      findUnique: async ({ where }: any) => {
        const d = donations.find((item) => item.id === where.id);
        return d ? hydrateDonation(d) : null;
      },
      findUniqueOrThrow: async ({ where }: any) => {
        const d = donations.find((item) => item.id === where.id);
        return hydrateDonation(d);
      },
      update: async ({ where, data }: any) => {
        const d = donations.find((item) => item.id === where.id);
        Object.assign(d, data, { updatedAt: new Date() });
        return hydrateDonation(d);
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const d of donations) {
          if (d.id === where.id && d.ngoId === where.ngoId && d.status === where.status) {
            Object.assign(d, data, { updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      },
    },
    donationStatusEvent: {
      create: async ({ data }: any) => {
        const ev = { id: randomUUID(), ...data, createdAt: new Date() };
        statusEvents.push(ev);
        return ev;
      },
      findMany: async ({ where }: any) =>
        statusEvents
          .filter((ev) => {
            if (where?.donation?.ngoId) {
              const d = donations.find((x) => x.id === ev.donationId);
              return d?.ngoId === where.donation.ngoId;
            }
            return true;
          })
          .map((ev) => ({
            ...ev,
            donation: donations.find((d) => d.id === ev.donationId) ?? null,
          })),
    },
    distributionRecord: {
      create: async ({ data }: any) => {
        const rec = { id: randomUUID(), ...data, createdAt: new Date() };
        distributionRecords.push(rec);
        return rec;
      },
      findMany: async ({ where }: any) =>
        distributionRecords.filter((r) => !where?.ngoId || r.ngoId === where.ngoId),
    },
    evidenceFile: {
      create: async ({ data }: any) => {
        const ev = { id: randomUUID(), ...data, createdAt: new Date() };
        evidenceFiles.push(ev);
        return ev;
      },
    },
    notification: {
      create: async ({ data }: any) => {
        const n = { id: randomUUID(), ...data, isRead: false, createdAt: new Date() };
        notifications.push(n);
        return n;
      },
    },
    donationAssignment: {
      findFirst: async () => null,
    },
    pickupJob: {
      upsert: async () => ({}),
    },
    $transaction: async (cb: (tx: any) => Promise<any>) => cb(prisma),
  };

  return { prisma, adminId, catBooksId, auditLogs, donations };
}

describe('Phase 5 NGO Management, Admin Verification & Acceptance (e2e)', () => {
  let app: INestApplication<App>;
  let tempStorageDir: string;
  let adminToken: string;
  let catBooksId: string;
  let auditLogs: any[];
  let mockDonations: any[];

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'arpiva-phase5-'));
    process.env.STORAGE_ROOT = tempStorageDir;
    process.env.JWT_ACCESS_SECRET = 'e2e-phase5-jwt-access-secret-min-32-chars';

    const mock = createPhase5PrismaMock();
    catBooksId = mock.catBooksId;
    auditLogs = mock.auditLogs;
    mockDonations = mock.donations;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mock.prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    const jwt = moduleFixture.get(JwtService);
    adminToken = await jwt.signAsync({
      sub: mock.adminId,
      email: 'admin@arpiva.local',
      role: UserRole.ADMIN,
    });
  });

  afterEach(async () => {
    await app.close();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  it('completes NGO registration, document privacy, Admin verification, requirements, and NGO donation acceptance/rejection', async () => {
    const donorReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Donor One',
        email: 'donor@example.com',
        password: 'Password123',
      })
      .expect(201);
    const donorToken = donorReg.body.accessToken as string;

    const ngoReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Seva Coordinator',
        email: 'ngo1@example.com',
        password: 'Password123',
        role: 'NGO',
      })
      .expect(201);
    const ngoToken = ngoReg.body.accessToken as string;

    const ngo2Reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Other NGO',
        email: 'ngo2@example.com',
        password: 'Password123',
        role: 'NGO',
      })
      .expect(201);
    const ngo2Token = ngo2Reg.body.accessToken as string;

    // Register NGO profile (starts PENDING)
    const ngoCreate = await request(app.getHttpServer())
      .post('/api/v1/ngos/register')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        organizationName: 'Seva Vidya Trust',
        registrationNumber: 'REG-2026-01',
        description: 'Supporting primary schools with books and stationery.',
        location: 'Jaipur',
        acceptedCategories: ['Books'],
      })
      .expect(201);
    const ngoId = ngoCreate.body.id as string;
    expect(ngoCreate.body.verificationStatus).toBe(VerificationStatus.PENDING);
    expect(ngoCreate.body.isVerified).toBe(false);

    // Upload private NGO registration PDF document
    const docRes = await request(app.getHttpServer())
      .post('/api/v1/ngos/me/documents')
      .set('Authorization', `Bearer ${ngoToken}`)
      .field('documentType', 'REGISTRATION_CERT')
      .attach('file', VALID_PDF_BUFFER, {
        filename: 'cert.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    const docId = docRes.body.id as string;

    // Donor & other NGO cannot access private document (403); owning NGO & Admin can (200)
    await request(app.getHttpServer())
      .get(`/api/v1/ngos/me/documents/${docId}`)
      .set('Authorization', `Bearer ${donorToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/ngos/me/documents/${docId}`)
      .set('Authorization', `Bearer ${ngo2Token}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/ngos/me/documents/${docId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Non-admin cannot verify NGO
    await request(app.getHttpServer())
      .post(`/api/v1/admin/ngos/${ngoId}/verify`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ status: 'VERIFIED' })
      .expect(403);

    // Unverified NGO cannot publish requirements
    await request(app.getHttpServer())
      .post('/api/v1/ngo-requirements')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        title: 'School Drive',
        items: [
          {
            categoryId: catBooksId,
            itemName: 'Story Books',
            requiredQuantity: 25,
            unit: 'books',
          },
        ],
      })
      .expect(403);

    // Admin approves NGO
    const verifyRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/ngos/${ngoId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);
    expect(verifyRes.body.isVerified).toBe(true);
    expect(auditLogs).toHaveLength(1);

    // Verified NGO publishes requirement
    const reqRes = await request(app.getHttpServer())
      .post('/api/v1/ngo-requirements')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        title: 'School Drive',
        items: [
          {
            categoryId: catBooksId,
            itemName: 'Story Books',
            requiredQuantity: 25,
            unit: 'books',
          },
        ],
      })
      .expect(201);
    expect(reqRes.body.items).toHaveLength(1);

    // Donor adds address & submits two donations to verified NGO
    const addrRes = await request(app.getHttpServer())
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        addressLine: '10 Park Lane',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
      })
      .expect(201);

    const don1 = await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId,
        addressId: addrRes.body.id,
        pickupDate: '2026-12-20T10:00:00.000Z',
        pickupTimeSlot: '09:00 AM - 12:00 PM',
        items: [
          {
            categoryId: catBooksId,
            itemName: 'Class 5 Readers',
            quantity: 10,
            unit: 'books',
            condition: 'GOOD',
          },
        ],
      })
      .expect(201);

    const don2 = await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId,
        addressId: addrRes.body.id,
        pickupDate: '2026-12-21T10:00:00.000Z',
        pickupTimeSlot: '09:00 AM - 12:00 PM',
        items: [
          {
            categoryId: catBooksId,
            itemName: 'Damaged Old Papers',
            quantity: 3,
            unit: 'boxes',
            condition: 'USABLE',
          },
        ],
      })
      .expect(201);

    // NGO views incoming donations
    const incomingRes = await request(app.getHttpServer())
      .get('/api/v1/ngos/me/donations?status=PENDING')
      .set('Authorization', `Bearer ${ngoToken}`)
      .expect(200);
    expect(incomingRes.body).toHaveLength(2);

    // Donor cannot accept donation
    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/accept`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({})
      .expect(403);

    // NGO accepts donation 1
    const acceptRes = await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/accept`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ remarks: 'Accepted for school library.' })
      .expect(200);
    expect(acceptRes.body.status).toBe(DonationStatus.ACCEPTED);

    // Duplicate accept rejected
    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/accept`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({})
      .expect(400);

    // NGO rejects donation 2 with reason
    const rejectRes = await request(app.getHttpServer())
      .post(`/api/v1/donations/${don2.body.id}/reject`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ reason: 'We currently cannot accept damaged scrap paper.' })
      .expect(200);
    expect(rejectRes.body.status).toBe(DonationStatus.REJECTED);

    // Stage 2: NGO Dashboard & Donation Detail
    const dashRes = await request(app.getHttpServer())
      .get('/api/v1/ngos/me/dashboard')
      .set('Authorization', `Bearer ${ngoToken}`)
      .expect(200);
    expect(dashRes.body.totalRequests).toBe(2);
    expect(dashRes.body.acceptedDonations).toBe(1);

    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/ngos/me/donations/${don1.body.id}`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .expect(200);
    expect(detailRes.body.id).toBe(don1.body.id);

    // Simulate delivery completion by picker so NGO can confirm receipt & distribute
    const d1 = mockDonations.find((item) => item.id === don1.body.id);
    d1.status = DonationStatus.DELIVERED;

    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/confirm-receipt`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ remarks: 'Verified 10 books received' })
      .expect(200);

    const itemId = don1.body.items[0].id as string;

    // Over-distribution must be rejected (11 > 10)
    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/distributions`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        donationItemId: itemId,
        distributedQuantity: 11,
        distributionDate: '2026-12-22',
      })
      .expect(400);

    // Partial distribution (6 of 10) moves status to DISTRIBUTED
    const dist1 = await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/distributions`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        donationItemId: itemId,
        distributedQuantity: 6,
        beneficiaryCount: 6,
        beneficiarySummary: 'Class 5 students',
        distributionDate: '2026-12-22',
      })
      .expect(201);
    expect(dist1.body.remainingQuantity).toBe(4);

    // Cannot complete while 4 remain
    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/complete`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({})
      .expect(400);

    // Distribute remaining 4 and complete
    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/distributions`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        donationItemId: itemId,
        distributedQuantity: 4,
        beneficiaryCount: 4,
        distributionDate: '2026-12-23',
      })
      .expect(201);

    const completeRes = await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don1.body.id}/complete`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ remarks: 'All 10 books distributed.' })
      .expect(200);
    expect(completeRes.body.status).toBe(DonationStatus.COMPLETED);

    // NGO Reports summary
    const repRes = await request(app.getHttpServer())
      .get('/api/v1/ngos/me/reports')
      .set('Authorization', `Bearer ${ngoToken}`)
      .expect(200);
    expect(repRes.body.totalDonations).toBe(2);
    expect(repRes.body.totalDistributedUnits).toBe(10);
    expect(repRes.body.totalBeneficiaries).toBe(10);
  });
});
