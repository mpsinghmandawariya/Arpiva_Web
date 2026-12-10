import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module';
import { PickersController } from './pickers.controller';
import { PickersService } from './pickers.service';

@Module({
  imports: [UploadsModule],
  controllers: [PickersController],
  providers: [PickersService],
  exports: [PickersService],
})
export class PickersModule {}
