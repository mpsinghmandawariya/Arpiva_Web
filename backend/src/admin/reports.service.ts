import { BadRequestException, Injectable } from '@nestjs/common';
import {
  AssignmentStatus,
  ComplaintStatus,
  DonationStatus,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export type ReportType =
  | 'donors'
  | 'ngos'
  | 'pickers'
  | 'donations'
  | 'categories'
  | 'distributions'
  | 'payments'
  | 'complaints';

export interface ReportQuery {
  type?: string;
  from?: string;
  to?: string;
  search?: string;
  sortOrder?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardStats() {
    const [
      users,
      ngos,
      pickers,
      donations,
      assignments,
      complaints,
      categories,
    ] = await Promise.all([
      this.prisma.user.findMany({
        select: { id: true, role: true, active: true, createdAt: true },
      }),
      this.prisma.ngo.findMany({
        select: {
          id: true,
          organizationName: true,
          verificationStatus: true,
          isActive: true,
          _count: { select: { donations: true } },
        },
      }),
      this.prisma.pickerProfile.findMany({
        select: {
          id: true,
          fullName: true,
          verificationStatus: true,
          isActive: true,
          isAvailable: true,
          _count: { select: { assignments: true } },
        },
      }),
      this.prisma.donation.findMany({
        select: {
          id: true,
          status: true,
          createdAt: true,
          ngoId: true,
          items: {
            select: {
              quantity: true,
              category: { select: { categoryName: true } },
            },
          },
        },
      }),
      this.prisma.donationAssignment.findMany({
        select: { id: true, status: true, pickerId: true },
      }),
      this.prisma.complaint.findMany({
        select: { id: true, status: true },
      }),
      this.prisma.category.findMany({
        select: { id: true, categoryName: true },
      }),
    ]);

    const statusCounts = new Map<string, number>();
    const monthCounts = new Map<string, number>();
    const categoryItemCounts = new Map<string, number>();
    for (const c of categories) {
      categoryItemCounts.set(c.categoryName, 0);
    }

    for (const d of donations) {
      statusCounts.set(d.status, (statusCounts.get(d.status) ?? 0) + 1);
      const dt = new Date(d.createdAt);
      const ym = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      monthCounts.set(ym, (monthCounts.get(ym) ?? 0) + 1);
      for (const item of d.items ?? []) {
        const name = item.category?.categoryName ?? 'Other';
        categoryItemCounts.set(name, (categoryItemCounts.get(name) ?? 0) + 1);
      }
    }

    const activePickupStatuses = new Set<AssignmentStatus>([
      AssignmentStatus.ASSIGNED,
      AssignmentStatus.ACCEPTED,
      AssignmentStatus.ARRIVED_PICKUP,
    ]);
    const activeDeliveryStatuses = new Set<AssignmentStatus>([
      AssignmentStatus.PICKED_UP,
      AssignmentStatus.IN_TRANSIT,
      AssignmentStatus.ARRIVED_DELIVERY,
    ]);

    const pendingComplaints = complaints.filter(
      (c) =>
        c.status === ComplaintStatus.OPEN ||
        c.status === ComplaintStatus.UNDER_REVIEW ||
        c.status === ComplaintStatus.IN_PROGRESS,
    ).length;

    return {
      metrics: {
        totalDonors: users.filter((u) => u.role === UserRole.DONOR).length,
        totalNgos: ngos.length,
        totalPickers: pickers.length,
        totalPhysicalDonations: donations.length,
        totalMoneyDonations: 0,
        pendingNgoVerifications: ngos.filter(
          (n) =>
            n.verificationStatus === VerificationStatus.PENDING ||
            n.verificationStatus === VerificationStatus.MORE_INFO_REQUIRED,
        ).length,
        pendingPickerVerifications: pickers.filter(
          (p) => p.verificationStatus === VerificationStatus.PENDING,
        ).length,
        pendingAssignments: donations.filter(
          (d) => d.status === DonationStatus.ACCEPTED,
        ).length,
        activePickups: assignments.filter((a) =>
          activePickupStatuses.has(a.status),
        ).length,
        activeDeliveries: assignments.filter((a) =>
          activeDeliveryStatuses.has(a.status),
        ).length,
        completedDonations: donations.filter(
          (d) => d.status === DonationStatus.COMPLETED,
        ).length,
        pendingComplaints,
        successfulPayments: 0,
        failedPayments: 0,
      },
      charts: {
        donationsByCategory: Array.from(categoryItemCounts.entries()).map(
          ([label, count]) => ({ label, count }),
        ),
        donationsByMonth: Array.from(monthCounts.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month, count]) => ({ month, count })),
        donationStatusDistribution: Array.from(statusCounts.entries()).map(
          ([status, count]) => ({ status, count }),
        ),
        ngoActivity: ngos.slice(0, 10).map((n) => ({
          name: n.organizationName,
          donations: n._count?.donations ?? 0,
          verificationStatus: n.verificationStatus,
        })),
        pickerActivity: pickers.slice(0, 10).map((p) => ({
          name: p.fullName,
          assignments: p._count?.assignments ?? 0,
          verificationStatus: p.verificationStatus,
        })),
        moneyDonationTrends: [],
        paymentStatusSummary: [],
      },
      availability: {
        distributionsSupported: false,
        paymentsSupported: false,
      },
    };
  }

  async generateReport(query: ReportQuery) {
    const type = (query.type ?? 'donations').toLowerCase() as ReportType;
    const validTypes: ReportType[] = [
      'donors',
      'ngos',
      'pickers',
      'donations',
      'categories',
      'distributions',
      'payments',
      'complaints',
    ];
    if (!validTypes.includes(type)) {
      throw new BadRequestException(`Unsupported report type: ${type}`);
    }

    const fromDate = query.from ? new Date(query.from) : null;
    const toDate = query.to ? new Date(query.to) : null;
    if (fromDate && Number.isNaN(fromDate.getTime())) {
      throw new BadRequestException('Invalid from date.');
    }
    if (toDate && Number.isNaN(toDate.getTime())) {
      throw new BadRequestException('Invalid to date.');
    }

    const search = query.search?.trim().toLowerCase() ?? '';
    const desc = query.sortOrder?.toLowerCase() !== 'asc';
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query.limit) || 50));

    let rows: Record<string, unknown>[] = [];
    let implemented = true;
    let message: string | undefined;

    if (type === 'distributions') {
      implemented = false;
      message = 'Distribution reporting awaits Phase 7.';
    } else if (type === 'payments') {
      implemented = false;
      message = 'Payment reporting awaits Phase 8.';
    } else if (type === 'donors') {
      const donors = await this.prisma.user.findMany({
        where: { role: UserRole.DONOR },
        orderBy: { createdAt: desc ? 'desc' : 'asc' },
        include: { _count: { select: { donations: true } } },
      });
      rows = donors.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        mobile: u.mobile ?? '',
        active: u.active,
        totalDonations: u._count?.donations ?? 0,
        createdAt: new Date(u.createdAt).toISOString(),
      }));
    } else if (type === 'ngos') {
      const ngos = await this.prisma.ngo.findMany({
        orderBy: { createdAt: desc ? 'desc' : 'asc' },
        include: { _count: { select: { donations: true } } },
      });
      rows = ngos.map((n) => ({
        id: n.id,
        organizationName: n.organizationName,
        location: n.location,
        verificationStatus: n.verificationStatus,
        isActive: n.isActive,
        totalDonations: n._count?.donations ?? 0,
        createdAt: new Date(n.createdAt).toISOString(),
      }));
    } else if (type === 'pickers') {
      const pickers = await this.prisma.pickerProfile.findMany({
        orderBy: { createdAt: desc ? 'desc' : 'asc' },
        include: { _count: { select: { assignments: true } } },
      });
      rows = pickers.map((p) => ({
        id: p.id,
        fullName: p.fullName,
        city: p.city,
        verificationStatus: p.verificationStatus,
        isAvailable: p.isAvailable,
        isActive: p.isActive,
        totalAssignments: p._count?.assignments ?? 0,
        createdAt: new Date(p.createdAt).toISOString(),
      }));
    } else if (type === 'donations') {
      const donations = await this.prisma.donation.findMany({
        orderBy: { createdAt: desc ? 'desc' : 'asc' },
        include: {
          donor: { select: { fullName: true } },
          ngo: { select: { organizationName: true } },
          items: { select: { quantity: true } },
        },
      });
      rows = donations.map((d) => ({
        id: d.id,
        donationCode: d.donationCode,
        donorName: d.donor?.fullName ?? '',
        ngoName: d.ngo?.organizationName ?? '',
        status: d.status,
        itemCount: d.items?.length ?? 0,
        createdAt: new Date(d.createdAt).toISOString(),
      }));
    } else if (type === 'categories') {
      const cats = await this.prisma.category.findMany({
        orderBy: { categoryName: desc ? 'desc' : 'asc' },
        include: { _count: { select: { donationItems: true } } },
      });
      rows = cats.map((c) => ({
        id: c.id,
        categoryName: c.categoryName,
        isActive: c.isActive,
        donationItemCount: c._count?.donationItems ?? 0,
        createdAt: new Date(c.createdAt).toISOString(),
      }));
    } else if (type === 'complaints') {
      const list = await this.prisma.complaint.findMany({
        orderBy: { createdAt: desc ? 'desc' : 'asc' },
        include: { user: { select: { fullName: true } } },
      });
      rows = list.map((c) => ({
        id: c.id,
        complaintCode: c.complaintCode,
        category: c.category,
        subject: c.subject,
        status: c.status,
        filedBy: c.user?.fullName ?? '',
        createdAt: new Date(c.createdAt).toISOString(),
      }));
    }

    const filtered = rows.filter((row) => {
      if (fromDate || toDate) {
        const createdStr = row.createdAt as string | undefined;
        if (createdStr) {
          const dt = new Date(createdStr);
          if (fromDate && dt < fromDate) return false;
          if (toDate && dt > toDate) return false;
        }
      }
      if (search) {
        const haystack = Object.values(row)
          .map((v) => String(v ?? '').toLowerCase())
          .join(' ');
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const paged = filtered.slice((page - 1) * limit, page * limit);
    return { type, implemented, message, total, page, limit, rows: paged };
  }

  toCsv(rows: Record<string, unknown>[]): string {
    if (rows.length === 0) return '';
    const headers = Object.keys(rows[0]);
    const escapeCell = (raw: unknown): string => {
      let text = String(raw ?? '');
      // Prevent CSV spreadsheet formula injection
      if (/^[=+\-@\t\r]/.test(text)) {
        text = `'${text}`;
      }
      if (/[",\n\r]/.test(text)) {
        text = `"${text.replace(/"/g, '""')}"`;
      }
      return text;
    };
    const lines = [
      headers.map(escapeCell).join(','),
      ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')),
    ];
    return lines.join('\r\n');
  }
}
