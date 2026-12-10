import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { ComplaintsService } from './complaints.service';
import { CreateComplaintDto } from './dto/complaint.dto';

@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly complaintsService: ComplaintsService) {}

  @Post()
  createComplaint(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateComplaintDto,
  ) {
    return this.complaintsService.createForUser(user.id, dto);
  }

  @Get('my')
  listMyComplaints(@CurrentUser() user: AuthenticatedUser) {
    return this.complaintsService.listForUser(user.id);
  }
}
