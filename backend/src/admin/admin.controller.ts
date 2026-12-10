import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { UserRole, VerificationStatus } from '@prisma/client';
import { Response } from 'express';
import { ComplaintsService } from '../complaints/complaints.service';
import { UpdateComplaintDto } from '../complaints/dto/complaint.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AdminService } from './admin.service';
import {
  AdminCategoryDto,
  AdminDecisionReasonDto,
  AdminEntityStatusDto,
  CreateAssignmentBodyDto,
  NgoReasonDto,
  UpdateAdminCategoryDto,
  UpdateSystemSettingsDto,
  UpdateUserStatusDto,
} from './dto/phase9-admin.dto';
import {
  AssignPickerDto,
  CancelAssignmentDto,
  ReassignPickerDto,
  VerifyPickerDto,
} from './dto/picker-assignment.dto';
import { UpdateNgoUpiDto } from './dto/update-ngo-upi.dto';
import { VerifyNgoDto } from './dto/verify-ngo.dto';
import { ReportsService } from './reports.service';

@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly reportsService: ReportsService,
    private readonly complaintsService: ComplaintsService,
  ) {}

  @Get('dashboard')
  getDashboard() {
    return this.reportsService.getDashboardStats();
  }

  // User Management
  @Get('users')
  listUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.adminService.listUsers({ search, role, status, page, limit });
  }

  @Get('users/:id')
  getUserDetails(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.getUserDetails(id);
  }

  @Patch('users/:id/status')
  updateUserStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.adminService.updateUserStatus(admin.id, id, dto);
  }

  // NGO Verification & Lifecycle
  @Get('ngos')
  listNgos(@Query('status') status?: string) {
    return this.adminService.listNgos(status);
  }

  @Get('ngos/:id')
  getNgoDetails(@Param('id', ParseUUIDPipe) ngoId: string) {
    return this.adminService.getNgoDetails(ngoId);
  }

  @HttpCode(HttpStatus.OK)
  @Post('ngos/:id/verify')
  verifyNgo(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) ngoId: string,
    @Body() dto: VerifyNgoDto,
  ) {
    return this.adminService.verifyNgo(admin.id, ngoId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('ngos/:id/approve')
  approveNgo(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) ngoId: string,
    @Body() dto: AdminDecisionReasonDto,
  ) {
    return this.adminService.verifyNgo(admin.id, ngoId, {
      status: VerificationStatus.VERIFIED,
      reason: dto.reason,
    });
  }

  @HttpCode(HttpStatus.OK)
  @Post('ngos/:id/reject')
  rejectNgo(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) ngoId: string,
    @Body() dto: NgoReasonDto,
  ) {
    return this.adminService.verifyNgo(admin.id, ngoId, {
      status: VerificationStatus.REJECTED,
      reason: dto.reason,
    });
  }

  @HttpCode(HttpStatus.OK)
  @Post('ngos/:id/request-info')
  requestNgoInfo(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) ngoId: string,
    @Body() dto: NgoReasonDto,
  ) {
    return this.adminService.requestNgoInfo(admin.id, ngoId, dto.reason);
  }

  @Patch('ngos/:id/status')
  updateNgoStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) ngoId: string,
    @Body() dto: AdminEntityStatusDto,
  ) {
    return this.adminService.updateNgoStatus(admin.id, ngoId, dto);
  }

  @Patch('ngos/:id/upi')
  updateNgoUpi(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) ngoId: string,
    @Body() dto: UpdateNgoUpiDto,
  ) {
    return this.adminService.updateNgoUpi(admin.id, ngoId, dto);
  }

  // Picker Verification & Lifecycle
  @Get('pickers')
  listPickers(
    @Query('status') status?: string,
    @Query('available') available?: string,
  ) {
    return this.adminService.listPickers(status, available);
  }

  @Get('pickers/:id')
  getPickerDetails(@Param('id', ParseUUIDPipe) pickerId: string) {
    return this.adminService.getPickerDetails(pickerId);
  }

  @HttpCode(HttpStatus.OK)
  @Post('pickers/:id/verify')
  verifyPicker(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) pickerId: string,
    @Body() dto: VerifyPickerDto,
  ) {
    return this.adminService.verifyPicker(admin.id, pickerId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('pickers/:id/approve')
  approvePicker(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) pickerId: string,
    @Body() dto: AdminDecisionReasonDto,
  ) {
    return this.adminService.verifyPicker(admin.id, pickerId, {
      status: VerificationStatus.VERIFIED,
      reason: dto.reason,
    });
  }

  @HttpCode(HttpStatus.OK)
  @Post('pickers/:id/reject')
  rejectPicker(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) pickerId: string,
    @Body() dto: NgoReasonDto,
  ) {
    return this.adminService.verifyPicker(admin.id, pickerId, {
      status: VerificationStatus.REJECTED,
      reason: dto.reason,
    });
  }

  @Patch('pickers/:id/status')
  updatePickerStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) pickerId: string,
    @Body() dto: AdminEntityStatusDto,
  ) {
    return this.adminService.updatePickerStatus(admin.id, pickerId, dto);
  }

  // Physical Donations
  @Get('donations')
  listDonations(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('ngoId') ngoId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.adminService.listDonationsForAdmin({
      search,
      status,
      ngoId,
      categoryId,
      page,
      limit,
    });
  }

  @Get('donations/:id')
  getDonationDetails(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.getDonationDetailsForAdmin(id);
  }

  // Assignments
  @Get('assignments/unassigned')
  listUnassignedDonations() {
    return this.adminService.listUnassignedAcceptedDonations();
  }

  @Get('assignments')
  listAssignments(@Query('status') status?: string) {
    return this.adminService.listAssignments(status);
  }

  @Post('assignments')
  createAssignment(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: CreateAssignmentBodyDto,
  ) {
    return this.adminService.assignPicker(admin.id, dto.donationId, {
      pickerId: dto.pickerId,
      notes: dto.notes,
    });
  }

  @Post('donations/:id/assign-picker')
  assignPicker(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) donationId: string,
    @Body() dto: AssignPickerDto,
  ) {
    return this.adminService.assignPicker(admin.id, donationId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/reassign')
  reassignPicker(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) assignmentId: string,
    @Body() dto: ReassignPickerDto,
  ) {
    return this.adminService.reassignPicker(admin.id, assignmentId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/cancel')
  cancelAssignment(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) assignmentId: string,
    @Body() dto: CancelAssignmentDto,
  ) {
    return this.adminService.cancelAssignment(admin.id, assignmentId, dto);
  }

  // Phase 7 & 8 Monitoring Placeholders (Honest Empty States)
  @Get('distributions')
  listDistributions() {
    return this.adminService.getDistributionPlaceholder();
  }

  @Get('payments')
  listPayments() {
    return this.adminService.getPaymentsPlaceholder();
  }

  @Get('money-qr')
  listMoneyQrIntents() {
    return this.adminService.listMoneyQrIntents();
  }

  @Get('refunds')
  listRefunds() {
    return this.adminService.getRefundsPlaceholder();
  }

  // Complaints
  @Get('complaints')
  listComplaints(
    @Query('status') status?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.complaintsService.listForAdmin({
      status,
      category,
      search,
      page,
      limit,
    });
  }

  @Patch('complaints/:id')
  updateComplaint(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateComplaintDto,
  ) {
    return this.complaintsService.updateByAdmin(admin.id, id, dto);
  }

  // Category Management
  @Get('categories')
  listCategories() {
    return this.adminService.listAllCategories();
  }

  @Post('categories')
  createCategory(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminCategoryDto,
  ) {
    return this.adminService.createCategory(admin.id, dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminCategoryDto,
  ) {
    return this.adminService.updateCategory(admin.id, id, dto);
  }

  @Delete('categories/:id')
  deleteCategory(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.adminService.deleteCategory(admin.id, id);
  }

  // Reports & CSV Export
  @Get('reports')
  async getReport(
    @Query('type') type?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('search') search?: string,
    @Query('sortOrder') sortOrder?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('format') format?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const result = await this.reportsService.generateReport({
      type,
      from,
      to,
      search,
      sortOrder,
      page,
      limit,
    });

    if (format?.toLowerCase() === 'csv' && res) {
      const csv = this.reportsService.toCsv(result.rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="arpiva-${result.type}-report.csv"`,
      );
      return csv;
    }

    return result;
  }

  // Audit Logs
  @Get('audit-logs')
  listAuditLogs(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.adminService.listAuditLogs({ action, entityType, page, limit });
  }

  // System Settings
  @Get('settings')
  getSystemSettings() {
    return this.adminService.getSystemSettings();
  }

  @Patch('settings')
  updateSystemSettings(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateSystemSettingsDto,
  ) {
    return this.adminService.updateSystemSettings(admin.id, dto);
  }
}
