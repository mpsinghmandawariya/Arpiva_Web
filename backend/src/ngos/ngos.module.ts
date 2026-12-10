import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { UploadsModule } from '../uploads/uploads.module';
import { NgosController } from './ngos.controller';
import { NgosService } from './ngos.service';

@Module({
  imports: [UploadsModule, NotificationsModule],
  controllers: [NgosController],
  providers: [NgosService],
  exports: [NgosService],
})
export class NgosModule {}
