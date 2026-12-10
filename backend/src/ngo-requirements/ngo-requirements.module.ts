import { Module } from '@nestjs/common';
import { NgoRequirementsController } from './ngo-requirements.controller';
import { NgoRequirementsService } from './ngo-requirements.service';

@Module({
  controllers: [NgoRequirementsController],
  providers: [NgoRequirementsService],
  exports: [NgoRequirementsService],
})
export class NgoRequirementsModule {}
