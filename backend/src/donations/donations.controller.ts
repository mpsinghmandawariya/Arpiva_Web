import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  AcceptDonationDto,
  RejectDonationDto,
} from '../ngos/dto/donation-decision.dto';
import { PickupNotesDto } from '../pickups/dto/pickup-action.dto';
import { NgosService } from '../ngos/ngos.service';
import { DonationsService } from './donations.service';
import { CreateDonationDto } from './dto/create-donation.dto';
import { CreateMoneyQrDto } from './dto/create-money-qr.dto';
import { UpdateDonationDto } from './dto/update-donation.dto';

@Controller('donations')
export class DonationsController {
  constructor(
    private readonly donationsService: DonationsService,
    private readonly ngosService: NgosService,
  ) {}

  @Post()
  createDonation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDonationDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.donationsService.create(user.id, dto, idempotencyKey);
  }

  @Get()
  listMyDonations(@CurrentUser() user: AuthenticatedUser) {
    return this.donationsService.findAllForDonor(user.id);
  }

  @Get('money-qr/my')
  listMyMoneyQrIntents(@CurrentUser() user: AuthenticatedUser) {
    return this.donationsService.listMoneyQrForDonor(user.id);
  }

  @Post('money-qr')
  createMoneyQrIntent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateMoneyQrDto,
  ) {
    return this.donationsService.createMoneyQrIntent(user.id, dto);
  }

  @Get(':id')
  getDonationDetails(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.donationsService.findOneForDonor(id, user.id);
  }

  @Patch(':id')
  updateDonation(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateDonationDto,
  ) {
    return this.donationsService.updatePendingForDonor(id, user.id, dto);
  }

  @Delete(':id')
  cancelDonation(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.donationsService.cancelPendingForDonor(id, user.id);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/verify-picker')
  verifyAssignedPicker(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PickupNotesDto,
  ) {
    return this.donationsService.verifyAssignedPicker(user.id, id, dto?.notes);
  }

  @Roles(UserRole.NGO)
  @HttpCode(HttpStatus.OK)
  @Post(':id/accept')
  acceptDonation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AcceptDonationDto,
  ) {
    return this.ngosService.acceptDonation(user.id, id, dto.remarks);
  }

  @Roles(UserRole.NGO)
  @HttpCode(HttpStatus.OK)
  @Post(':id/reject')
  rejectDonation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectDonationDto,
  ) {
    return this.ngosService.rejectDonation(user.id, id, dto.reason);
  }
}
