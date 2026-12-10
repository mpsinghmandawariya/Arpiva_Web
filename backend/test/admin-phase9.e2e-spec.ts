import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AssignmentStatus,
  ComplaintStatus,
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

function createPhase9PrismaMock() {
  const adminId = randomUUID();
  const users: any[] = [
    {
      id: adminId,
      fullName: 'Platform Admin',
      email: 'admin9@arpiva.local',
      mobile: '9999900000',
      passwordHash: 'seeded-hash',
      role: UserRole.ADMIN,
      active: true,
      suspensionReason: null,
      suspendedAt: null,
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
  const complaints: any[] = [];
  const auditLogs: any[] = [];

  const catClothesId = randomUUID();
  const categories: any[] = [
    {
      id: catClothesId,
      categoryName: 'Clothes',
      description: 'Clean garments',
      imagePath: null,
      isActive: true,
      createdAt: new Date(),
    },
  ];

  const donations: any[] = [];
  const donationItems: any[] = [];
  const evidenceFiles: any[] = [];
  const statusEvents: any[] = [];

  const systemSettings: any[] = [
    {
      id: randomUUID(),
      key: 'default',
      allowedUploadTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
      maxUploadSizeMb: 5,
      minMoneyDonationInr: 100,
      maxMoneyDonationInr: 100000,
      maintenanceMode: false,
      updatedBy: null,
      updatedAt: new Date(),
    },
  ];

  const attachUser = (u: any, select?: any) => {
    const full = {
      ...u,
      profile: profiles.find((p) => p.userId === u.id) ?? null,
      addresses: addresses.filter((a) => a.userId === u.id),
      ngo: ngos.find((n) => n.userId === u.id) ?? null,
      pickerProfile: pickerProfiles.find((p) => p.userId === u.id) ?? null,
      donations: donations.filter((d) => d.donorId === u.id),
      _count: {
        donations: donations.filter((d) => d.donorId === u.id).length,
      },
    };
    if (select && !select.passwordHash) {
      const { passwordHash: _ignored, ...rest } = full;
      return rest;
    }
    return full;
  };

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
    statusEvents: statusEvents.filter((e) => e.donationId === d.id),
    assignments: assignments
      .filter((a) => a.donationId === d.id)
      .map((a) => ({
        ...a,
        picker: pickerProfiles.find((p) => p.id === a.pickerId) ?? null,
        pickupJob: pickupJobs.find((j) => j.assignmentId === a.id) ?? null,
      })),
  });

  const hydrateComplaint = (c: any) => ({
    ...c,
    user: users.find((u) => u.id === c.userId) ?? null,
    assignedAdmin: c.assignedAdminId
      ? users.find((u) => u.id === c.assignedAdminId) ?? null
      : null,
    donation: c.donationId
      ? donations.find((d) => d.id === c.donationId) ?? null
      : null,
  });

  const filterUsers = (where?: any) =>
    users.filter((u) => {
      if (where?.role && u.role !== where.role) return false;
      if (where?.active !== undefined && u.active !== where.active) return false;
      if (where?.OR) {
        const q = (
          where.OR[0]?.fullName?.contains ?? ''
        ).toLowerCase();
        const hay = `${u.fullName} ${u.email} ${u.mobile ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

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
      findMany: async ({ where, select, skip, take }: any) => {
        const list = filterUsers(where);
        const sliced =
          skip !== undefined && take !== undefined
            ? list.slice(skip, skip + take)
            : list;
        return sliced.map((u) => attachUser(u, select));
      },
      count: async ({ where }: any) => filterUsers(where).length,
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
          suspensionReason: null,
          suspendedAt: null,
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
      update: async ({ where, data, select }: any) => {
        const u = users.find((item) => item.id === where.id);
        Object.assign(u, data, { updatedAt: new Date() });
        return attachUser(u, select);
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
      findUnique: async ({ where }: any) => {
        const cat = categories.find((c) => c.id === where.id);
        if (!cat) return null;
        return {
          ...cat,
          _count: {
            donationItems: donationItems.filter((i) => i.categoryId === cat.id).length,
            ngoRequirementItems: ngoRequirementItems.filter(
              (i) => i.categoryId === cat.id,
            ).length,
          },
        };
      },
      findMany: async ({ where }: any) =>
        categories
          .filter((c) =>
            where?.isActive !== undefined ? c.isActive === where.isActive : true,
          )
          .map((cat) => ({
            ...cat,
            _count: {
              donationItems: donationItems.filter((i) => i.categoryId === cat.id).length,
              ngoRequirementItems: ngoRequirementItems.filter(
                (i) => i.categoryId === cat.id,
              ).length,
            },
          })),
      create: async ({ data }: any) => {
        if (
          categories.some(
            (c) => c.categoryName.toLowerCase() === data.categoryName.toLowerCase(),
          )
        ) {
          throw new Prisma.PrismaClientKnownRequestError('Duplicate', {
            code: 'P2002',
            clientVersion: '6.19.3',
          });
        }
        const cat = {
          id: randomUUID(),
          categoryName: data.categoryName,
          description: data.description ?? null,
          imagePath: null,
          isActive: data.isActive ?? true,
          createdAt: new Date(),
        };
        categories.push(cat);
        return cat;
      },
      update: async ({ where, data }: any) => {
        const cat = categories.find((c) => c.id === where.id);
        Object.assign(cat, data);
        return cat;
      },
      delete: async ({ where }: any) => {
        const idx = categories.findIndex((c) => c.id === where.id);
        const [removed] = categories.splice(idx, 1);
        return removed;
      },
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
              user: users.find((u) => u.id === match.userId) ?? null,
              documents: ngoDocuments.filter((d) => d.ngoId === match.id),
              requirements: ngoRequirements.filter((r) => r.ngoId === match.id),
              _count: {
                donations: donations.filter((d) => d.ngoId === match.id).length,
              },
            }
          : null;
      },
      findMany: async ({ where }: any) =>
        ngos
          .filter((n) =>
            where?.verificationStatus
              ? n.verificationStatus === where.verificationStatus
              : true,
          )
          .map((n) => ({
            ...n,
            user: users.find((u) => u.id === n.userId) ?? null,
            documents: ngoDocuments.filter((d) => d.ngoId === n.id),
            _count: {
              donations: donations.filter((d) => d.ngoId === n.id).length,
            },
          })),
      create: async ({ data }: any) => {
        const ngo = {
          id: randomUUID(),
          ...data,
          rejectionReason: null,
          infoRequestReason: null,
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
    ngoDocument: { updateMany: async () => ({ count: 0 }) },
    pickerProfile: {
      findUnique: async ({ where }: any) => {
        const p = pickerProfiles.find(
          (item) =>
            (where.id && item.id === where.id) ||
            (where.userId && item.userId === where.userId),
        );
        return p
          ? {
              ...p,
              user: users.find((u) => u.id === p.userId) ?? null,
              documents: pickerDocuments.filter((d) => d.pickerId === p.id),
              assignments: assignments.filter((a) => a.pickerId === p.id),
              _count: {
                assignments: assignments.filter((a) => a.pickerId === p.id).length,
              },
            }
          : null;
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
            if (where?.isActive !== undefined && p.isActive !== where.isActive) {
              return false;
            }
            if (where?.isAvailable !== undefined && p.isAvailable !== where.isAvailable) {
              return false;
            }
            return true;
          })
          .map((p) => ({
            ...p,
            user: users.find((u) => u.id === p.userId) ?? null,
            documents: pickerDocuments.filter((d) => d.pickerId === p.id),
            _count: {
              assignments: assignments.filter((a) => a.pickerId === p.id).length,
            },
          })),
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
        return { ...p, documents: [] };
      },
      update: async ({ where, data }: any) => {
        const p = pickerProfiles.find((item) => item.id === where.id);
        Object.assign(p, data, { updatedAt: new Date() });
        return { ...p, documents: [] };
      },
    },
    pickerDocument: { updateMany: async () => ({ count: 0 }) },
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
            if (where?.status && d.status !== where.status) return false;
            if (where?.OR) {
              const q = (
                where.OR[0]?.donationCode?.contains ?? ''
              ).toLowerCase();
              if (!d.donationCode.toLowerCase().includes(q)) return false;
            }
            return true;
          })
          .map(hydrateDonation),
      count: async ({ where }: any) =>
        donations.filter((d) =>
          where?.status ? d.status === where.status : true,
        ).length,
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
        const match = assignments.find(
          (a) =>
            (!where.donationId || a.donationId === where.donationId) &&
            (!where.status?.in || where.status.in.includes(a.status)),
        );
        return match ?? null;
      },
      findMany: async () =>
        assignments.map((a) => ({
          ...a,
          picker: pickerProfiles.find((p) => p.id === a.pickerId) ?? null,
          pickupJob: pickupJobs.find((j) => j.assignmentId === a.id) ?? null,
          donation: hydrateDonation(
            donations.find((d) => d.id === a.donationId),
          ),
        })),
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
        return a;
      },
    },
    donationStatusEvent: {
      create: async ({ data }: any) => {
        const ev = { id: randomUUID(), ...data, createdAt: new Date() };
        statusEvents.push(ev);
        return ev;
      },
    },
    complaint: {
      create: async ({ data }: any) => {
        const c = {
          id: randomUUID(),
          ...data,
          assignedAdminId: null,
          attachmentPath: null,
          internalNotes: null,
          resolutionNotes: null,
          resolvedAt: null,
          closedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        complaints.push(c);
        return hydrateComplaint(c);
      },
      findMany: async ({ where }: any) =>
        complaints
          .filter((c) => {
            if (where?.userId && c.userId !== where.userId) return false;
            if (where?.status && c.status !== where.status) return false;
            return true;
          })
          .map(hydrateComplaint),
      count: async ({ where }: any) =>
        complaints.filter((c) =>
          where?.status ? c.status === where.status : true,
        ).length,
      findUnique: async ({ where }: any) => {
        const c = complaints.find((item) => item.id === where.id);
        return c ? hydrateComplaint(c) : null;
      },
      update: async ({ where, data }: any) => {
        const c = complaints.find((item) => item.id === where.id);
        Object.assign(c, data, { updatedAt: new Date() });
        return hydrateComplaint(c);
      },
    },
    systemSetting: {
      findUnique: async ({ where }: any) =>
        systemSettings.find((s) => s.key === where.key) ?? null,
      create: async ({ data }: any) => {
        const s = { id: randomUUID(), ...data, updatedAt: new Date() };
        systemSettings.push(s);
        return s;
      },
      update: async ({ where, data }: any) => {
        const s = systemSettings.find((item) => item.key === where.key);
        Object.assign(s, data, { updatedAt: new Date() });
        return s;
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
    },
    auditLog: {
      create: async ({ data }: any) => {
        const log = { id: randomUUID(), ...data, createdAt: new Date() };
        auditLogs.push(log);
        return log;
      },
      findMany: async ({ where }: any) =>
        auditLogs
          .filter((l) => {
            if (where?.entityType && l.entityType !== where.entityType) return false;
            if (where?.entityId && l.entityId !== where.entityId) return false;
            if (where?.action && l.action !== where.action) return false;
            return true;
          })
          .map((l) => ({
            ...l,
            actor: users.find((u) => u.id === l.actorId) ?? null,
          })),
      count: async ({ where }: any) =>
        auditLogs.filter((l) =>
          where?.action ? l.action === where.action : true,
        ).length,
    },
    $transaction: async (cb: (tx: any) => Promise<any>) => cb(prisma),
  };

  return { prisma, adminId, catClothesId, auditLogs };
}

describe('Phase 9 Admin Panel & Complete System Management (e2e)', () => {
  let app: INestApplication<App>;
  let tempStorageDir: string;
  let adminToken: string;
  let catClothesId: string;

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'arpiva-phase9-'));
    process.env.STORAGE_ROOT = tempStorageDir;
    process.env.JWT_ACCESS_SECRET = 'e2e-phase9-jwt-access-secret-min-32-chars';

    const mock = createPhase9PrismaMock();
    catClothesId = mock.catClothesId;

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
      { sub: mock.adminId, email: 'admin9@arpiva.local', role: UserRole.ADMIN },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '15m' },
    );
  });

  afterEach(async () => {
    await app.close();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  it('enforces Admin RBAC, User suspension, NGO/Picker lifecycle, Donations, Complaints, Categories, Reports/CSV, Audit Logs, and Settings', async () => {
    // 1. Unauthenticated access rejected with 401; public ADMIN registration blocked with 403
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Fake Admin',
        email: 'fakeadmin@arpiva.org',
        password: 'Password123!',
        role: 'ADMIN',
      })
      .expect(403);

    // 2. Register Donor, NGO, and Picker; verify non-admin users are blocked with 403
    const donorReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Asha Donor',
        email: 'asha9@arpiva.org',
        mobile: '9876500010',
        password: 'Password123!',
        role: 'DONOR',
      })
      .expect(201);
    const donorToken = donorReg.body.accessToken;
    const donorId = donorReg.body.user.id;

    const ngoReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Care NGO',
        email: 'ngo9@arpiva.org',
        mobile: '9876500011',
        password: 'Password123!',
        role: 'NGO',
      })
      .expect(201);
    const ngoToken = ngoReg.body.accessToken;

    const pickerReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Ramesh Picker',
        email: 'picker9@arpiva.org',
        mobile: '9876500012',
        password: 'Password123!',
        role: 'PICKER',
      })
      .expect(201);
    const pickerToken = pickerReg.body.accessToken;

    for (const token of [donorToken, ngoToken, pickerToken]) {
      await request(app.getHttpServer())
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      await request(app.getHttpServer())
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    }

    // 3. NGO registers, Admin requests info -> approves -> suspends -> reactivates
    const ngoRes = await request(app.getHttpServer())
      .post('/api/v1/ngos/register')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        organizationName: 'Jaipur Seva Kendra',
        description: 'Serving communities with clothes and essentials.',
        location: 'Jaipur',
        acceptedCategories: ['Clothes'],
      })
      .expect(201);
    const ngoId = ngoRes.body.id;

    await request(app.getHttpServer())
      .post(`/api/v1/admin/ngos/${ngoId}/request-info`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Please provide updated trust deed' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/ngos/${ngoId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    // Donor creates donation
    const addr = await request(app.getHttpServer())
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        addressLine: '10 Civil Lines',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302006',
      })
      .expect(201);

    const don = await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        ngoId,
        addressId: addr.body.id,
        pickupDate: '2026-12-18',
        pickupTimeSlot: '10:00 AM - 01:00 PM',
        items: [
          {
            categoryId: catClothesId,
            itemName: 'Coats',
            quantity: 2,
            unit: 'pieces',
            condition: 'GOOD',
          },
        ],
      })
      .expect(201);

    // Suspend NGO -> blocked from accepting donations!
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/ngos/${ngoId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, reason: 'Temporary audit review' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don.body.id}/accept`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({})
      .expect(403);

    // Reactivate NGO -> accepts donation cleanly
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/ngos/${ngoId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true, reason: 'Audit cleared' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/ngos/me/donations/${don.body.id}/accept`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({})
      .expect(200);

    // 4. Picker registers -> Admin approves -> suspends -> cannot receive assignment!
    const pickerRes = await request(app.getHttpServer())
      .post('/api/v1/pickers/register')
      .set('Authorization', `Bearer ${pickerToken}`)
      .send({
        fullName: 'Ramesh Picker',
        mobile: '9876500012',
        addressLine: '5 MI Road',
        city: 'Jaipur',
        pincode: '302001',
      })
      .expect(201);
    const pickerId = pickerRes.body.id;

    await request(app.getHttpServer())
      .post(`/api/v1/admin/pickers/${pickerId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/pickers/${pickerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, reason: 'Driver license expired' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/admin/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ donationId: don.body.id, pickerId })
      .expect(400);

    // 5. Physical donation monitoring & Phase 7/8 honest empty states
    const adminDons = await request(app.getHttpServer())
      .get('/api/v1/admin/donations')
      .query({ search: don.body.donationCode })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminDons.body.items).toHaveLength(1);

    const distRes = await request(app.getHttpServer())
      .get('/api/v1/admin/distributions')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(distRes.body.implemented).toBe(false);

    const payRes = await request(app.getHttpServer())
      .get('/api/v1/admin/payments')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(payRes.body.implemented).toBe(false);

    // 6. User management: search, suspend donor (preserves donations; invalidates JWT!), reactivate
    const usersRes = await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .query({ role: 'DONOR', search: 'Asha' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(usersRes.body.total).toBe(1);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${donorId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ active: false, reason: 'Suspicious behavior' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${donorToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${donorId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ active: true, reason: 'Verified identity' })
      .expect(200);

    // 7. Complaints lifecycle: file -> review -> require resolutionNotes -> resolve
    const compRes = await request(app.getHttpServer())
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        category: 'Pickup Delay',
        subject: 'Delayed slot update',
        description: 'Pickup slot passed without confirmation update.',
        donationId: don.body.id,
      })
      .expect(201);
    const complaintId = compRes.body.id;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED' })
      .expect(400);

    const resolvedComp = await request(app.getHttpServer())
      .patch(`/api/v1/admin/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'RESOLVED',
        internalNotes: 'Coordinated new slot',
        resolutionNotes: 'Assigned priority pickup window for tomorrow.',
      })
      .expect(200);
    expect(resolvedComp.body.status).toBe(ComplaintStatus.RESOLVED);

    // 8. Categories: referenced category cannot be deleted (409); new unreferenced can be deleted
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/categories/${catClothesId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    const tempCat = await request(app.getHttpServer())
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ categoryName: 'Medical Aids', description: 'First aid kits' })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/categories/${tempCat.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/admin/categories/${tempCat.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // 9. Dashboard stats, Reports & CSV export, Audit Logs, System Settings
    const dashRes = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(dashRes.body.metrics.totalDonors).toBe(1);
    expect(dashRes.body.metrics.totalNgos).toBe(1);
    expect(dashRes.body.metrics.totalPickers).toBe(1);
    expect(dashRes.body.metrics.totalPhysicalDonations).toBe(1);
    expect(dashRes.body.metrics.pendingComplaints).toBe(0);

    const csvRes = await request(app.getHttpServer())
      .get('/api/v1/admin/reports')
      .query({ type: 'donations', format: 'csv' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain(don.body.donationCode);

    const settingsFail = await request(app.getHttpServer())
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ minMoneyDonationInr: 5000, maxMoneyDonationInr: 1000 })
      .expect(400);
    expect(settingsFail.body.message).toContain('Minimum donation');

    const settingsOk = await request(app.getHttpServer())
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ maxUploadSizeMb: 10, maintenanceMode: true })
      .expect(200);
    expect(settingsOk.body.maxUploadSizeMb).toBe(10);
    expect(settingsOk.body.maintenanceMode).toBe(true);

    const logsRes = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(logsRes.body.items.length).toBeGreaterThanOrEqual(8);
  });
});
