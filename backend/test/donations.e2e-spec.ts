import { INestApplication, ValidationPipe } from '@nestjs/common';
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

// Minimal valid 1x1 PNG binary
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360606060000000050001a5f645400000000049454e44ae426082',
  'hex',
);

function createPhase4PrismaMock() {
  const users: any[] = [];
  const profiles: any[] = [];
  const addresses: any[] = [];
  const refreshTokens: any[] = [];
  const resetTokens: any[] = [];

  const catBooksId = randomUUID();
  const catClothesId = randomUUID();
  const categories: any[] = [
    {
      id: catBooksId,
      categoryName: 'Books',
      description: 'Textbooks & storybooks',
      imagePath: null,
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: catClothesId,
      categoryName: 'Clothes',
      description: 'Clean wearable garments',
      imagePath: null,
      isActive: true,
      createdAt: new Date(),
    },
  ];

  const verifiedNgoId = randomUUID();
  const unverifiedNgoId = randomUUID();
  const inactiveNgoId = randomUUID();
  const ngos: any[] = [
    {
      id: verifiedNgoId,
      userId: randomUUID(),
      organizationName: 'Seva Vidya Foundation',
      description: 'Supports students',
      location: 'Jaipur',
      addressText: '42 Vidya Marg',
      contactPerson: 'Meera',
      contactEmail: 'seva@example.com',
      contactPhone: '9829000001',
      imageUrl: null,
      acceptedCategories: ['Books', 'Clothes'],
      verificationStatus: VerificationStatus.VERIFIED,
      isActive: true,
      requirements: [
        {
          id: randomUUID(),
          ngoId: verifiedNgoId,
          title: 'School Drive',
          status: 'ACTIVE',
          createdAt: new Date(),
          items: [
            {
              id: randomUUID(),
              itemName: 'Notebooks',
              requiredQuantity: 50,
              receivedQuantity: 10,
              unit: 'notebooks',
              category: categories[0],
            },
          ],
        },
      ],
    },
    {
      id: unverifiedNgoId,
      userId: randomUUID(),
      organizationName: 'Pending Trust',
      description: 'Awaiting verification',
      location: 'Jodhpur',
      acceptedCategories: ['Books'],
      verificationStatus: VerificationStatus.PENDING,
      isActive: true,
      requirements: [],
    },
    {
      id: inactiveNgoId,
      userId: randomUUID(),
      organizationName: 'Inactive Trust',
      description: 'Inactive',
      location: 'Kota',
      acceptedCategories: ['Books'],
      verificationStatus: VerificationStatus.VERIFIED,
      isActive: false,
      requirements: [],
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

  const hydrateDonation = (d: any) => ({
    ...d,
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
  });

  const prisma: any = {
    checkConnection: async () => ({ connected: true, latencyMs: 1 }),
    user: {
      create: async ({ data, select }: any) => {
        if (users.some((u) => u.email === data.email || (data.mobile && u.mobile === data.mobile))) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002',
            clientVersion: '6.19.3',
          });
        }
        const now = new Date();
        const user = {
          id: randomUUID(),
          fullName: data.fullName,
          email: data.email,
          mobile: data.mobile ?? null,
          passwordHash: data.passwordHash,
          role: data.role ?? UserRole.DONOR,
          active: true,
          emailVerified: false,
          createdAt: now,
          updatedAt: now,
        };
        users.push(user);
        if (data.profile?.create) {
          profiles.push({ id: randomUUID(), userId: user.id, language: 'English' });
        }
        return attachUser(user, select);
      },
      findFirst: async ({ where, select }: any) => {
        const match = users.find((u) =>
          where.OR.some(
            (cond: any) =>
              (cond.email && u.email === cond.email) || (cond.mobile && u.mobile === cond.mobile),
          ),
        );
        return match ? attachUser(match, select) : null;
      },
      findUnique: async ({ where, select }: any) => {
        const match = users.find((u) => u.id === where.id);
        return match ? attachUser(match, select) : null;
      },
    },
    refreshToken: {
      create: async ({ data }: any) => {
        const r = { id: randomUUID(), ...data, revokedAt: null, createdAt: new Date() };
        refreshTokens.push(r);
        return r;
      },
    },
    passwordResetToken: {
      updateMany: async () => ({ count: 0 }),
    },
    category: {
      findMany: async ({ where }: any) => {
        return categories.filter((c) => {
          if (where?.isActive !== undefined && c.isActive !== where.isActive) return false;
          if (where?.id?.in && !where.id.in.includes(c.id)) return false;
          return true;
        });
      },
    },
    ngo: {
      findMany: async ({ where }: any) => {
        return ngos.filter((n) => {
          if (where?.isActive !== undefined && n.isActive !== where.isActive) return false;
          if (where?.verificationStatus && n.verificationStatus !== where.verificationStatus) {
            return false;
          }
          return true;
        });
      },
      findUnique: async ({ where }: any) => ngos.find((n) => n.id === where.id) ?? null,
    },
    ngoRequirement: {
      findMany: async ({ where }: any) => {
        const ngo = ngos.find((n) => n.id === where.ngoId);
        return ngo?.requirements ?? [];
      },
    },
    address: {
      findMany: async ({ where }: any) => addresses.filter((a) => a.userId === where.userId),
      findUnique: async ({ where }: any) => addresses.find((a) => a.id === where.id) ?? null,
      updateMany: async ({ where, data }: any) => {
        for (const a of addresses) {
          if (a.userId === where.userId && a.isDefault === where.isDefault) {
            Object.assign(a, data);
          }
        }
        return { count: 1 };
      },
      create: async ({ data }: any) => {
        const a = { id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() };
        addresses.push(a);
        return a;
      },
    },
    evidenceFile: {
      create: async ({ data }: any) => {
        const e = { id: randomUUID(), donationId: null, ...data, createdAt: new Date() };
        evidenceFiles.push(e);
        return e;
      },
      findUnique: async ({ where }: any) => evidenceFiles.find((e) => e.id === where.id) ?? null,
      findMany: async ({ where }: any) =>
        evidenceFiles.filter((e) => where.id.in.includes(e.id)),
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const e of evidenceFiles) {
          if (
            where.id.in.includes(e.id) &&
            e.uploadedBy === where.uploadedBy &&
            e.donationId === where.donationId
          ) {
            Object.assign(e, data);
            count++;
          }
        }
        return { count };
      },
    },
    donation: {
      findUnique: async ({ where }: any) => {
        let d: any;
        if (where.id) d = donations.find((item) => item.id === where.id);
        if (where.donorId_idempotencyKey) {
          d = donations.find(
            (item) =>
              item.donorId === where.donorId_idempotencyKey.donorId &&
              item.idempotencyKey === where.donorId_idempotencyKey.idempotencyKey,
          );
        }
        return d ? hydrateDonation(d) : null;
      },
      findUniqueOrThrow: async ({ where }: any) => {
        const d = donations.find((item) => item.id === where.id);
        if (!d) throw new Error('Not found');
        return hydrateDonation(d);
      },
      findMany: async ({ where }: any) =>
        donations
          .filter((d) => d.donorId === where.donorId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map(hydrateDonation),
      create: async ({ data }: any) => {
        const now = new Date();
        const donation = {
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
          createdAt: now,
          updatedAt: now,
        };
        donations.push(donation);
        for (const item of data.items.create) {
          donationItems.push({
            id: randomUUID(),
            donationId: donation.id,
            ...item,
            createdAt: now,
          });
        }
        statusEvents.push({
          id: randomUUID(),
          donationId: donation.id,
          ...data.statusEvents.create,
          createdAt: now,
        });
        return hydrateDonation(donation);
      },
      update: async ({ where, data }: any) => {
        const d = donations.find((item) => item.id === where.id);
        Object.assign(d, data, { updatedAt: new Date() });
        return hydrateDonation(d);
      },
    },
    donationStatusEvent: {
      create: async ({ data }: any) => {
        const ev = { id: randomUUID(), ...data, createdAt: new Date() };
        statusEvents.push(ev);
        return ev;
      },
    },
    $transaction: async (cb: (tx: any) => Promise<any>) => cb(prisma),
  };

  return {
    prisma,
    ids: { catBooksId, catClothesId, verifiedNgoId, unverifiedNgoId, inactiveNgoId },
  };
}

