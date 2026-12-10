import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DonationStatus, ItemCondition, VerificationStatus } from '@prisma/client';
import { DonationsService } from './donations.service';

describe('DonationsService', () => {
  let service: DonationsService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      ngo: { findUnique: jest.fn() },
      address: { findUnique: jest.fn() },
      category: { findMany: jest.fn() },
      evidenceFile: { findMany: jest.fn(), updateMany: jest.fn() },
      donation: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      donationStatusEvent: { create: jest.fn() },
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    service = new DonationsService(prismaMock);
  });

  it('rejects unverified or inactive NGOs', async () => {
    prismaMock.ngo.findUnique.mockResolvedValue({
      id: 'ngo-1',
      isActive: true,
      verificationStatus: VerificationStatus.PENDING,
    });

    await expect(
      service.create('donor-1', {
        ngoId: 'ngo-1',
        addressId: 'addr-1',
        pickupDate: '2026-12-15T10:00:00.000Z',
        pickupTimeSlot: '10:00 AM - 12:00 PM',
        items: [
          {
            categoryId: 'cat-1',
            itemName: 'Notebooks',
            quantity: 5,
            unit: 'pieces',
            condition: ItemCondition.NEW,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('prevents donor from viewing another donor donation', async () => {
    prismaMock.donation.findUnique.mockResolvedValue({
      id: 'don-1',
      donorId: 'other-donor',
      status: DonationStatus.PENDING,
      evidenceFiles: [],
    });

    await expect(service.findOneForDonor('don-1', 'donor-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('returns existing donation when idempotencyKey matches', async () => {
    prismaMock.donation.findUnique.mockResolvedValue({
      id: 'don-existing',
      donationCode: 'ARP-20261209-ABC123',
      donorId: 'donor-1',
      status: DonationStatus.PENDING,
      evidenceFiles: [],
    });

    const result = await service.create('donor-1', {
      ngoId: 'ngo-1',
      addressId: 'addr-1',
      pickupDate: '2026-12-15T10:00:00.000Z',
      pickupTimeSlot: '10:00 AM - 12:00 PM',
      idempotencyKey: 'idem-1',
      items: [
        {
          categoryId: 'cat-1',
          itemName: 'Books',
          quantity: 2,
          unit: 'books',
          condition: ItemCondition.GOOD,
        },
      ],
    });

    expect(result.id).toBe('don-existing');
    expect(prismaMock.donation.create).not.toHaveBeenCalled();
  });
});
