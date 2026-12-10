import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import {
  LocalPasswordResetDeliveryService,
  PasswordResetDeliveryPort,
} from './password-reset-delivery.service';

@Module({
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    {
      provide: PasswordResetDeliveryPort,
      useClass: LocalPasswordResetDeliveryService,
    },
  ],
  exports: [PasswordResetDeliveryPort, NotificationsService],
})
export class NotificationsModule {}