describe('Phase 4 Donations, Uploads, Addresses, NGOs & Categories (e2e)', () => {
  let app: INestApplication<App>;
  let tempStorageDir: string;
  let ids: {
    catBooksId: string;
    catClothesId: string;
    verifiedNgoId: string;
    unverifiedNgoId: string;
    inactiveNgoId: string;
  };

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'arpiva-uploads-'));
    process.env.STORAGE_ROOT = tempStorageDir;
    process.env.JWT_ACCESS_SECRET = 'e2e-phase4-jwt-access-secret-min-32-chars';

    const mock = createPhase4PrismaMock();
    ids = mock.ids;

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
  });

  afterEach(async () => {
    await app.close();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  async function registerDonor(email: string, mobile: string) {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Donor Test',
        email,
        mobile,
        password: 'Password123',
      })
      .expect(201);
    return res.body.accessToken as string;
  }

  it('completes full donation workflow: categories, NGOs, address, upload validation, multi-item creation, idempotency, ownership, and cancel', async () => {
    const donor1Token = await registerDonor('donor1@example.com', '9111111111');
    const donor2Token = await registerDonor('donor2@example.com', '9222222222');

    // Categories
    const catsRes = await request(app.getHttpServer())
      .get('/api/v1/categories')
      .expect(200);
    expect(catsRes.body).toHaveLength(2);

    // Only verified active NGOs returned by default
    const ngosRes = await request(app.getHttpServer())
      .get('/api/v1/ngos')
      .expect(200);
    expect(ngosRes.body).toHaveLength(1);
    expect(ngosRes.body[0].id).toBe(ids.verifiedNgoId);
    expect(ngosRes.body[0].isVerified).toBe(true);

    // Unauthorized upload & donation creation rejected
    await request(app.getHttpServer())
      .post('/api/v1/uploads')
      .attach('file', VALID_PNG_BUFFER, 'item.png')
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/donations')
      .send({})
      .expect(401);

    // Reject invalid file format & spoofed extension
    await request(app.getHttpServer())
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${donor1Token}`)
      .attach('file', Buffer.from('not an image'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    // Reject oversized file (>5 MB)
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 50, 0);
    await request(app.getHttpServer())
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${donor1Token}`)
      .attach('file', oversizedBuffer, {
        filename: 'huge.png',
        contentType: 'image/png',
      })
      .expect(413);

    // Valid PNG upload succeeds and private access enforced
    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${donor1Token}`)
      .attach('file', VALID_PNG_BUFFER, {
        filename: 'books.png',
        contentType: 'image/png',
      })
      .expect(201);
    const evidenceId = uploadRes.body.id as string;

    await request(app.getHttpServer())
      .get(`/api/v1/uploads/${evidenceId}`)
      .set('Authorization', `Bearer ${donor2Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/uploads/${evidenceId}`)
      .set('Authorization', `Bearer ${donor1Token}`)
      .expect(200);

    // Address save & list
    const addrRes = await request(app.getHttpServer())
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${donor1Token}`)
      .send({
        addressLine: '12 Sunrise Apartments, MG Road',
        landmark: 'Near Central Park',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
        contactNumber: '9111111111',
        isDefault: true,
      })
      .expect(201);
    const addressId = addrRes.body.id as string;

    // Reject missing item information
    await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donor1Token}`)
      .send({
        ngoId: ids.verifiedNgoId,
        addressId,
        pickupDate: '2026-12-20T10:00:00.000Z',
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [],
      })
      .expect(400);

    // Reject unverified and inactive NGOs
    await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donor1Token}`)
      .send({
        ngoId: ids.unverifiedNgoId,
        addressId,
        pickupDate: '2026-12-20T10:00:00.000Z',
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [
          {
            categoryId: ids.catBooksId,
            itemName: 'Math Textbooks',
            quantity: 4,
            unit: 'books',
            condition: 'GOOD',
          },
        ],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donor1Token}`)
      .send({
        ngoId: ids.inactiveNgoId,
        addressId,
        pickupDate: '2026-12-20T10:00:00.000Z',
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [
          {
            categoryId: ids.catBooksId,
            itemName: 'Math Textbooks',
            quantity: 4,
            unit: 'books',
            condition: 'GOOD',
          },
        ],
      })
      .expect(400);

    // Multi-item donation creation with idempotency protection
    const payload = {
      ngoId: ids.verifiedNgoId,
      addressId,
      description: 'Packed in two sturdy boxes',
      pickupDate: '2026-12-20T10:00:00.000Z',
      pickupTimeSlot: '10:00 AM - 12:00 PM',
      idempotencyKey: 'donor1-submit-001',
      evidenceFileIds: [evidenceId],
      items: [
        {
          categoryId: ids.catBooksId,
          itemName: 'Science Textbooks',
          quantity: 6,
          unit: 'books',
          condition: 'GOOD',
        },
        {
          categoryId: ids.catClothesId,
          itemName: 'Winter Jackets',
          quantity: 3,
          unit: 'pieces',
          condition: 'NEW',
        },
      ],
    };

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donor1Token}`)
      .send(payload)
      .expect(201);

    expect(createRes.body.donationCode).toMatch(/^ARP-\d{8}-[A-F0-9]{6}$/);
    expect(createRes.body.status).toBe(DonationStatus.PENDING);
    expect(createRes.body.items).toHaveLength(2);
    expect(createRes.body.evidenceFiles).toHaveLength(1);

    // Duplicate submission with same idempotencyKey returns existing donation
    const duplicateRes = await request(app.getHttpServer())
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donor1Token}`)
      .send(payload)
      .expect(201);
    expect(duplicateRes.body.id).toBe(createRes.body.id);

    // History lists the newly submitted donation
    const historyRes = await request(app.getHttpServer())
      .get('/api/v1/donations')
      .set('Authorization', `Bearer ${donor1Token}`)
      .expect(200);
    expect(historyRes.body).toHaveLength(1);
    expect(historyRes.body[0].donationCode).toBe(createRes.body.donationCode);

    // Another donor cannot view or cancel donor1's donation
    await request(app.getHttpServer())
      .get(`/api/v1/donations/${createRes.body.id}`)
      .set('Authorization', `Bearer ${donor2Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/donations/${createRes.body.id}`)
      .set('Authorization', `Bearer ${donor2Token}`)
      .expect(403);

    // Donor1 can cancel eligible PENDING donation
    const cancelRes = await request(app.getHttpServer())
      .delete(`/api/v1/donations/${createRes.body.id}`)
      .set('Authorization', `Bearer ${donor1Token}`)
      .expect(200);
    expect(cancelRes.body.status).toBe(DonationStatus.CANCELLED);
  });
});
