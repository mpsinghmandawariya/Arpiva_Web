import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { MAX_UPLOAD_SIZE_BYTES } from '../uploads/uploads.service';
import { FailPickupDto, PickupNotesDto } from './dto/pickup-action.dto';
import { PickupsService } from './pickups.service';

@Roles(UserRole.PICKER)
@Controller('pickers')
export class PickupsController {
  constructor(private readonly pickupsService: PickupsService) {}

  @Get('available-donations')
  listAvailableDonations(@CurrentUser() user: AuthenticatedUser) {
    return this.pickupsService.listAvailableDonations(user.id);
  }

  @HttpCode(HttpStatus.OK)
  @Post('donations/:donationId/pick')
  pickAvailableDonation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('donationId', ParseUUIDPipe) donationId: string,
    @Body() dto: PickupNotesDto,
  ) {
    return this.pickupsService.pickAvailableDonation(
      user.id,
      donationId,
      dto?.notes,
    );
  }

  @Get('me/assignments')
  listMyAssignments(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
  ) {
    return this.pickupsService.listMyAssignments(user.id, status);
  }

  @Get('me/assignments/:id')
  getAssignmentDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pickupsService.getMyAssignmentDetails(user.id, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/confirm')
  confirmAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pickupsService.confirmAssignment(user.id, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/arrive-pickup')
  arrivePickup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pickupsService.arrivePickup(user.id, id);
  }

  @Post('assignments/:id/pickup-proof')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 },
    }),
  )
  uploadPickupProof(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.pickupsService.uploadPickupProof(user.id, id, file);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/confirm-pickup')
  confirmPickup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PickupNotesDto,
  ) {
    return this.pickupsService.confirmPickup(user.id, id, dto.notes);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/start-transit')
  startTransit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PickupNotesDto,
  ) {
    return this.pickupsService.startTransit(user.id, id, dto.notes);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/arrive-delivery')
  arriveDelivery(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pickupsService.arriveDelivery(user.id, id);
  }

  @Post('assignments/:id/delivery-proof')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 },
    }),
  )
  uploadDeliveryProof(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.pickupsService.uploadDeliveryProof(user.id, id, file);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/confirm-delivery')
  confirmDelivery(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PickupNotesDto,
  ) {
    return this.pickupsService.confirmDelivery(user.id, id, dto.notes);
  }

  @HttpCode(HttpStatus.OK)
  @Post('assignments/:id/fail')
  failPickup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FailPickupDto,
  ) {
    return this.pickupsService.failPickup(user.id, id, dto.reason);
  }
}
