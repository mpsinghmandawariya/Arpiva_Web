import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PickersModule } from '../pickers/pickers.module';
import { UploadsModule } from '../uploads/uploads.module';
import { PickupsController } from './pickups.controller';
import { PickupsService } from './pickups.service';

@Module({
  imports: [PickersModule, UploadsModule, NotificationsModule],
  controllers: [PickupsController],
  providers: [PickupsService],
  exports: [PickupsService],
})
export class PickupsModule {}
