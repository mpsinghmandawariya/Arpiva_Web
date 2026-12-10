import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentStatus,
  DonationStatus,
  EvidenceType,
  Prisma,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UploadsService } from '../uploads/uploads.service';
import { CreateDistributionDto } from './dto/ngo-distribution.dto';
import { CreateNgoPickerDto, NgoAssignPickerDto } from './dto/ngo-picker.dto';
import { RegisterNgoDto } from './dto/register-ngo.dto';
import { UpdateNgoDto } from './dto/update-ngo.dto';

const ACTIVE_ASSIGNMENT_STATUSES: AssignmentStatus[] = [
  AssignmentStatus.ASSIGNED,
  AssignmentStatus.ACCEPTED,
  AssignmentStatus.ARRIVED_PICKUP,
  AssignmentStatus.PICKED_UP,
  AssignmentStatus.IN_TRANSIT,
  AssignmentStatus.ARRIVED_DELIVERY,
];

export interface ListNgosQuery {
  search?: string;
  category?: string;
  verified?: string;
}

const ngoDonationInclude = {
  donor: {
    select: {
      id: true,
      fullName: true,
      mobile: true,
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
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      status: true,
      remarks: true,
      createdAt: true,
    },
  },
  assignments: {
    orderBy: { assignedAt: 'desc' as const },
    include: {
      picker: {
        select: {
          id: true,
          fullName: true,
          mobile: true,
          city: true,
          verificationStatus: true,
          isAvailable: true,
        },
      },
      pickupJob: true,
    },
  },
};

@Injectable()
export class NgosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async findAll(query: ListNgosQuery) {
    const onlyVerified = query.verified !== 'false';
    const search = query.search?.trim();
    const category = query.category?.trim();

    const ngos = await this.prisma.ngo.findMany({
      where: {
        isActive: true,
        ...(onlyVerified ? { verificationStatus: VerificationStatus.VERIFIED } : {}),
        ...(category && category !== 'All'
          ? { acceptedCategories: { has: category } }
          : {}),
        ...(search
          ? {
              OR: [
                { organizationName: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
                { location: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { organizationName: 'asc' },
      include: {
        requirements: {
          where: { status: 'ACTIVE' },
          include: {
            items: {
              include: { category: true },
            },
          },
        },
      },
    });

    return ngos.map((ngo) => this.toNgoResponse(ngo));
  }

  async findOne(id: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { id },
      include: {
        requirements: {
          where: { status: 'ACTIVE' },
          include: {
            items: {
              include: { category: true },
            },
          },
        },
      },
    });

    if (!ngo || !ngo.isActive) {
      throw new NotFoundException('NGO not found.');
    }

    return this.toNgoResponse(ngo);
  }

  async findRequirements(id: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { id },
      select: { id: true, isActive: true },
    });

    if (!ngo || !ngo.isActive) {
      throw new NotFoundException('NGO not found.');
    }

    const reqs = await this.prisma.ngoRequirement.findMany({
      where: { ngoId: id, status: 'ACTIVE' },
      include: {
        items: {
          include: { category: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reqs.flatMap((req) =>
      req.items.map((item) => ({
        id: item.id,
        requirementId: req.id,
        title: item.itemName,
        category: item.category.categoryName,
        requiredQuantity: item.requiredQuantity,
        receivedQuantity: item.receivedQuantity,
        unit: item.unit,
      })),
    );
  }

  async registerForUser(userId: string, dto: RegisterNgoDto) {
    const existing = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'An NGO profile is already registered for this account.',
      );
    }

    const created = await this.prisma.ngo.create({
      data: {
        userId,
        organizationName: dto.organizationName.trim(),
        registrationNumber: dto.registrationNumber?.trim() || null,
        organizationType: dto.organizationType?.trim() || null,
        establishedDate: dto.establishedDate
          ? new Date(dto.establishedDate)
          : null,
        description: dto.description.trim(),
        location: dto.location.trim(),
        addressText: dto.addressText?.trim() || null,
        city: dto.city?.trim() || null,
        state: dto.state?.trim() || null,
        pincode: dto.pincode?.trim() || null,
        contactPerson: dto.contactPerson?.trim() || null,
        contactEmail: dto.contactEmail?.trim().toLowerCase() || null,
        contactPhone: dto.contactPhone?.trim() || null,
        website: dto.website?.trim() || null,
        acceptedCategories: dto.acceptedCategories.map((c) => c.trim()),
        verificationStatus: VerificationStatus.PENDING,
        isActive: true,
      },
      include: {
        documents: true,
        requirements: {
          include: { items: { include: { category: true } } },
        },
      },
    });

    return this.toNgoResponse(created, true);
  }

  async getMyNgo(userId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      include: {
        documents: {
          orderBy: { uploadedAt: 'desc' },
        },
        requirements: {
          orderBy: { createdAt: 'desc' },
          include: { items: { include: { category: true } } },
        },
      },
    });

    if (!ngo) {
      throw new NotFoundException(
        'NGO profile has not been registered for this account yet.',
      );
    }

    return this.toNgoResponse(ngo, true);
  }

  async updateMyNgo(userId: string, dto: UpdateNgoDto) {
    const existing = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('NGO profile not found.');
    }

    const updated = await this.prisma.ngo.update({
      where: { userId },
      data: {
        ...(dto.organizationName !== undefined
          ? { organizationName: dto.organizationName.trim() }
          : {}),
        ...(dto.registrationNumber !== undefined
          ? { registrationNumber: dto.registrationNumber.trim() || null }
          : {}),
        ...(dto.organizationType !== undefined
          ? { organizationType: dto.organizationType.trim() || null }
          : {}),
        ...(dto.establishedDate !== undefined
          ? {
              establishedDate: dto.establishedDate
                ? new Date(dto.establishedDate)
                : null,
            }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.location !== undefined ? { location: dto.location.trim() } : {}),
        ...(dto.addressText !== undefined
          ? { addressText: dto.addressText.trim() || null }
          : {}),
        ...(dto.city !== undefined ? { city: dto.city.trim() || null } : {}),
        ...(dto.state !== undefined ? { state: dto.state.trim() || null } : {}),
        ...(dto.pincode !== undefined
          ? { pincode: dto.pincode.trim() || null }
          : {}),
        ...(dto.contactPerson !== undefined
          ? { contactPerson: dto.contactPerson.trim() || null }
          : {}),
        ...(dto.contactEmail !== undefined
          ? { contactEmail: dto.contactEmail.trim().toLowerCase() || null }
          : {}),
        ...(dto.contactPhone !== undefined
          ? { contactPhone: dto.contactPhone.trim() || null }
          : {}),
        ...(dto.website !== undefined
          ? { website: dto.website.trim() || null }
          : {}),
        ...(dto.acceptedCategories !== undefined
          ? { acceptedCategories: dto.acceptedCategories.map((c) => c.trim()) }
          : {}),
      },
      include: {
        documents: { orderBy: { uploadedAt: 'desc' } },
        requirements: {
          include: { items: { include: { category: true } } },
        },
      },
    });

    return this.toNgoResponse(updated, true);
  }

  async uploadMyLogo(
    userId: string,
    file: Express.Multer.File | undefined,
  ) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!ngo) {
      throw new NotFoundException(
        'Register your NGO profile before uploading an organization logo.',
      );
    }

