import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  CreateRequirementDto,
  UpdateRequirementDto,
} from './dto/requirement.dto';
import { NgoRequirementsService } from './ngo-requirements.service';

@Roles(UserRole.NGO)
@Controller('ngo-requirements')
export class NgoRequirementsController {
  constructor(private readonly requirementsService: NgoRequirementsService) {}

  @Get()
  listMyRequirements(@CurrentUser() user: AuthenticatedUser) {
    return this.requirementsService.listForMyNgo(user.id);
  }

  @Post()
  createRequirement(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRequirementDto,
  ) {
    return this.requirementsService.createForMyNgo(user.id, dto);
  }

  @Patch(':id')
  updateRequirement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRequirementDto,
  ) {
    return this.requirementsService.updateForMyNgo(user.id, id, dto);
  }
}
