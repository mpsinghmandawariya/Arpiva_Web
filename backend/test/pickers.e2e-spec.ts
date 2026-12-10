import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AssignmentStatus,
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

// Valid minimal 1x1 PNG buffer matching magic bytes
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8ffff3f0005fe02fea73581840000000049454e44ae426082',
  'hex',
);

function createPhase6PrismaMock() {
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
  const pickerProfiles: any[] = [];
  const pickerDocuments: any[] = [];
  const assignments: any[] = [];
  const pickupJobs: any[] = [];
  const notifications: any[] = [];
  const auditLogs: any[] = [];

  const catClothesId = randomUUID();
  const categories: any[] = [
    {
      id: catClothesId,
      categoryName: 'Clothes',
      description: 'Clean garments',
      isActive: true,
      createdAt: new Date(),
    },
  ];

  const donations: any[] = [];
  const donationItems: any[] = [];
  const evidenceFiles: any[] = [];
  const statusEvents: any[] = [];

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

  const hydratePicker = (p: any) => ({
    ...p,
    user: users.find((u) => u.id === p.userId) ?? null,
    documents: pickerDocuments.filter((d) => d.pickerId === p.id),
    assignments: assignments
      .filter((a) => a.pickerId === p.id)
      .map((a) => ({
        ...a,
        donation: donations.find((d) => d.id === a.donationId) ?? null,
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
    evidenceFiles: evidenceFiles.filter((f) => f.donationId === d.id),
    statusEvents: statusEvents
      .filter((e) => e.donationId === d.id)
      .map((e) => ({
        ...e,
        actor: users.find((u) => u.id === e.updatedBy) ?? null,
      })),
    assignments: assignments
      .filter((a) => a.donationId === d.id)
      .map((a) => ({
        ...a,
        picker: pickerProfiles.find((p) => p.id === a.pickerId) ?? null,
        pickupJob: pickupJobs.find((j) => j.assignmentId === a.id) ?? null,
      })),
  });

  const hydrateAssignment = (a: any) => {
    const donation = donations.find((d) => d.id === a.donationId);
    const picker = pickerProfiles.find((p) => p.id === a.pickerId);
    return {
      ...a,
      picker: picker ?? null,
      pickupJob: pickupJobs.find((j) => j.assignmentId === a.id) ?? null,
      donation: donation ? hydrateDonation(donation) : null,
    };
  };

  const prisma: any = {
    user: {
      findUnique: async ({ where, select }: any) => {
        const match = users.find(
          (u) =>
            (where.id && u.id === where.id) ||
            (where.email && u.email === where.email),
        );
        return match ? attachUser(match, select) : null;
      },
      findUniqueOrThrow: async ({ where, select }: any) => {
        const match = users.find((u) => u.id === where.id);
        if (!match) throw new Error('User not found');
        return attachUser(match, select);
      },
      create: async ({ data, select }: any) => {
        if (users.some((u) => u.email === data.email)) {
          throw new Prisma.PrismaClientKnownRequestError('Duplicate', {
            code: 'P2002',
            clientVersion: '6.19.3',
          });
        }
        const newUser = {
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
        users.push(newUser);
        if (data.profile?.create) {
          profiles.push({
            id: randomUUID(),
            userId: newUser.id,
            ...data.profile.create,
          });
        }
        return attachUser(newUser, select);
      },
    },
    refreshToken: {
      create: async ({ data }: any) => {
        const t = { id: randomUUID(), ...data, revokedAt: null, createdAt: new Date() };
        refreshTokens.push(t);
        return t;
      },
    },
    category: {
      findUnique: async ({ where }: any) =>
        categories.find((c) => c.id === where.id) ?? null,
      findMany: async () => categories,
    },
    address: {
      create: async ({ data }: any) => {
        const a = { id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() };
        addresses.push(a);
        return a;
      },
      findUnique: async ({ where }: any) =>
        addresses.find((a) => a.id === where.id) ?? null,
      updateMany: async () => ({ count: 0 }),
    },
    ngo: {
      findUnique: async ({ where }: any) => {
        const match = ngos.find(
          (n) =>
            (where.id && n.id === where.id) ||
            (where.userId && n.userId === where.userId),
        );
        return match
          ? {
              ...match,
              documents: ngoDocuments.filter((d) => d.ngoId === match.id),
              requirements: ngoRequirements.filter((r) => r.ngoId === match.id),
            }
          : null;
      },
      findMany: async () => ngos,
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
        return ngo;
      },
      update: async ({ where, data }: any) => {
        const ngo = ngos.find((n) => n.id === where.id);
        Object.assign(ngo, data, { updatedAt: new Date() });
        return {
          ...ngo,
          documents: ngoDocuments.filter((d) => d.ngoId === ngo.id),
        };
      },
    },
    ngoDocument: {
      updateMany: async () => ({ count: 0 }),
    },
    pickerProfile: {
      findUnique: async ({ where }: any) => {
        const p = pickerProfiles.find(
          (item) =>
            (where.id && item.id === where.id) ||
            (where.userId && item.userId === where.userId),
        );
        return p ? hydratePicker(p) : null;
      },
      findUniqueOrThrow: async ({ where }: any) => {
        const p = pickerProfiles.find(
          (item) =>
            (where.id && item.id === where.id) ||
            (where.userId && item.userId === where.userId),
        );
        if (!p) throw new Error('Picker not found');
        return hydratePicker(p);
      },
      findMany: async ({ where }: any) =>
        pickerProfiles
          .filter((p) => {
            if (
              where?.verificationStatus &&
              p.verificationStatus !== where.verificationStatus
            ) {
              return false;
            }
            if (where?.isAvailable !== undefined && p.isAvailable !== where.isAvailable) {
              return false;
            }
            if (where?.isActive !== undefined && p.isActive !== where.isActive) {
              return false;
            }
            return true;
          })
          .map(hydratePicker),
      create: async ({ data }: any) => {
        const p = {
          id: randomUUID(),
          ...data,
          rejectionReason: null,
          verifiedAt: null,
          profileImage: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        pickerProfiles.push(p);
        return hydratePicker(p);
      },
      update: async ({ where, data }: any) => {
        const p = pickerProfiles.find(
          (item) =>
            (where.id && item.id === where.id) ||
            (where.userId && item.userId === where.userId),
        );
        Object.assign(p, data, { updatedAt: new Date() });
        return hydratePicker(p);
      },
    },
    pickerDocument: {
      create: async ({ data }: any) => {
        const doc = {
          id: randomUUID(),
          ...data,
          verificationStatus: VerificationStatus.PENDING,
          uploadedAt: new Date(),
        };
        pickerDocuments.push(doc);
        return doc;
      },
      findUnique: async ({ where, include }: any) => {
        const doc = pickerDocuments.find((d) => d.id === where.id);
        if (!doc) return null;
        if (include?.picker) {
          return {
            ...doc,
            picker: pickerProfiles.find((p) => p.id === doc.pickerId) ?? null,
          };
        }
        return doc;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const doc of pickerDocuments) {
          if (doc.pickerId === where.pickerId) {
            Object.assign(doc, data);
            count++;
          }
        }
        return { count };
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
          previousStatus: null,
          actorRole: UserRole.DONOR,
          ...data.statusEvents.create,
          createdAt: new Date(),
        });
        return hydrateDonation(d);
      },
      findMany: async ({ where }: any) =>
        donations
          .filter((d) => {
            if (where?.ngoId && d.ngoId !== where.ngoId) return false;
            if (where?.status && d.status !== where.status) return false;
            return true;
          })
          .map(hydrateDonation),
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
          if (
            d.id === where.id &&
            d.ngoId === where.ngoId &&
            d.status === where.status
          ) {
            Object.assign(d, data, { updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      },
    },
    donationAssignment: {
      findFirst: async ({ where }: any) => {
        const match = assignments.find((a) => {
          if (where.donationId && a.donationId !== where.donationId) return false;
          if (where.status?.in && !where.status.in.includes(a.status)) return false;
          if (typeof where.status === 'string' && a.status !== where.status) {
            return false;
          }
          return true;
        });
        return match ? hydrateAssignment(match) : null;
      },
      findUnique: async ({ where }: any) => {
        const match = assignments.find((a) => a.id === where.id);
        return match ? hydrateAssignment(match) : null;
      },
      findMany: async ({ where }: any) =>
        assignments
          .filter((a) => {
            if (where?.pickerId && a.pickerId !== where.pickerId) return false;
            if (where?.status && a.status !== where.status) return false;
            return true;
          })
          .map(hydrateAssignment),
      create: async ({ data }: any) => {
        const a = {
          id: randomUUID(),
          donationId: data.donationId,
          pickerId: data.pickerId,
          assignedBy: data.assignedBy,
          status: data.status ?? AssignmentStatus.ASSIGNED,
          cancelReason: null,
          notes: data.notes ?? null,
          assignedAt: new Date(),
          cancelledAt: null,
          completedAt: null,
          updatedAt: new Date(),
        };
        assignments.push(a);
        if (data.pickupJob?.create !== undefined) {
          pickupJobs.push({
            id: randomUUID(),
            assignmentId: a.id,
            confirmedAt: null,
            arrivedPickupAt: null,
            pickedUpAt: null,
            inTransitAt: null,
            arrivedDeliveryAt: null,
            deliveredAt: null,
            ngoReceiptConfirmedAt: null,
            failureReason: null,
            pickupNotes: null,
            deliveryNotes: null,
            updatedAt: new Date(),
          });
        }
        return hydrateAssignment(a);
      },
      update: async ({ where, data }: any) => {
        const a = assignments.find((item) => item.id === where.id);
        Object.assign(a, data, { updatedAt: new Date() });
        return hydrateAssignment(a);
      },
    },
    pickupJob: {
      upsert: async ({ where, create, update }: any) => {
        let job = pickupJobs.find((j) => j.assignmentId === where.assignmentId);
        if (!job) {
          job = {
            id: randomUUID(),
            assignmentId: where.assignmentId,
            confirmedAt: null,
            arrivedPickupAt: null,
            pickedUpAt: null,
            inTransitAt: null,
            arrivedDeliveryAt: null,
            deliveredAt: null,
            ngoReceiptConfirmedAt: null,
            failureReason: null,
            pickupNotes: null,
            deliveryNotes: null,
            ...create,
            updatedAt: new Date(),
          };
          pickupJobs.push(job);
        } else {
          Object.assign(job, update, { updatedAt: new Date() });
        }
        return job;
      },
    },
    evidenceFile: {
      create: async ({ data }: any) => {
        const file = { id: randomUUID(), ...data, createdAt: new Date() };
        evidenceFiles.push(file);
        return file;
      },
      findUnique: async ({ where }: any) => {
        const f = evidenceFiles.find((item) => item.id === where.id);
        if (!f) return null;
        const donation = donations.find((d) => d.id === f.donationId);
        return {
          ...f,
          donation: donation ? hydrateDonation(donation) : null,
        };
      },
      count: async ({ where }: any) =>
        evidenceFiles.filter(
          (f) =>
            (!where.donationId || f.donationId === where.donationId) &&
            (!where.evidenceType || f.evidenceType === where.evidenceType),
        ).length,
    },
    donationStatusEvent: {
      create: async ({ data }: any) => {
        const ev = { id: randomUUID(), ...data, createdAt: new Date() };
        statusEvents.push(ev);
        return ev;
      },
    },
    notification: {
      create: async ({ data }: any) => {
        const n = { id: randomUUID(), ...data, isRead: false, createdAt: new Date() };
        notifications.push(n);
        return n;
      },
      createMany: async ({ data }: any) => {
        for (const item of data) {
          notifications.push({
            id: randomUUID(),
            ...item,
            isRead: false,
            createdAt: new Date(),
          });
        }
        return { count: data.length };
      },
      findMany: async ({ where }: any) =>
        notifications.filter((n) => n.userId === where.userId),
      findUnique: async ({ where }: any) =>
        notifications.find((n) => n.id === where.id) ?? null,
      update: async ({ where, data }: any) => {
        const n = notifications.find((item) => item.id === where.id);
        Object.assign(n, data);
        return n;
      },
    },
    auditLog: {
      create: async ({ data }: any) => {
        const log = { id: randomUUID(), ...data, createdAt: new Date() };
        auditLogs.push(log);
        return log;
      },
    },
    $transaction: async (cb: (tx: any) => Promise<any>) => cb(prisma),
  };

  return { prisma, adminId, catClothesId, notifications, auditLogs };
}

describe('Phase 6 Picker Management, Pickup–Delivery & NGO Receipt Confirmation (e2e)', () => {
  let app: INestApplication<App>;
  let tempStorageDir: string;
  let adminToken: string;
  let catClothesId: string;
  let notifications: any[];
  let auditLogs: any[];

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'arpiva-phase6-'));
    process.env.STORAGE_ROOT = tempStorageDir;
    process.env.JWT_ACCESS_SECRET = 'e2e-phase6-jwt-access-secret-min-32-chars';

    const mock = createPhase6PrismaMock();
    catClothesId = mock.catClothesId;
    notifications = mock.notifications;
    auditLogs = mock.auditLogs;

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

    const jwtService = moduleFixture.get(JwtService);
    adminToken = jwtService.sign(
      { sub: mock.adminId, email: 'admin@arpiva.local', role: UserRole.ADMIN },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '15m' },
    );
  });

  afterEach(async () => {
    await app.close();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  it('enforces full Phase 6 workflow: picker registration, admin verification & assignment, photo proofs, delivery, NGO receipt confirmation & tracking', async () => {
    // 1. Register Donor, NGO, Picker1, Picker2
    const donorReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Asha Donor',
        email: 'asha6@arpiva.org',
        mobile: '9876500001',
        password: 'Password123!',
        role: 'DONOR',
      })
      .expect(201);
    const donorToken = donorReg.body.accessToken;

    const ngoReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Care NGO Owner',
        email: 'carengo6@arpiva.org',
        mobile: '9876500002',
        password: 'Password123!',
        role: 'NGO',
      })
      .expect(201);
    const ngoToken = ngoReg.body.accessToken;

    const picker1Reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Ramesh Picker',
        email: 'ramesh6@arpiva.org',
        mobile: '9876500003',
        password: 'Password123!',
        role: 'PICKER',
      })
      .expect(201);
    const picker1Token = picker1Reg.body.accessToken;

    const picker2Reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Suresh Picker',
        email: 'suresh6@arpiva.org',
        mobile: '9876500004',
        password: 'Password123!',
        role: 'PICKER',
      })
      .expect(201);
    const picker2Token = picker2Reg.body.accessToken;

    // 2. NGO registers & Admin verifies NGO
    const ngoProfile = await request(app.getHttpServer())
      .post('/api/v1/ngos/register')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        organizationName: 'Jaipur Relief Center',
        description: 'Community clothing & winter aid center.',
        location: 'Jaipur',
        addressText: '45 Relief Marg, Jaipur',
        acceptedCategories: ['Clothes'],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/ngos/${ngoProfile.body.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);

    // 3. Pickers register profiles and upload verification doc
    const picker1Profile = await request(app.getHttpServer())
      .post('/api/v1/pickers/register')
      .set('Authorization', `Bearer ${picker1Token}`)
      .send({
        fullName: 'Ramesh Kumar',
        mobile: '9876500003',
        addressLine: '10 Station Road',
        city: 'Jaipur',
        pincode: '302001',
      })
      .expect(201);
    expect(picker1Profile.body.verificationStatus).toBe('PENDING');

    const pickerDoc = await request(app.getHttpServer())
      .post('/api/v1/pickers/me/documents')
      .set('Authorization', `Bearer ${picker1Token}`)
      .field('documentType', 'IDENTITY_PROOF')
      .attach('file', VALID_PNG_BUFFER, 'id.png')
      .expect(201);

    // Donor cannot access private picker document
    await request(app.getHttpServer())
      .get(`/api/v1/pickers/me/documents/${pickerDoc.body.id}`)
      .set('Authorization', `Bearer ${donorToken}`)
      .expect(403);

    const picker2Profile = await request(app.getHttpServer())
      .post('/api/v1/pickers/register')
      .set('Authorization', `Bearer ${picker2Token}`)
      .send({
        fullName: 'Suresh Verma',
        mobile: '9876500004',
        addressLine: '22 Park Lane',
        city: 'Jaipur',
        pincode: '302002',
      })
      .expect(201);

    // Donor creates address & donation, NGO accepts it
    const addrRes = await request(app.getHttpServer())
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        addressLine: '101 Bapu Nagar',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302015',
      })
      .expect(201);

    const donRes = await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId: ngoProfile.body.id,
        addressId: addrRes.body.id,
        pickupDate: '2026-12-15',
        pickupTimeSlot: '10:00 AM - 01:00 PM',
        items: [
          {
            categoryId: catClothesId,
            itemName: 'Winter Sweaters',
            quantity: 5,
            unit: 'pieces',
            condition: 'GOOD',
          },
        ],
      })
      .expect(201);
    const donationId = donRes.body.id;

    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${donationId}/accept`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ remarks: 'Accepted' })
      .expect(200);

    // Unverified picker cannot be assigned
    await request(app.getHttpServer())
      .post(`/api/v1/admin/donations/${donationId}/assign-picker`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pickerId: picker1Profile.body.id })
      .expect(400);

    // Admin verifies both pickers
    await request(app.getHttpServer())
      .post(`/api/v1/admin/pickers/${picker1Profile.body.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/pickers/${picker2Profile.body.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);

    // Unavailable picker cannot be assigned
    await request(app.getHttpServer())
      .patch('/api/v1/pickers/me/availability')
      .set('Authorization', `Bearer ${picker1Token}`)
      .send({ isAvailable: false })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/donations/${donationId}/assign-picker`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pickerId: picker1Profile.body.id })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/api/v1/pickers/me/availability')
      .set('Authorization', `Bearer ${picker1Token}`)
      .send({ isAvailable: true })
      .expect(200);

    // 4. Admin lists unassigned accepted donations & assigns picker 1
    const unassignedRes = await request(app.getHttpServer())
      .get('/api/v1/admin/assignments/unassigned')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(unassignedRes.body).toHaveLength(1);

    const assignRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/donations/${donationId}/assign-picker`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pickerId: picker1Profile.body.id })
      .expect(201);

    // Duplicate active assignment rejected
    await request(app.getHttpServer())
      .post(`/api/v1/admin/donations/${donationId}/assign-picker`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pickerId: picker2Profile.body.id })
      .expect(409);

    // Admin reassigns to picker 2, then cancels? Test reassign to picker 2!
    const reassignRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/assignments/${assignRes.body.id}/reassign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        pickerId: picker2Profile.body.id,
        reason: 'Closer to donor area',
      })
      .expect(200);
    const activeAssignmentId = reassignRes.body.id;

    // Picker 1 can no longer confirm cancelled/reassigned job
    await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/confirm`)
      .set('Authorization', `Bearer ${picker1Token}`)
      .expect(403);

    // 5. Picker 2 executes pickup & delivery with proof enforcement
    await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/confirm`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/arrive-pickup`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .expect(200);

    // Confirm pickup without proof photo must fail
    await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/confirm-pickup`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .send({})
      .expect(400);

    const pickupProof = await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/pickup-proof`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .attach('file', VALID_PNG_BUFFER, 'pickup.png')
      .expect(201);
    expect(pickupProof.body.evidenceType).toBe('PICKUP_PROOF');

    const pickedUpRes = await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/confirm-pickup`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .send({ notes: 'Collected neatly' })
      .expect(200);
    expect(pickedUpRes.body.status).toBe('PICKED_UP');
    expect(pickedUpRes.body.donation.status).toBe('PICKED_UP');

    await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/arrive-delivery`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .expect(200);

    // Confirm delivery without delivery proof photo must fail
    await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/confirm-delivery`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .send({})
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/delivery-proof`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .attach('file', VALID_PNG_BUFFER, 'delivery.png')
      .expect(201);

    const deliveredRes = await request(app.getHttpServer())
      .post(`/api/v1/pickers/assignments/${activeAssignmentId}/confirm-delivery`)
      .set('Authorization', `Bearer ${picker2Token}`)
      .send({ notes: 'Handed over at reception' })
      .expect(200);
    expect(deliveredRes.body.status).toBe('DELIVERED');
    expect(deliveredRes.body.donation.status).toBe('DELIVERED');

    // Donor must NOT see RECEIPT_CONFIRMED before NGO confirms
    const beforeReceipt = await request(app.getHttpServer())
      .get(`/api/v1/donations/${donationId}/tracking`)
      .set('Authorization', `Bearer ${donorToken}`)
      .expect(200);
    expect(beforeReceipt.body.status).toBe('DELIVERED');
    expect(beforeReceipt.body.evidenceFiles).toHaveLength(2);

    // 6. NGO independently confirms receipt
    const receiptRes = await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${donationId}/confirm-receipt`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ remarks: 'All 5 sweaters received intact' })
      .expect(200);
    expect(receiptRes.body.status).toBe('RECEIPT_CONFIRMED');

    const trackingRes = await request(app.getHttpServer())
      .get(`/api/v1/donations/${donationId}/tracking`)
      .set('Authorization', `Bearer ${donorToken}`)
      .expect(200);
    expect(trackingRes.body.status).toBe('RECEIPT_CONFIRMED');
    expect(trackingRes.body.statusEvents.map((e: any) => e.status)).toEqual([
      DonationStatus.PENDING,
      DonationStatus.ACCEPTED,
      DonationStatus.PICKER_ASSIGNED,
      DonationStatus.PICKER_ASSIGNED,
      DonationStatus.PICKED_UP,
      DonationStatus.IN_TRANSIT,
      DonationStatus.DELIVERED,
      DonationStatus.RECEIPT_CONFIRMED,
    ]);
    expect(trackingRes.body.assignedPicker.pickupJob.ngoReceiptConfirmedAt).toBeTruthy();

    // Check donor notifications persisted & readable
    const donorNotifs = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${donorToken}`)
      .expect(200);
    expect(donorNotifs.body.length).toBeGreaterThanOrEqual(4);
    expect(notifications.length).toBeGreaterThanOrEqual(4);
    expect(auditLogs.some((l) => l.action === 'PICKER_REASSIGNED')).toBe(true);
  });
});