    const uploaded = await this.uploadsService.saveNgoLogo(file, ngo.id);
    await this.prisma.ngo.update({
      where: { id: ngo.id },
      data: { imageUrl: uploaded.url },
    });

    return uploaded;
  }

  async getDashboardStats(userId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true, organizationName: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    const [
      totalRequests,
      pendingRequests,
      acceptedDonations,
      upcomingPickups,
      itemsReceivedCount,
      pendingDistribution,
      completedDonations,
      recentEvents,
    ] = await Promise.all([
      this.prisma.donation.count({ where: { ngoId: ngo.id } }),
      this.prisma.donation.count({
        where: { ngoId: ngo.id, status: DonationStatus.PENDING },
      }),
      this.prisma.donation.count({
        where: { ngoId: ngo.id, status: DonationStatus.ACCEPTED },
      }),
      this.prisma.donation.count({
        where: {
          ngoId: ngo.id,
          status: {
            in: [
              DonationStatus.PICKER_ASSIGNED,
              DonationStatus.PICKED_UP,
              DonationStatus.IN_TRANSIT,
              DonationStatus.DELIVERED,
            ],
          },
        },
      }),
      this.prisma.donation.count({
        where: {
          ngoId: ngo.id,
          status: {
            in: [
              DonationStatus.RECEIPT_CONFIRMED,
              DonationStatus.DISTRIBUTED,
              DonationStatus.COMPLETED,
            ],
          },
        },
      }),
      this.prisma.donation.count({
        where: {
          ngoId: ngo.id,
          status: {
            in: [DonationStatus.RECEIPT_CONFIRMED, DonationStatus.DISTRIBUTED],
          },
        },
      }),
      this.prisma.donation.count({
        where: { ngoId: ngo.id, status: DonationStatus.COMPLETED },
      }),
      this.prisma.donationStatusEvent.findMany({
        where: { donation: { ngoId: ngo.id } },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          donation: { select: { id: true, donationCode: true } },
        },
      }),
    ]);

    return {
      totalRequests,
      pendingRequests,
      acceptedDonations,
      upcomingPickups,
      itemsReceived: itemsReceivedCount,
      pendingDistribution,
      completedDonations,
      recentActivities: recentEvents.map((ev) => ({
        id: ev.id,
        donationId: ev.donation.id,
        donationCode: ev.donation.donationCode,
        status: ev.status,
        remarks: ev.remarks,
        createdAt: ev.createdAt,
      })),
    };
  }

  async getIncomingDonationDetails(userId: string, donationId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    const donation = await this.prisma.donation.findUnique({
      where: { id: donationId },
      include: {
        ...ngoDonationInclude,
        distributions: {
          orderBy: { distributionDate: 'desc' },
        },
      },
    });
    if (!donation) {
      throw new NotFoundException('Donation not found.');
    }
    if (donation.ngoId !== ngo.id) {
      throw new ForbiddenException(
        'You do not have permission to view this donation.',
      );
    }

    return {
      ...this.formatNgoDonation(donation),
      distributions: donation.distributions,
    };
  }

  async listDistributions(userId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    const donations = await this.prisma.donation.findMany({
      where: {
        ngoId: ngo.id,
        status: {
          in: [
            DonationStatus.RECEIPT_CONFIRMED,
            DonationStatus.DISTRIBUTED,
            DonationStatus.COMPLETED,
          ],
        },
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        ...ngoDonationInclude,
        distributions: {
          orderBy: { distributionDate: 'desc' },
        },
      },
    });

    return donations.map((d) => {
      const distributedByItem = new Map<string, number>();
      for (const rec of d.distributions) {
        if (rec.donationItemId) {
          distributedByItem.set(
            rec.donationItemId,
            (distributedByItem.get(rec.donationItemId) ?? 0) +
              rec.distributedQuantity,
          );
        }
      }

      const itemsSummary = d.items.map((item) => {
        const distributed = distributedByItem.get(item.id) ?? 0;
        const remaining = Math.max(0, item.quantity - distributed);
        return {
          id: item.id,
          itemName: item.itemName,
          categoryName: item.category?.categoryName ?? 'General',
          receivedQuantity: item.quantity,
          distributedQuantity: distributed,
          remainingQuantity: remaining,
          unit: item.unit,
          condition: item.condition,
        };
      });

      const allReconciled =
        itemsSummary.length > 0 &&
        itemsSummary.every((item) => item.remainingQuantity === 0);

      return {
        ...this.formatNgoDonation(d),
        itemsSummary,
        allReconciled,
        distributions: d.distributions,
      };
    });
  }

  async uploadDistributionProof(
    userId: string,
    donationId: string,
    file: Express.Multer.File | undefined,
  ) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true, isActive: true, verificationStatus: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }
    if (!ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ForbiddenException(
        'Only verified and active NGOs can upload distribution proof.',
      );
    }

    const donation = await this.prisma.donation.findUnique({
      where: { id: donationId },
      select: { id: true, ngoId: true, status: true },
    });
    if (!donation) {
      throw new NotFoundException('Donation not found.');
    }
    if (donation.ngoId !== ngo.id) {
      throw new ForbiddenException(
        'You can only upload distribution proof for your own donations.',
      );
    }
    const allowed: DonationStatus[] = [
      DonationStatus.RECEIPT_CONFIRMED,
      DonationStatus.DISTRIBUTED,
    ];
    if (!allowed.includes(donation.status)) {
      throw new BadRequestException(
        'NGO must confirm receipt before uploading distribution evidence.',
      );
    }

    return this.uploadsService.saveEvidencePhoto(
      file,
      userId,
      EvidenceType.DISTRIBUTION_PROOF,
      'distribution-proofs',
      donationId,
    );
  }

  async recordDistribution(
    userId: string,
    donationId: string,
    dto: CreateDistributionDto,
  ) {
    const distDate = new Date(dto.distributionDate);
    if (Number.isNaN(distDate.getTime())) {
      throw new BadRequestException('Invalid distribution date.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const ngo = await tx.ngo.findUnique({
        where: { userId },
        select: {
          id: true,
          organizationName: true,
          isActive: true,
          verificationStatus: true,
        },
      });
      if (!ngo) {
        throw new NotFoundException('NGO profile not found.');
      }
      if (!ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
        throw new ForbiddenException(
          'Only verified and active NGOs can record distributions.',
        );
      }

      const donation = await tx.donation.findUnique({
        where: { id: donationId },
        include: {
          items: true,
          distributions: true,
        },
      });
      if (!donation) {
        throw new NotFoundException('Donation not found.');
      }
      if (donation.ngoId !== ngo.id) {
        throw new ForbiddenException(
          'You can only record distributions for your NGO donations.',
        );
      }

      if (
        donation.status !== DonationStatus.RECEIPT_CONFIRMED &&
        donation.status !== DonationStatus.DISTRIBUTED
      ) {
        throw new BadRequestException(
          `Donation receipt must be confirmed before recording distribution (current: ${donation.status}).`,
        );
      }

      const item = donation.items.find((i) => i.id === dto.donationItemId);
      if (!item) {
        throw new BadRequestException(
          'Selected donation item does not belong to this donation.',
        );
      }

      const alreadyDistributed = donation.distributions
        .filter((rec) => rec.donationItemId === item.id)
        .reduce((sum, rec) => sum + rec.distributedQuantity, 0);
      const availableRemaining = item.quantity - alreadyDistributed;

      if (dto.distributedQuantity > availableRemaining) {
        throw new BadRequestException(
          `Distributed quantity (${dto.distributedQuantity}) cannot exceed remaining received quantity (${availableRemaining} ${item.unit}).`,
        );
      }

      const nextRemaining = availableRemaining - dto.distributedQuantity;

      const record = await tx.distributionRecord.create({
        data: {
          donationId,
          donationItemId: item.id,
          ngoId: ngo.id,
          recordedBy: userId,
          itemName: item.itemName,
          distributedQuantity: dto.distributedQuantity,
          remainingQuantity: nextRemaining,
          unit: item.unit,
          beneficiaryCount: dto.beneficiaryCount ?? null,
          beneficiarySummary: dto.beneficiarySummary?.trim() || null,
          distributionDate: distDate,
          remarks: dto.remarks?.trim() || null,
        },
      });

      const allDistributions = [...donation.distributions, record];
      const allReconciled = donation.items.every((it) => {
        const distributed = allDistributions
          .filter((r) => r.donationItemId === it.id)
          .reduce((s, r) => s + r.distributedQuantity, 0);
        return distributed === it.quantity;
      });

      if (dto.markComplete && !allReconciled) {
        throw new BadRequestException(
          'Cannot mark donation completed until all received item quantities are fully distributed.',
        );
      }

      const nextStatus =
        dto.markComplete && allReconciled
          ? DonationStatus.COMPLETED
          : DonationStatus.DISTRIBUTED;

      await tx.donation.update({
        where: { id: donationId },
        data: { status: nextStatus },
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId,
          previousStatus: donation.status,
          status: nextStatus,
          actorRole: UserRole.NGO,
          updatedBy: userId,
          remarks:
            dto.remarks?.trim() ||
            `Distributed ${dto.distributedQuantity} ${item.unit} of ${item.itemName}.`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: userId,
          actorRole: UserRole.NGO,
          action:
            nextStatus === DonationStatus.COMPLETED
              ? 'NGO_DISTRIBUTION_COMPLETED'
              : 'NGO_DISTRIBUTION_RECORDED',
          entityType: 'DISTRIBUTION_RECORD',
          entityId: record.id,
          details: `Donation=${donation.donationCode}, Item=${item.itemName}, Qty=${dto.distributedQuantity}/${item.quantity}`,
        },
      });

      return { record, donation, nextStatus, ngo };
    });

    await this.notificationsService.create({
      userId: result.donation.donorId,
      title:
        result.nextStatus === DonationStatus.COMPLETED
          ? 'Donation Distribution Completed'
          : 'Donation Distribution Updated',
      message:
        result.nextStatus === DonationStatus.COMPLETED
          ? `${result.ngo.organizationName} completed distributing all items from donation ${result.donation.donationCode}.`
          : `${result.ngo.organizationName} recorded distribution for ${result.donation.donationCode}.`,
      type: 'DONATION_DISTRIBUTED',
      referenceId: result.donation.id,
    });

    return result.record;
  }

  async completeDonationDistribution(
    userId: string,
    donationId: string,
    remarks?: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const ngo = await tx.ngo.findUnique({
        where: { userId },
        select: {
          id: true,
          organizationName: true,
          isActive: true,
          verificationStatus: true,
        },
      });
      if (!ngo) {
        throw new NotFoundException('NGO profile not found.');
      }
      if (!ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
        throw new ForbiddenException(
          'Only verified and active NGOs can complete donations.',
        );
      }

      const donation = await tx.donation.findUnique({
        where: { id: donationId },
        include: { items: true, distributions: true },
      });
      if (!donation) {
        throw new NotFoundException('Donation not found.');
      }
      if (donation.ngoId !== ngo.id) {
        throw new ForbiddenException(
          'You can only complete your own NGO donations.',
        );
      }
      if (donation.status !== DonationStatus.DISTRIBUTED) {
        throw new BadRequestException(
          `Donation must be in DISTRIBUTED status to complete (current: ${donation.status}).`,
        );
      }

      const allReconciled = donation.items.every((it) => {
        const distributed = donation.distributions
          .filter((r) => r.donationItemId === it.id)
          .reduce((s, r) => s + r.distributedQuantity, 0);
        return distributed === it.quantity;
      });
      if (!allReconciled) {
        throw new BadRequestException(
          'All received item quantities must be accounted for before completing the donation.',
        );
      }

      const updated = await tx.donation.update({
        where: { id: donationId },
        data: { status: DonationStatus.COMPLETED },
        include: ngoDonationInclude,
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId,
          previousStatus: donation.status,
          status: DonationStatus.COMPLETED,
          actorRole: UserRole.NGO,
          updatedBy: userId,
          remarks:
            remarks?.trim() ||
            `All donated items fully distributed and completed by ${ngo.organizationName}.`,
        },
      });

      return { updated, ngo };
    });

    await this.notificationsService.create({
      userId: result.updated.donorId,
      title: 'Donation Lifecycle Completed',
      message: `${result.ngo.organizationName} completed distribution of donation ${result.updated.donationCode}.`,
      type: 'DONATION_COMPLETED',
      referenceId: result.updated.id,
    });

    return this.formatNgoDonation(result.updated);
  }

  async getReports(userId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true, organizationName: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    const [donations, distributions] = await Promise.all([
      this.prisma.donation.findMany({
        where: { ngoId: ngo.id },
        orderBy: { createdAt: 'desc' },
        include: {
          items: { include: { category: { select: { categoryName: true } } } },
        },
      }),
      this.prisma.distributionRecord.findMany({
        where: { ngoId: ngo.id },
        orderBy: { distributionDate: 'desc' },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    const categoryTotals: Record<string, number> = {};
    const monthlyTotals: Record<string, number> = {};

    for (const d of donations) {
      statusCounts[d.status] = (statusCounts[d.status] ?? 0) + 1;
      const monthKey = d.createdAt.toISOString().slice(0, 7);
      monthlyTotals[monthKey] = (monthlyTotals[monthKey] ?? 0) + 1;
      for (const item of d.items) {
        const cat = item.category?.categoryName ?? 'General';
        categoryTotals[cat] = (categoryTotals[cat] ?? 0) + item.quantity;
      }
    }

    const totalDistributedUnits = distributions.reduce(
      (sum, rec) => sum + rec.distributedQuantity,
      0,
    );
    const totalBeneficiaries = distributions.reduce(
      (sum, rec) => sum + (rec.beneficiaryCount ?? 0),
      0,
    );

    return {
      organizationName: ngo.organizationName,
      totalDonations: donations.length,
      totalDistributionRecords: distributions.length,
      totalDistributedUnits,
      totalBeneficiaries,
      statusCounts,
      categoryTotals,
      monthlyTotals,
    };
  }

  async getMoneyDonations(userId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: {
        id: true,
        organizationName: true,
        upiId: true,
        upiMerchantName: true,
      },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    const records = await this.prisma.moneyDonation.findMany({
      where: { ngoId: ngo.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        donor: { select: { id: true, fullName: true, email: true } },
      },
    });

    return {
      ngoId: ngo.id,
      organizationName: ngo.organizationName,
      upiId: ngo.upiId ?? null,
      upiMerchantName: ngo.upiMerchantName ?? ngo.organizationName,
      disclaimer:
        'Only administrator-configured UPI IDs are used for donor QR codes. QR intents do not verify payment settlement.',
      records,
    };
  }

  async uploadMyDocument(
    userId: string,
    documentType: string,
    file: Express.Multer.File | undefined,
  ) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!ngo) {
      throw new NotFoundException(
        'Register your NGO profile before uploading verification documents.',
      );
    }

    const normalizedType = documentType?.trim();
    if (!normalizedType || normalizedType.length < 2) {
      throw new BadRequestException('Document type is required.');
    }

    return this.uploadsService.saveNgoDocument(file, ngo.id, normalizedType);
  }

  async getIncomingDonations(userId: string, statusFilter?: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    let statusWhere: DonationStatus | undefined;
    if (statusFilter && statusFilter !== 'ALL') {
      const upper = statusFilter.toUpperCase();
      if (Object.values(DonationStatus).includes(upper as DonationStatus)) {
        statusWhere = upper as DonationStatus;
      }
    }

    const donations = await this.prisma.donation.findMany({
      where: {
        ngoId: ngo.id,
        ...(statusWhere ? { status: statusWhere } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: ngoDonationInclude,
    });

    return donations.map((d) => this.formatNgoDonation(d));
  }

  async listPickersForNgo(userId: string) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: { id: true, isActive: true, verificationStatus: true },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }

    const pickers = await this.prisma.pickerProfile.findMany({
      where: {
        isActive: true,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      orderBy: [{ isAvailable: 'desc' }, { createdAt: 'desc' }],
      include: {
        user: {
          select: {
            id: true,
            email: true,
            active: true,
          },
        },
        _count: {
          select: {
            assignments: {
              where: { status: { in: ACTIVE_ASSIGNMENT_STATUSES } },
            },
          },
        },
      },
    });

    return pickers.map((p) => ({
      id: p.id,
      userId: p.userId,
      fullName: p.fullName,
      email: p.user?.email ?? null,
      mobile: p.mobile,
      addressLine: p.addressLine,
      city: p.city,
      pincode: p.pincode,
      isAvailable: p.isAvailable,
      isActive: p.isActive,
      verificationStatus: p.verificationStatus,
      isVerified: p.verificationStatus === VerificationStatus.VERIFIED,
      activeAssignmentsCount: p._count?.assignments ?? 0,
      createdAt: p.createdAt,
    }));
  }

  async createPickerForNgo(userId: string, dto: CreateNgoPickerDto) {
    const ngo = await this.prisma.ngo.findUnique({
      where: { userId },
      select: {
        id: true,
        organizationName: true,
        isActive: true,
        verificationStatus: true,
      },
    });
    if (!ngo) {
      throw new NotFoundException('NGO profile not found.');
    }
    if (!ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ForbiddenException(
        'Only verified and active NGOs can register pickers.',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const mobile = dto.mobile.trim();
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    let createdPicker: any;
    try {
      createdPicker = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            fullName: dto.fullName.trim(),
            email,
            mobile,
            passwordHash,
            role: UserRole.PICKER,
            active: true,
            emailVerified: true,
          },
        });

        const picker = await tx.pickerProfile.create({
          data: {
            userId: user.id,
            fullName: dto.fullName.trim(),
            mobile,
            addressLine: dto.addressLine.trim(),
            city: dto.city.trim(),
            pincode: dto.pincode.trim(),
            isAvailable: true,
            isActive: true,
            verificationStatus: VerificationStatus.VERIFIED,
            verifiedAt: new Date(),
          },
          include: {
            user: {
              select: { id: true, email: true, active: true },
            },
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: userId,
            actorRole: UserRole.NGO,
            action: 'NGO_PICKER_ADDED',
            entityType: 'PICKER_PROFILE',
            entityId: picker.id,
            details: `Picker=${picker.fullName} added by NGO ${ngo.organizationName}`,
          },
        });

        return picker;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A user with this email or mobile number already exists.',
        );
      }
      throw error;
    }

    return {
      id: createdPicker.id,
      userId: createdPicker.userId,
      fullName: createdPicker.fullName,
      email: createdPicker.user?.email ?? email,
      mobile: createdPicker.mobile,
      addressLine: createdPicker.addressLine,
      city: createdPicker.city,
      pincode: createdPicker.pincode,
      isAvailable: createdPicker.isAvailable,
      isActive: createdPicker.isActive,
      verificationStatus: createdPicker.verificationStatus,
      isVerified: true,
      activeAssignmentsCount: 0,
      createdAt: createdPicker.createdAt,
    };
  }

  async assignPickerToDonation(
    userId: string,
    donationId: string,
    dto: NgoAssignPickerDto,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const ngo = await tx.ngo.findUnique({
        where: { userId },
        select: {
          id: true,
          organizationName: true,
          isActive: true,
          verificationStatus: true,
        },
      });
      if (!ngo) {
        throw new NotFoundException('NGO profile not found.');
      }
      if (!ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
        throw new ForbiddenException(
          'Only verified and active NGOs can assign pickers.',
        );
      }

      const picker = await tx.pickerProfile.findUnique({
        where: { id: dto.pickerId },
      });
      if (!picker) {
        throw new NotFoundException('Picker profile not found.');
      }
      if (
        picker.verificationStatus !== VerificationStatus.VERIFIED ||
        !picker.isActive
      ) {
        throw new BadRequestException(
          'Only verified and active pickers can be assigned to donations.',
        );
      }
      if (!picker.isAvailable) {
        throw new BadRequestException(
          'Selected picker is currently marked unavailable.',
        );
      }

      const donation = await tx.donation.findUnique({
        where: { id: donationId },
        select: {
          id: true,
          ngoId: true,
          donorId: true,
          donationCode: true,
          status: true,
        },
      });
      if (!donation) {
        throw new NotFoundException('Donation not found.');
      }
      if (donation.ngoId !== ngo.id) {
        throw new ForbiddenException(
          'You can only assign pickers to donations belonging to your NGO.',
        );
      }

      const existingActive = await tx.donationAssignment.findFirst({
        where: {
          donationId,
          status: { in: ACTIVE_ASSIGNMENT_STATUSES },
        },
        select: { id: true },
      });
      if (existingActive) {
        throw new ConflictException(
          'This donation already has an active picker assignment.',
        );
      }

      if (
        donation.status !== DonationStatus.ACCEPTED &&
        donation.status !== DonationStatus.FAILED_PICKUP
      ) {
        throw new BadRequestException(
          `Donation in ${donation.status} state cannot be assigned a picker.`,
        );
      }

      const assignment = await tx.donationAssignment.create({
        data: {
          donationId,
          pickerId: picker.id,
          assignedBy: userId,
          status: AssignmentStatus.ASSIGNED,
          notes: dto.notes?.trim() || null,
          pickupJob: { create: {} },
        },
      });

      await tx.donation.update({
        where: { id: donationId },
        data: { status: DonationStatus.PICKER_ASSIGNED },
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId,
          previousStatus: donation.status,
          status: DonationStatus.PICKER_ASSIGNED,
          actorRole: UserRole.NGO,
          updatedBy: userId,
          remarks:
            dto.notes?.trim() ||
            `${ngo.organizationName} assigned verified picker ${picker.fullName}.`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: userId,
          actorRole: UserRole.NGO,
          action: 'NGO_PICKER_ASSIGNED',
          entityType: 'DONATION_ASSIGNMENT',
          entityId: assignment.id,
          details: `Donation=${donation.donationCode}, Picker=${picker.id}`,
        },
      });

      const updatedDonation = await tx.donation.findUniqueOrThrow({
        where: { id: donationId },
        include: ngoDonationInclude,
      });

      return { updatedDonation, donation, picker, ngo, assignment };
    });

    await this.notificationsService.createMany([
      {
        userId: result.picker.userId,
        title: 'New NGO Pickup Assignment',
        message: `${result.ngo.organizationName} assigned donation ${result.donation.donationCode} to you for pickup.`,
        type: 'PICKUP_ASSIGNED',
        referenceId: result.assignment.id,
      },
      {
        userId: result.donation.donorId,
        title: 'Picker Assigned by NGO',
        message: `${result.picker.fullName} (Verified Picker) has been assigned for donation ${result.donation.donationCode}.`,
        type: 'PICKER_ASSIGNED',
        referenceId: result.donation.id,
      },
    ]);

    return this.formatNgoDonation(result.updatedDonation);
  }

  async acceptDonation(userId: string, donationId: string, remarks?: string) {
    return this.decideDonation(
      userId,
      donationId,
      DonationStatus.ACCEPTED,
      remarks?.trim() || 'Donation accepted by NGO.',
    );
  }

  async rejectDonation(userId: string, donationId: string, reason: string) {
    return this.decideDonation(
      userId,
      donationId,
      DonationStatus.REJECTED,
      reason.trim(),
    );
  }

  async confirmReceipt(userId: string, donationId: string, remarks?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const ngo = await tx.ngo.findUnique({
        where: { userId },
        select: {
          id: true,
          organizationName: true,
          isActive: true,
          verificationStatus: true,
        },
      });

      if (!ngo) {
        throw new NotFoundException('NGO profile not found.');
      }

      if (
        !ngo.isActive ||
        ngo.verificationStatus !== VerificationStatus.VERIFIED
      ) {
        throw new ForbiddenException(
          'Only verified and active NGOs can confirm receipt.',
        );
      }

      const result = await tx.donation.updateMany({
        where: {
          id: donationId,
          ngoId: ngo.id,
          status: DonationStatus.DELIVERED,
        },
        data: { status: DonationStatus.RECEIPT_CONFIRMED },
      });

      if (result.count === 0) {
        const existing = await tx.donation.findUnique({
          where: { id: donationId },
          select: { id: true, ngoId: true, status: true },
        });
        if (!existing) {
          throw new NotFoundException('Donation not found.');
        }
        if (existing.ngoId !== ngo.id) {
          throw new ForbiddenException(
            'You can only confirm receipt for donations assigned to your NGO.',
          );
        }
        throw new BadRequestException(
          `Donation must be DELIVERED before NGO receipt confirmation (current: ${existing.status}).`,
        );
      }

      const deliveredAssignment = await tx.donationAssignment.findFirst({
        where: {
          donationId,
          status: AssignmentStatus.DELIVERED,
        },
        orderBy: { assignedAt: 'desc' },
        select: { id: true },
      });
      if (deliveredAssignment) {
        await tx.pickupJob.upsert({
          where: { assignmentId: deliveredAssignment.id },
          create: {
            assignmentId: deliveredAssignment.id,
            ngoReceiptConfirmedAt: new Date(),
          },
          update: {
            ngoReceiptConfirmedAt: new Date(),
          },
        });
      }

      await tx.donationStatusEvent.create({
        data: {
          donationId,
          previousStatus: DonationStatus.DELIVERED,
          status: DonationStatus.RECEIPT_CONFIRMED,
          actorRole: UserRole.NGO,
          updatedBy: userId,
          remarks:
            remarks?.trim() ||
            `Receipt independently confirmed by ${ngo.organizationName}.`,
        },
      });

      const donation = await tx.donation.findUniqueOrThrow({
        where: { id: donationId },
        include: ngoDonationInclude,
      });
      return { donation, organizationName: ngo.organizationName };
    });

    await this.notificationsService.create({
      userId: result.donation.donorId,
      title: 'NGO Confirmed Receipt',
      message: `${result.organizationName} confirmed receiving donation ${result.donation.donationCode}.`,
      type: 'NGO_RECEIPT_CONFIRMED',
      referenceId: result.donation.id,
    });

    return this.formatNgoDonation(result.donation);
  }

  private async decideDonation(
    userId: string,
    donationId: string,
    targetStatus: DonationStatus,
    remarks: string,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const ngo = await tx.ngo.findUnique({
        where: { userId },
        select: {
          id: true,
          isActive: true,
          verificationStatus: true,
        },
      });

      if (!ngo) {
        throw new NotFoundException('NGO profile not found.');
      }

      if (!ngo.isActive || ngo.verificationStatus !== VerificationStatus.VERIFIED) {
        throw new ForbiddenException(
          'Only verified and active NGOs can accept or reject donations.',
        );
      }

      const result = await tx.donation.updateMany({
        where: {
          id: donationId,
          ngoId: ngo.id,
          status: DonationStatus.PENDING,
        },
        data: { status: targetStatus },
      });

      if (result.count === 0) {
        const existing = await tx.donation.findUnique({
          where: { id: donationId },
          select: { id: true, ngoId: true, status: true },
        });
        if (!existing) {
          throw new NotFoundException('Donation not found.');
        }
        if (existing.ngoId !== ngo.id) {
          throw new ForbiddenException(
            'You can only process donations assigned to your NGO.',
          );
        }
        throw new BadRequestException(
          `Donation cannot transition from ${existing.status} to ${targetStatus}.`,
        );
      }

      await tx.donationStatusEvent.create({
        data: {
          donationId,
          status: targetStatus,
          updatedBy: userId,
          remarks,
        },
      });

      return tx.donation.findUniqueOrThrow({
        where: { id: donationId },
        include: ngoDonationInclude,
      });
    });

    return this.formatNgoDonation(updated);
  }

  private formatNgoDonation(d: any) {
    const activeAssignment =
      (d.assignments ?? []).find(
        (a: any) => a.status !== AssignmentStatus.CANCELLED,
      ) ?? null;

    return {
      ...d,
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
            assignedAt: activeAssignment.assignedAt,
          }
        : null,
      evidenceFiles: (d.evidenceFiles ?? []).map((ev: any) => ({
        ...ev,
        url: `/api/v1/uploads/${ev.id}`,
      })),
    };
  }

  private toNgoResponse(ngo: any, includePrivate = false) {
    const flattenedRequirements = (ngo.requirements ?? []).flatMap((req: any) =>
      (req.items ?? []).map((item: any) => ({
        id: item.id,
        requirementId: req.id,
        title: item.itemName,
        category: item.category?.categoryName ?? 'Essentials',
        requiredQuantity: item.requiredQuantity,
        receivedQuantity: item.receivedQuantity,
        unit: item.unit,
      })),
    );

    return {
      id: ngo.id,
      organizationName: ngo.organizationName,
      registrationNumber: includePrivate ? ngo.registrationNumber : undefined,
      organizationType: ngo.organizationType,
      establishedDate: ngo.establishedDate,
      description: ngo.description,
      location: ngo.location,
      address: ngo.addressText,
      city: ngo.city,
      state: ngo.state,
      pincode: ngo.pincode,
      contactPerson: ngo.contactPerson,
      contactEmail: ngo.contactEmail,
      contactPhone: ngo.contactPhone,
      website: ngo.website,
      imageUrl: ngo.imageUrl,
      upiId: ngo.upiId ?? null,
      upiMerchantName: ngo.upiMerchantName ?? null,
      acceptedCategories: ngo.acceptedCategories ?? [],
      verificationStatus: ngo.verificationStatus,
      rejectionReason: includePrivate ? ngo.rejectionReason : undefined,
      isVerified: ngo.verificationStatus === VerificationStatus.VERIFIED,
      isActive: ngo.isActive,
      requirements: flattenedRequirements,
      ...(includePrivate
        ? {
            documents: (ngo.documents ?? [])
              .filter((doc: any) => doc.documentType !== 'ORGANIZATION_LOGO')
              .map((doc: any) => ({
                id: doc.id,
                documentType: doc.documentType,
                originalFilename: doc.originalFilename,
                mimeType: doc.mimeType,
                fileSize: doc.fileSize,
                verificationStatus: doc.verificationStatus,
                uploadedAt: doc.uploadedAt,
                url: `/api/v1/ngos/me/documents/${doc.id}`,
              })),
          }
        : {}),
    };
  }
}
