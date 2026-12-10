import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { TrackingService } from './tracking.service';

@Controller('donations')
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  @Get(':id/tracking')
  getTracking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.trackingService.getDonationTracking(id, user.id, user.role);
  }
}
