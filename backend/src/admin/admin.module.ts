import { Module } from '@nestjs/common';
import { ComplaintsModule } from '../complaints/complaints.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { ReportsService } from './reports.service';

@Module({
  imports: [NotificationsModule, ComplaintsModule],
  controllers: [AdminController],
  providers: [AdminService, ReportsService],
  exports: [AdminService, ReportsService],
})
export class AdminModule {}
