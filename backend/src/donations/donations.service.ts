import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentStatus,
  DonationStatus,
  Prisma,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { CreateDonationDto } from './dto/create-donation.dto';
import { CreateMoneyQrDto } from './dto/create-money-qr.dto';
import { UpdateDonationDto } from './dto/update-donation.dto';

const donationInclude = {
  ngo: {
    select: {
      id: true,
      organizationName: true,
      location: true,
      verificationStatus: true,
    },
  },
  address: {
    select: {
      id: true,
      addressLine: true,
      landmark: true,
      city: true,
      state: true,
      pincode: true,
      contactNumber: true,
    },
  },
  items: {
    include: {
      category: {
        select: {
          id: true,
          categoryName: true,
        },
      },
    },
  },
  evidenceFiles: {
    select: {
      id: true,
      evidenceType: true,
      originalFilename: true,
      mimeType: true,
      fileSize: true,
      createdAt: true,
    },
  },
  statusEvents: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      status: true,
      remarks: true,
      createdAt: true,
    },
  },
  assignments: {
    orderBy: { assignedAt: 'desc' },
    include: {
      picker: {
        select: {
          id: true,
          fullName: true,
          mobile: true,
          city: true,
          verificationStatus: true,
          verifiedAt: true,
          isActive: true,
        },
      },
      pickupJob: true,
    },
  },
} satisfies Prisma.DonationInclude;

