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
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PickersService } from '../pickers/pickers.service';
import { UploadsService } from '../uploads/uploads.service';

@Injectable()
export class PickupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pickersService: PickersService,
    private readonly uploadsService: UploadsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listAvailableDonations(pickerUserId: string) {
    const picker = await this.pickersService.requirePickerByUser(pickerUserId);
    if (
      picker.verificationStatus !== VerificationStatus.VERIFIED ||
      !picker.isActive
    ) {
      throw new ForbiddenException(
        'Only verified and active pickers can browse open pickup jobs.',
      );
    }

    const activeStatuses: AssignmentStatus[] = [
      AssignmentStatus.ASSIGNED,
      AssignmentStatus.ACCEPTED,
      AssignmentStatus.ARRIVED_PICKUP,
      AssignmentStatus.PICKED_UP,
      AssignmentStatus.IN_TRANSIT,
      AssignmentStatus.ARRIVED_DELIVERY,
    ];

    const donations = await this.prisma.donation.findMany({
      where: {
        status: {
          in: [DonationStatus.ACCEPTED, DonationStatus.FAILED_PICKUP],
        },
        assignments: {
          none: {
            status: { in: activeStatuses },
          },
        },
      },
      orderBy: { pickupDate: 'asc' },
      include: {
        donor: {
          select: {
            id: true,
            fullName: true,
            mobile: true,
          },
        },
        ngo: {
          select: {
            id: true,
            organizationName: true,
            location: true,
            addressText: true,
            contactPhone: true,
          },
        },
        address: true,
        items: {
          include: {
            category: { select: { id: true, categoryName: true } },
          },
        },
        evidenceFiles: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            evidenceType: true,
            originalFilename: true,
            mimeType: true,
            createdAt: true,
          },
        },
      },
    });

    return donations.map((d) => ({
      ...d,
      evidenceFiles: (d.evidenceFiles ?? []).map((ev) => ({
        ...ev,
        url: `/api/v1/uploads/${ev.id}`,
      })),
    }));
  }

  async pickAvailableDonation(
    pickerUserId: string,
    donationId: string,
    notes?: string,
  ) {
    const picker = await this.pickersService.requirePickerByUser(pickerUserId);
    if (
      picker.verificationStatus !== VerificationStatus.VERIFIED ||
      !picker.isActive
    ) {
      throw new ForbiddenException(
        'Only verified and active pickers can pick open donations.',
      );
    }
    if (!picker.isAvailable) {
      throw new BadRequestException(
        'Turn on your availability toggle before picking a new job.',
      );
    }

    const activeStatuses: AssignmentStatus[] = [
      AssignmentStatus.ASSIGNED,
      AssignmentStatus.ACCEPTED,
      AssignmentStatus.ARRIVED_PICKUP,
      AssignmentStatus.PICKED_UP,
      AssignmentStatus.IN_TRANSIT,
      AssignmentStatus.ARRIVED_DELIVERY,
    ];

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const donation = await tx.donation.findUnique({
        where: { id: donationId },
        include: {
          ngo: { select: { id: true, userId: true, organizationName: true } },
        },
      });
      if (!donation) {
        throw new NotFoundException('Donation not found.');
      }

      if (
        donation.status !== DonationStatus.ACCEPTED &&
        donation.status !== DonationStatus.FAILED_PICKUP
      ) {
        throw new BadRequestException(
          `Donation in ${donation.status} state is not open for pickup.`,
        );
      }

      const existingActive = await tx.donationAssignment.findFirst({
        where: {
          donationId,
          status: { in: activeStatuses },
        },
        select: { id: true },
      });
      if (existingActive) {
        throw new ConflictException(
          'Another picker has already claimed this pickup job.',
        );
      }

      const assignment = await tx.donationAssignment.create({
        data: {
          donationId,
          pickerId: picker.id,
          assignedBy: pickerUserId,
          status: AssignmentStatus.ACCEPTED,
          notes: notes?.trim() || 'Self-picked by verified picker.',
          pickupJob: {
            create: {
              confirmedAt: now,
            },
          },
        },
        include: this.assignmentInclude(),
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
          actorRole: UserRole.PICKER,
          updatedBy: pickerUserId,
          remarks:
            notes?.trim() ||
            `Verified picker ${picker.fullName} picked up this donation assignment.`,
        },
      });

      return { assignment, donation };
    });

    await this.notificationsService.createMany([
      {
        userId: result.donation.donorId,
        title: 'Picker Claimed Your Pickup',
        message: `${picker.fullName} (Verified Picker) accepted pickup for donation ${result.donation.donationCode}.`,
        type: 'PICKER_ASSIGNED',
        referenceId: result.donation.id,
      },
      {
        userId: result.donation.ngo.userId,
        title: 'Picker Assigned to Donation',
        message: `${picker.fullName} picked up assignment for donation ${result.donation.donationCode}.`,
        type: 'PICKER_ASSIGNED',
        referenceId: result.donation.id,
      },
    ]);

    return this.formatAssignment(result.assignment);
  }

  async listMyAssignments(pickerUserId: string, statusFilter?: string) {
    const picker = await this.pickersService.requirePickerByUser(pickerUserId);

    let statusWhere: AssignmentStatus | undefined;
    if (statusFilter && statusFilter !== 'ALL') {
      const upper = statusFilter.toUpperCase();
      if (
        Object.values(AssignmentStatus).includes(upper as AssignmentStatus)
      ) {
        statusWhere = upper as AssignmentStatus;
      }
    }

    const assignments = await this.prisma.donationAssignment.findMany({
      where: {
        pickerId: picker.id,
        ...(statusWhere ? { status: statusWhere } : {}),
      },
      orderBy: { assignedAt: 'desc' },
      include: this.assignmentInclude(),
    });

    return assignments.map((a) => this.formatAssignment(a));
  }

  async getMyAssignmentDetails(pickerUserId: string, assignmentId: string) {
    const picker = await this.pickersService.requirePickerByUser(pickerUserId);
    const assignment = await this.prisma.donationAssignment.findUnique({
      where: { id: assignmentId },
      include: this.assignmentInclude(),
    });

    if (!assignment) {
      throw new NotFoundException('Pickup assignment not found.');
    }
    if (assignment.pickerId !== picker.id) {
      throw new ForbiddenException(
        'You do not have permission to view this assignment.',
      );
    }

    return this.formatAssignment(assignment);
  }

  async confirmAssignment(pickerUserId: string, assignmentId: string) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    if (assignment.status !== AssignmentStatus.ASSIGNED) {
      throw new BadRequestException(
        `Cannot confirm assignment in ${assignment.status} state.`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.pickupJob.upsert({
        where: { assignmentId },
        create: {
          assignmentId,
          confirmedAt: new Date(),
        },
        update: {
          confirmedAt: new Date(),
        },
      });
      return tx.donationAssignment.update({
        where: { id: assignmentId },
        data: { status: AssignmentStatus.ACCEPTED },
        include: this.assignmentInclude(),
      });
    });

    return this.formatAssignment(updated);
  }

  async arrivePickup(pickerUserId: string, assignmentId: string) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    const allowed: AssignmentStatus[] = [
      AssignmentStatus.ASSIGNED,
      AssignmentStatus.ACCEPTED,
    ];
    if (!allowed.includes(assignment.status)) {
      throw new BadRequestException(
        `Cannot record pickup arrival in ${assignment.status} state.`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.pickupJob.upsert({
        where: { assignmentId },
        create: {
          assignmentId,
          confirmedAt: now,
          arrivedPickupAt: now,
        },
        update: {
          arrivedPickupAt: now,
        },
      });
      return tx.donationAssignment.update({
        where: { id: assignmentId },
        data: { status: AssignmentStatus.ARRIVED_PICKUP },
        include: this.assignmentInclude(),
      });
    });

    return this.formatAssignment(updated);
  }

  async uploadPickupProof(
    pickerUserId: string,
    assignmentId: string,
    file: Express.Multer.File | undefined,
  ) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    const allowed: AssignmentStatus[] = [
      AssignmentStatus.ACCEPTED,
      AssignmentStatus.ARRIVED_PICKUP,
      AssignmentStatus.PICKED_UP,
    ];
    if (!allowed.includes(assignment.status)) {
      throw new BadRequestException(
        `Pickup proof cannot be uploaded when assignment is ${assignment.status}.`,
      );
    }

    return this.uploadsService.saveEvidencePhoto(
      file,
      pickerUserId,
      EvidenceType.PICKUP_PROOF,
      'pickup-proofs',
      assignment.donationId,
    );
  }

  async confirmPickup(
    pickerUserId: string,
    assignmentId: string,
    notes?: string,
  ) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    const allowed: AssignmentStatus[] = [
      AssignmentStatus.ACCEPTED,
      AssignmentStatus.ARRIVED_PICKUP,
    ];
    if (!allowed.includes(assignment.status)) {
      throw new BadRequestException(
        `Cannot confirm pickup in ${assignment.status} state.`,
      );
    }

    const pickupProofCount = await this.prisma.evidenceFile.count({
      where: {
        donationId: assignment.donationId,
        evidenceType: EvidenceType.PICKUP_PROOF,
      },
    });
    if (pickupProofCount === 0) {
      throw new BadRequestException(
        'Please upload at least one pickup proof photo before confirming collection.',
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.pickupJob.upsert({
        where: { assignmentId },
        create: {
          assignmentId,
          pickedUpAt: now,
          pickupNotes: notes?.trim() || null,
        },
        update: {
          pickedUpAt: now,
          pickupNotes: notes?.trim() || null,
        },
      });

      await tx.donation.update({
        where: { id: assignment.donationId },
        data: { status: DonationStatus.PICKED_UP },
      });

      const updatedAssignment = await tx.donationAssignment.update({
        where: { id: assignmentId },
        data: { status: AssignmentStatus.PICKED_UP },
        include: this.assignmentInclude(),
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId: assignment.donationId,
          previousStatus: assignment.donation.status,
          status: DonationStatus.PICKED_UP,
          actorRole: UserRole.PICKER,
          updatedBy: pickerUserId,
          remarks: notes?.trim() || 'Items collected from donor with photo proof.',
        },
      });

      return updatedAssignment;
    });

    await this.notificationsService.createMany([
      {
        userId: assignment.donation.donorId,
        title: 'Items Collected by Picker',
        message: `Donation ${assignment.donation.donationCode} has been picked up and is heading to ${assignment.donation.ngo.organizationName}.`,
        type: 'DONATION_PICKED_UP',
        referenceId: assignment.donationId,
      },
      {
        userId: assignment.donation.ngo.userId,
        title: 'Incoming Donation Picked Up',
        message: `Picker collected donation ${assignment.donation.donationCode} and will deliver it shortly.`,
        type: 'DONATION_PICKED_UP',
        referenceId: assignment.donationId,
      },
    ]);

    return this.formatAssignment(updated);
  }

  async startTransit(
    pickerUserId: string,
    assignmentId: string,
    notes?: string,
  ) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    if (assignment.status !== AssignmentStatus.PICKED_UP) {
      throw new BadRequestException(
        `Cannot start transit when assignment is ${assignment.status}.`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.pickupJob.upsert({
        where: { assignmentId },
        create: { assignmentId, inTransitAt: now },
        update: { inTransitAt: now },
      });
      await tx.donation.update({
        where: { id: assignment.donationId },
        data: { status: DonationStatus.IN_TRANSIT },
      });
      const updatedAssignment = await tx.donationAssignment.update({
        where: { id: assignmentId },
        data: { status: AssignmentStatus.IN_TRANSIT },
        include: this.assignmentInclude(),
      });
      await tx.donationStatusEvent.create({
        data: {
          donationId: assignment.donationId,
          previousStatus: assignment.donation.status,
          status: DonationStatus.IN_TRANSIT,
          actorRole: UserRole.PICKER,
          updatedBy: pickerUserId,
          remarks: notes?.trim() || 'Items are in transit to NGO.',
        },
      });
      return updatedAssignment;
    });

    return this.formatAssignment(updated);
  }

  async arriveDelivery(pickerUserId: string, assignmentId: string) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    const allowed: AssignmentStatus[] = [
      AssignmentStatus.PICKED_UP,
      AssignmentStatus.IN_TRANSIT,
    ];
    if (!allowed.includes(assignment.status)) {
      throw new BadRequestException(
        `Cannot record NGO arrival in ${assignment.status} state.`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.pickupJob.upsert({
        where: { assignmentId },
        create: {
          assignmentId,
          inTransitAt: now,
          arrivedDeliveryAt: now,
        },
        update: {
          inTransitAt: assignment.pickupJob?.inTransitAt ?? now,
          arrivedDeliveryAt: now,
        },
      });

      if (assignment.donation.status === DonationStatus.PICKED_UP) {
        await tx.donation.update({
          where: { id: assignment.donationId },
          data: { status: DonationStatus.IN_TRANSIT },
        });
        await tx.donationStatusEvent.create({
          data: {
            donationId: assignment.donationId,
            previousStatus: DonationStatus.PICKED_UP,
            status: DonationStatus.IN_TRANSIT,
            actorRole: UserRole.PICKER,
            updatedBy: pickerUserId,
            remarks: 'Picker in transit and arrived at NGO delivery location.',
          },
        });
      }

      return tx.donationAssignment.update({
        where: { id: assignmentId },
        data: { status: AssignmentStatus.ARRIVED_DELIVERY },
        include: this.assignmentInclude(),
      });
    });

    return this.formatAssignment(updated);
  }

  async uploadDeliveryProof(
    pickerUserId: string,
    assignmentId: string,
    file: Express.Multer.File | undefined,
  ) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    const allowed: AssignmentStatus[] = [
      AssignmentStatus.PICKED_UP,
      AssignmentStatus.IN_TRANSIT,
      AssignmentStatus.ARRIVED_DELIVERY,
      AssignmentStatus.DELIVERED,
    ];
    if (!allowed.includes(assignment.status)) {
      throw new BadRequestException(
        `Delivery proof cannot be uploaded when assignment is ${assignment.status}.`,
      );
    }

    return this.uploadsService.saveEvidencePhoto(
      file,
      pickerUserId,
      EvidenceType.DELIVERY_PROOF,
      'pickup-proofs',
      assignment.donationId,
    );
  }

  async confirmDelivery(
    pickerUserId: string,
    assignmentId: string,
    notes?: string,
  ) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    const allowed: AssignmentStatus[] = [
      AssignmentStatus.IN_TRANSIT,
      AssignmentStatus.ARRIVED_DELIVERY,
      AssignmentStatus.PICKED_UP,
    ];
    if (!allowed.includes(assignment.status)) {
      throw new BadRequestException(
        `Cannot confirm delivery in ${assignment.status} state.`,
      );
    }

    const deliveryProofCount = await this.prisma.evidenceFile.count({
      where: {
        donationId: assignment.donationId,
        evidenceType: EvidenceType.DELIVERY_PROOF,
      },
    });
    if (deliveryProofCount === 0) {
      throw new BadRequestException(
        'Please upload at least one delivery proof photo before confirming handover.',
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.pickupJob.upsert({
        where: { assignmentId },
        create: {
          assignmentId,
          deliveredAt: now,
          deliveryNotes: notes?.trim() || null,
        },
        update: {
          deliveredAt: now,
          deliveryNotes: notes?.trim() || null,
        },
      });

      await tx.donation.update({
        where: { id: assignment.donationId },
        data: { status: DonationStatus.DELIVERED },
      });

      const updatedAssignment = await tx.donationAssignment.update({
        where: { id: assignmentId },
        data: {
          status: AssignmentStatus.DELIVERED,
          completedAt: now,
        },
        include: this.assignmentInclude(),
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId: assignment.donationId,
          previousStatus: assignment.donation.status,
          status: DonationStatus.DELIVERED,
          actorRole: UserRole.PICKER,
          updatedBy: pickerUserId,
          remarks:
            notes?.trim() ||
            'Items handed over to NGO with delivery proof. Awaiting NGO receipt confirmation.',
        },
      });

      return updatedAssignment;
    });

    await this.notificationsService.createMany([
      {
        userId: assignment.donation.ngo.userId,
        title: 'Donation Delivered — Confirm Receipt',
        message: `Donation ${assignment.donation.donationCode} was handed over by the picker. Please confirm receipt in your NGO portal.`,
        type: 'DONATION_DELIVERED',
        referenceId: assignment.donationId,
      },
      {
        userId: assignment.donation.donorId,
        title: 'Donation Delivered to NGO',
        message: `Donation ${assignment.donation.donationCode} has been delivered to ${assignment.donation.ngo.organizationName} and awaits NGO receipt confirmation.`,
        type: 'DONATION_DELIVERED',
        referenceId: assignment.donationId,
      },
    ]);

    return this.formatAssignment(updated);
  }

  async failPickup(
    pickerUserId: string,
    assignmentId: string,
    reason: string,
  ) {
    const assignment = await this.requireOwnedVerifiedAssignment(
      pickerUserId,
      assignmentId,
    );
    const allowed: AssignmentStatus[] = [
      AssignmentStatus.ASSIGNED,
      AssignmentStatus.ACCEPTED,
      AssignmentStatus.ARRIVED_PICKUP,
    ];
    if (!allowed.includes(assignment.status)) {
      throw new BadRequestException(
        `Cannot mark pickup failed in ${assignment.status} state.`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.pickupJob.upsert({
        where: { assignmentId },
        create: {
          assignmentId,
          failureReason: reason.trim(),
        },
        update: {
          failureReason: reason.trim(),
        },
      });

      const updatedAssignment = await tx.donationAssignment.update({
        where: { id: assignmentId },
        data: {
          status: AssignmentStatus.FAILED,
          cancelReason: reason.trim(),
        },
        include: this.assignmentInclude(),
      });

      await tx.donation.update({
        where: { id: assignment.donationId },
        data: { status: DonationStatus.FAILED_PICKUP },
      });

      await tx.donationStatusEvent.create({
        data: {
          donationId: assignment.donationId,
          previousStatus: assignment.donation.status,
          status: DonationStatus.FAILED_PICKUP,
          actorRole: UserRole.PICKER,
          updatedBy: pickerUserId,
          remarks: `Pickup failed: ${reason.trim()}`,
        },
      });

      return updatedAssignment;
    });

    await this.notificationsService.createMany([
      {
        userId: assignment.donation.donorId,
        title: 'Pickup Failed',
        message: `Pickup for donation ${assignment.donation.donationCode} could not be completed: ${reason.trim()}`,
        type: 'PICKUP_FAILED',
        referenceId: assignment.donationId,
      },
      {
        userId: assignment.donation.ngo.userId,
        title: 'Pickup Failed',
        message: `Pickup for donation ${assignment.donation.donationCode} failed: ${reason.trim()}`,
        type: 'PICKUP_FAILED',
        referenceId: assignment.donationId,
      },
    ]);

    return this.formatAssignment(updated);
  }

  private async requireOwnedVerifiedAssignment(
    pickerUserId: string,
    assignmentId: string,
  ) {
    const picker = await this.pickersService.requirePickerByUser(pickerUserId);
    if (
      picker.verificationStatus !== VerificationStatus.VERIFIED ||
      !picker.isActive
    ) {
      throw new ForbiddenException(
        'Only verified and active pickers can update assignments.',
      );
    }

    const assignment = await this.prisma.donationAssignment.findUnique({
      where: { id: assignmentId },
      include: this.assignmentInclude(),
    });
    if (!assignment) {
      throw new NotFoundException('Pickup assignment not found.');
    }
    if (assignment.pickerId !== picker.id) {
      throw new ForbiddenException(
        'You do not have permission to update this assignment.',
      );
    }

    return assignment;
  }

  private assignmentInclude() {
    return {
      picker: {
        select: {
          id: true,
          fullName: true,
          mobile: true,
          city: true,
          verificationStatus: true,
        },
      },
      pickupJob: true,
      donation: {
        include: {
          donor: {
            select: {
              id: true,
              fullName: true,
              mobile: true,
            },
          },
          ngo: {
            select: {
              id: true,
              userId: true,
              organizationName: true,
              location: true,
              addressText: true,
              contactPerson: true,
              contactPhone: true,
            },
          },
          address: true,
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
            orderBy: { createdAt: 'asc' as const },
            select: {
              id: true,
              evidenceType: true,
              originalFilename: true,
              mimeType: true,
              createdAt: true,
            },
          },
        },
      },
    };
  }

  private formatAssignment(assignment: any) {
    const evidence = (assignment.donation?.evidenceFiles ?? []).map((f: any) => ({
      ...f,
      url: `/api/v1/uploads/${f.id}`,
    }));

    return {
      ...assignment,
      donation: assignment.donation
        ? {
            ...assignment.donation,
            evidenceFiles: evidence,
          }
        : null,
    };
  }
}
