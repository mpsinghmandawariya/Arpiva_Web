import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AddressesModule } from './addresses/addresses.module';
import { AdminModule } from './admin/admin.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { ComplaintsModule } from './complaints/complaints.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import appConfig from './config/app.config';
import { DatabaseModule } from './database/database.module';
import { DonationsModule } from './donations/donations.module';
import { HealthModule } from './health/health.module';
import { NgoRequirementsModule } from './ngo-requirements/ngo-requirements.module';
import { NgosModule } from './ngos/ngos.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PickersModule } from './pickers/pickers.module';
import { PickupsModule } from './pickups/pickups.module';
import { TrackingModule } from './tracking/tracking.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 60,
      },
    ]),
    DatabaseModule,
    HealthModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    CategoriesModule,
    NgosModule,
    NgoRequirementsModule,
    AddressesModule,
    UploadsModule,
    DonationsModule,
    PickersModule,
    PickupsModule,
    TrackingModule,
    ComplaintsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
