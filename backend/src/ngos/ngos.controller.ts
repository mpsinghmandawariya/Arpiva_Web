import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { createReadStream } from 'node:fs';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { MAX_UPLOAD_SIZE_BYTES, UploadsService } from '../uploads/uploads.service';
import { AcceptDonationDto, RejectDonationDto } from './dto/donation-decision.dto';
import { CreateDistributionDto } from './dto/ngo-distribution.dto';
import { CreateNgoPickerDto, NgoAssignPickerDto } from './dto/ngo-picker.dto';
import { RegisterNgoDto } from './dto/register-ngo.dto';
import { UpdateNgoDto } from './dto/update-ngo.dto';
import { NgosService } from './ngos.service';

@Controller('ngos')
export class NgosController {
  constructor(
    private readonly ngosService: NgosService,
    private readonly uploadsService: UploadsService,
  ) {}

  @Public()
  @Get()
  listNgos(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('verified') verified?: string,
  ) {
    return this.ngosService.findAll({ search, category, verified });
  }

  @Roles(UserRole.NGO)
  @Post('register')
  registerNgo(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterNgoDto,
  ) {
    return this.ngosService.registerForUser(user.id, dto);
  }

  @Roles(UserRole.NGO)
  @Get('me')
  getMyNgo(@CurrentUser() user: AuthenticatedUser) {
    return this.ngosService.getMyNgo(user.id);
  }

  @Roles(UserRole.NGO)
  @Get('me/dashboard')
  getDashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.ngosService.getDashboardStats(user.id);
  }

  @Roles(UserRole.NGO)
  @Get('me/reports')
  getReports(@CurrentUser() user: AuthenticatedUser) {
    return this.ngosService.getReports(user.id);
  }

  @Roles(UserRole.NGO)
  @Get('me/money-donations')
  getMoneyDonations(@CurrentUser() user: AuthenticatedUser) {
    return this.ngosService.getMoneyDonations(user.id);
  }

  @Roles(UserRole.NGO)
  @Post('me/logo')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 },
    }),
  )
  uploadLogo(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.ngosService.uploadMyLogo(user.id, file);
  }

  @Roles(UserRole.NGO)
  @Patch('me')
  updateMyNgo(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNgoDto,
  ) {
    return this.ngosService.updateMyNgo(user.id, dto);
  }

  @Roles(UserRole.NGO)
  @Post('me/documents')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 },
    }),
  )
  uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('documentType') documentType: string,
  ) {
    return this.ngosService.uploadMyDocument(user.id, documentType, file);
  }

  @Roles(UserRole.NGO, UserRole.ADMIN)
  @Get('me/documents/:docId')
  async downloadDocument(
    @Param('docId', ParseUUIDPipe) docId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { record, absolutePath } =
      await this.uploadsService.getAuthorizedNgoDocument(
        docId,
        user.id,
        user.role,
      );

    res.set({
      'Content-Type': record.mimeType,
      'Content-Disposition': `inline; filename="${record.originalFilename}"`,
    });

    return new StreamableFile(createReadStream(absolutePath));
  }

  @Roles(UserRole.NGO)
  @Get('me/donations')
  getIncomingDonations(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
  ) {
    return this.ngosService.getIncomingDonations(user.id, status);
  }

  @Roles(UserRole.NGO)
  @Get('me/donations/:id')
  getIncomingDonationDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ngosService.getIncomingDonationDetails(user.id, id);
  }

  @Roles(UserRole.NGO)
  @HttpCode(HttpStatus.OK)
  @Post('me/donations/:id/accept')
  acceptDonation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AcceptDonationDto,
  ) {
    return this.ngosService.acceptDonation(user.id, id, dto.remarks);
  }

  @Roles(UserRole.NGO)
  @HttpCode(HttpStatus.OK)
  @Post('me/donations/:id/reject')
  rejectDonation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectDonationDto,
  ) {
    return this.ngosService.rejectDonation(user.id, id, dto.reason);
  }

  @Roles(UserRole.NGO)
  @Get('me/pickers')
  listPickers(@CurrentUser() user: AuthenticatedUser) {
    return this.ngosService.listPickersForNgo(user.id);
  }

  @Roles(UserRole.NGO)
  @Post('me/pickers')
  addPicker(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateNgoPickerDto,
  ) {
    return this.ngosService.createPickerForNgo(user.id, dto);
  }

  @Roles(UserRole.NGO)
  @HttpCode(HttpStatus.OK)
  @Post('me/donations/:id/assign-picker')
  assignPickerToDonation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: NgoAssignPickerDto,
  ) {
    return this.ngosService.assignPickerToDonation(user.id, id, dto);
  }

  @Roles(UserRole.NGO)
  @HttpCode(HttpStatus.OK)
  @Post('me/donations/:id/confirm-receipt')
  confirmReceipt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AcceptDonationDto,
  ) {
    return this.ngosService.confirmReceipt(user.id, id, dto.remarks);
  }

  @Roles(UserRole.NGO)
  @Get('me/distributions')
  listDistributions(@CurrentUser() user: AuthenticatedUser) {
    return this.ngosService.listDistributions(user.id);
  }

  @Roles(UserRole.NGO)
  @Post('me/donations/:id/distribution-proof')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 },
    }),
  )
  uploadDistributionProof(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.ngosService.uploadDistributionProof(user.id, id, file);
  }

  @Roles(UserRole.NGO)
  @Post('me/donations/:id/distributions')
  recordDistribution(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateDistributionDto,
  ) {
    return this.ngosService.recordDistribution(user.id, id, dto);
  }

  @Roles(UserRole.NGO)
  @HttpCode(HttpStatus.OK)
  @Post('me/donations/:id/complete')
  completeDonationDistribution(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AcceptDonationDto,
  ) {
    return this.ngosService.completeDonationDistribution(
      user.id,
      id,
      dto?.remarks,
    );
  }

  @Public()
  @Get(':id/logo')
  async getPublicLogo(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { record, absolutePath } =
      await this.uploadsService.getPublicNgoLogo(id);
    res.set({
      'Content-Type': record.mimeType,
      'Content-Disposition': `inline; filename="${record.originalFilename}"`,
    });
    return new StreamableFile(createReadStream(absolutePath));
  }

  @Public()
  @Get(':id')
  getNgoDetails(@Param('id', ParseUUIDPipe) id: string) {
    return this.ngosService.findOne(id);
  }

  @Public()
  @Get(':id/requirements')
  getNgoRequirements(@Param('id', ParseUUIDPipe) id: string) {
    return this.ngosService.findRequirements(id);
  }
}