@Injectable()
export class DonationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    donorId: string,
    dto: CreateDonationDto,
    headerIdempotencyKey?: string,
  ) {
    const idempotencyKey =
      (dto.idempotencyKey ?? headerIdempotencyKey)?.trim() || null;

    const pickupDate = new Date(dto.pickupDate);
    if (Number.isNaN(pickupDate.getTime())) {
      throw new BadRequestException('Invalid preferred pickup date.');
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        if (idempotencyKey) {
          const existing = await tx.donation.findUnique({
            where: {
              donorId_idempotencyKey: {
                donorId,
                idempotencyKey,
              },
            },
            include: donationInclude,
          });
          if (existing) {
            return existing;
          }
        }

        const ngo = await tx.ngo.findUnique({
          where: { id: dto.ngoId },
          select: {
            id: true,
            isActive: true,
            verificationStatus: true,
          },
        });

        if (!ngo || !ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
          throw new BadRequestException(
            'Selected NGO is not verified or is currently inactive.',
          );
        }

        const address = await tx.address.findUnique({
          where: { id: dto.addressId },
          select: { id: true, userId: true },
        });
        if (!address) {
          throw new NotFoundException('Pickup address not found.');
        }
        if (address.userId !== donorId) {
          throw new ForbiddenException(
            'You can only use your own saved pickup addresses.',
          );
        }

        const uniqueCategoryIds = [...new Set(dto.items.map((i) => i.categoryId))];
        const categories = await tx.category.findMany({
          where: {
            id: { in: uniqueCategoryIds },
            isActive: true,
          },
          select: { id: true },
        });
        if (categories.length !== uniqueCategoryIds.length) {
          throw new BadRequestException(
            'One or more selected item categories are invalid or inactive.',
          );
        }

        const evidenceIds = [...new Set(dto.evidenceFileIds ?? [])];
        if (evidenceIds.length > 0) {
          const evidenceRecords = await tx.evidenceFile.findMany({
            where: { id: { in: evidenceIds } },
            select: { id: true, uploadedBy: true, donationId: true },
          });

          if (evidenceRecords.length !== evidenceIds.length) {
            throw new BadRequestException('One or more uploaded photos were not found.');
          }

          for (const ev of evidenceRecords) {
            if (ev.uploadedBy !== donorId) {
              throw new ForbiddenException(
                'You can only attach photos uploaded by your account.',
              );
            }
            if (ev.donationId !== null) {
              throw new BadRequestException(
                'One or more uploaded photos are already attached to another donation.',
              );
            }
          }
        }

        const donationCode = this.generateDonationCode();

        const donation = await tx.donation.create({
          data: {
            donationCode,
            donorId,
            ngoId: dto.ngoId,
            addressId: dto.addressId,
            description: dto.description?.trim() || null,
            pickupDate,
            pickupTimeSlot: dto.pickupTimeSlot.trim(),
            status: DonationStatus.PENDING,
            idempotencyKey,
            items: {
              create: dto.items.map((item) => ({
                categoryId: item.categoryId,
                itemName: item.itemName.trim(),
                description: item.description?.trim() || null,
                quantity: item.quantity,
                unit: item.unit.trim(),
                condition: item.condition,
              })),
            },
            statusEvents: {
              create: {
                status: DonationStatus.PENDING,
                updatedBy: donorId,
                remarks: 'Donation submitted by donor and awaiting NGO review.',
              },
            },
          },
          select: { id: true },
        });

        if (evidenceIds.length > 0) {
          await tx.evidenceFile.updateMany({
            where: {
              id: { in: evidenceIds },
              uploadedBy: donorId,
              donationId: null,
            },
            data: { donationId: donation.id },
          });
        }

        return tx.donation.findUniqueOrThrow({
          where: { id: donation.id },
          include: donationInclude,
        });
      });

      return this.toDonationResponse(created);
    } catch (error) {
      if (
        idempotencyKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.donation.findUnique({
          where: {
            donorId_idempotencyKey: {
              donorId,
              idempotencyKey,
            },
          },
          include: donationInclude,
        });
        if (existing) {
          return this.toDonationResponse(existing);
        }
      }
      throw error;
    }
  }

  async findAllForDonor(donorId: string) {
    const donations = await this.prisma.donation.findMany({
      where: { donorId },
      orderBy: { createdAt: 'desc' },
      include: donationInclude,
    });

    return donations.map((d) => this.toDonationResponse(d));
  }

  async findOneForDonor(id: string, donorId: string) {
    const donation = await this.prisma.donation.findUnique({
      where: { id },
      include: donationInclude,
    });

    if (!donation) {
      throw new NotFoundException('Donation not found.');
    }

    if (donation.donorId !== donorId) {
      throw new ForbiddenException(
        'You do not have permission to view this donation.',
      );
    }

    return this.toDonationResponse(donation);
  }

  async updatePendingForDonor(
    id: string,
    donorId: string,
    dto: UpdateDonationDto,
  ) {
    const existing = await this.prisma.donation.findUnique({
      where: { id },
      select: { id: true, donorId: true, status: true },
    });

    if (!existing) {
      throw new NotFoundException('Donation not found.');
    }
    if (existing.donorId !== donorId) {
      throw new ForbiddenException(
        'You do not have permission to modify this donation.',
      );
    }
    if (existing.status !== DonationStatus.PENDING) {
      throw new BadRequestException(
        'Only pending donations can be edited before NGO acceptance.',
      );
    }

    if (dto.addressId) {
      const address = await this.prisma.address.findUnique({
        where: { id: dto.addressId },
        select: { id: true, userId: true },
      });
      if (!address) {
        throw new NotFoundException('Pickup address not found.');
      }
      if (address.userId !== donorId) {
        throw new ForbiddenException(
          'You can only use your own saved pickup addresses.',
        );
      }
    }

    const updated = await this.prisma.donation.update({
      where: { id },
      data: {
        ...(dto.addressId !== undefined ? { addressId: dto.addressId } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.pickupDate !== undefined
          ? { pickupDate: new Date(dto.pickupDate) }
          : {}),
        ...(dto.pickupTimeSlot !== undefined
          ? { pickupTimeSlot: dto.pickupTimeSlot.trim() }
          : {}),
      },
      include: donationInclude,
    });

    return this.toDonationResponse(updated);
  }

  async cancelPendingForDonor(id: string, donorId: string) {
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.donation.findUnique({
        where: { id },
        select: { id: true, donorId: true, status: true },
      });

      if (!existing) {
        throw new NotFoundException('Donation not found.');
      }
      if (existing.donorId !== donorId) {
        throw new ForbiddenException(
          'You do not have permission to cancel this donation.',
        );
      }
      if (existing.status !== DonationStatus.PENDING) {
        throw new BadRequestException(
          'Only pending donations can be cancelled before NGO processing.',
        );
      }

      await tx.donation.update({
        where: { id },
        data: { status: DonationStatus.CANCELLED },
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId: id,
          status: DonationStatus.CANCELLED,
          updatedBy: donorId,
          remarks: 'Donation cancelled by donor while pending.',
        },
      });

      return tx.donation.findUniqueOrThrow({
        where: { id },
        include: donationInclude,
      });
    });

    return this.toDonationResponse(cancelled);
  }

  async verifyAssignedPicker(donationDonorId: string, id: string, notes?: string) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const donation = await tx.donation.findUnique({
        where: { id },
        include: donationInclude,
      });

      if (!donation) {
        throw new NotFoundException('Donation not found.');
      }
      if (donation.donorId !== donationDonorId) {
        throw new ForbiddenException(
          'You do not have permission to verify a picker for this donation.',
        );
      }

      const activeAssignment =
        (donation.assignments ?? []).find(
          (a) => a.status !== AssignmentStatus.CANCELLED,
        ) ?? null;

      if (!activeAssignment?.picker) {
        throw new BadRequestException(
          'No picker has been assigned to this donation yet.',
        );
      }

      if (
        activeAssignment.picker.verificationStatus !==
        VerificationStatus.VERIFIED
      ) {
        throw new BadRequestException(
          'Assigned picker does not hold active ARPIVA verification.',
        );
      }

      const cleanNote = notes?.trim();
      await tx.donationStatusEvent.create({
        data: {
          donationId: id,
          previousStatus: donation.status,
          status: donation.status,
          actorRole: UserRole.DONOR,
          updatedBy: donationDonorId,
          remarks: cleanNote
            ? `Donor verified picker identity (${activeAssignment.picker.fullName}): ${cleanNote}`
            : `Donor verified picker identity (${activeAssignment.picker.fullName}).`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: donationDonorId,
          actorRole: UserRole.DONOR,
          action: 'DONOR_VERIFIED_PICKER',
          entityType: 'DONATION_ASSIGNMENT',
          entityId: activeAssignment.id,
          details: `Donation=${donation.donationCode}, Picker=${activeAssignment.picker.id}`,
        },
      });

      return tx.donation.findUniqueOrThrow({
        where: { id },
        include: donationInclude,
      });
    });

    return this.toDonationResponse(updated);
  }

  private generateDonationCode(): string {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `ARP-${y}${m}${d}-${suffix}`;
  }

  async createMoneyQrIntent(donorId: string, dto: CreateMoneyQrDto) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { id: dto.ngoId },
      select: {
        id: true,
        organizationName: true,
        isActive: true,
        verificationStatus: true,
        upiId: true,
        upiMerchantName: true,
      },
    });

    if (!ngo || !ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new BadRequestException(
        'Selected NGO must be active and verified to generate a UPI QR code.',
      );
    }

    const upiId = ngo.upiId?.trim() ?? '';
    if (!upiId) {
      throw new BadRequestException(
        'This NGO does not have an administrator-verified UPI ID configured yet.',
      );
    }

    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: 'default' },
      select: { minMoneyDonationInr: true, maxMoneyDonationInr: true },
    });
    const minInr = setting?.minMoneyDonationInr ?? 1;
    const maxInr = setting?.maxMoneyDonationInr ?? 100000;
    if (dto.amountInr < minInr || dto.amountInr > maxInr) {
      throw new BadRequestException(
        `Amount must be between INR ${minInr} and INR ${maxInr}.`,
      );
    }

    const merchantName = (ngo.upiMerchantName?.trim() || ngo.organizationName).slice(0, 80);
    const referenceCode = `MNY-${randomBytes(4).toString('hex').toUpperCase()}`;
    const note = dto.donorNote?.trim() || `ARPIVA-${referenceCode}`;
    const params = new URLSearchParams({
      pa: upiId,
      pn: merchantName,
      am: `${dto.amountInr}.00`,
      cu: 'INR',
      tn: note,
    });
    const upiUri = `upi://pay?${params.toString()}`;

    const record = await this.prisma.moneyDonation.create({
      data: {
        referenceCode,
        donorId,
        ngoId: ngo.id,
        amountInr: dto.amountInr,
        upiIdUsed: upiId,
        upiMerchantName: merchantName,
        upiUri,
        status: 'QR_GENERATED',
        donorNote: dto.donorNote?.trim() || null,
      },
      include: {
        ngo: {
          select: { id: true, organizationName: true, location: true },
        },
      },
    });

    return {
      ...record,
      verificationStatus: 'UNVERIFIED_MANUAL_QR',
      disclaimer:
        'Scanning or initiating a UPI transfer does not automatically verify payment on ARPIVA. No automated payment receipt is issued.',
    };
  }

  async listMoneyQrForDonor(donorId: string) {
    const records = await this.prisma.moneyDonation.findMany({
      where: { donorId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        ngo: { select: { id: true, organizationName: true, location: true } },
      },
    });
    return records.map((r) => ({
      ...r,
      verificationStatus: 'UNVERIFIED_MANUAL_QR',
    }));
  }

  private toDonationResponse(donation: any) {
    const evidenceFiles = (donation.evidenceFiles ?? []).map((ev: any) => ({
      ...ev,
      url: `/api/v1/uploads/${ev.id}`,
    }));

    const activeAssignment =
      (donation.assignments ?? []).find(
        (a: any) => a.status !== AssignmentStatus.CANCELLED,
      ) ?? null;
    const verificationEvent = (donation.statusEvents ?? []).find(
      (ev: any) =>
        typeof ev.remarks === 'string' &&
        ev.remarks.startsWith('Donor verified picker identity'),
    );

    return {
      ...donation,
      evidenceFiles,
      pickerName: activeAssignment?.picker?.fullName ?? donation.pickerName ?? null,
      assignedPicker: activeAssignment?.picker
        ? {
            assignmentId: activeAssignment.id,
            assignmentStatus: activeAssignment.status,
            pickerId: activeAssignment.picker.id,
            fullName: activeAssignment.picker.fullName,
            mobile: activeAssignment.picker.mobile,
            city: activeAssignment.picker.city,
            verificationStatus: activeAssignment.picker.verificationStatus,
            isVerified:
              activeAssignment.picker.verificationStatus ===
              VerificationStatus.VERIFIED,
            verifiedAt: activeAssignment.picker.verifiedAt,
            assignedAt: activeAssignment.assignedAt,
            donorVerifiedAt: verificationEvent?.createdAt ?? null,
            donorVerificationRemarks: verificationEvent?.remarks ?? null,
          }
        : null,
    };
  }
}
