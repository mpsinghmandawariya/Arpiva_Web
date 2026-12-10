import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { createReadStream } from 'node:fs';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { MAX_UPLOAD_SIZE_BYTES, UploadsService } from '../uploads/uploads.service';
import {
  RegisterPickerDto,
  UpdateAvailabilityDto,
  UpdatePickerDto,
} from './dto/picker.dto';
import { PickersService } from './pickers.service';

@Controller('pickers')
export class PickersController {
  constructor(
    private readonly pickersService: PickersService,
    private readonly uploadsService: UploadsService,
  ) {}

  @Roles(UserRole.PICKER)
  @Post('register')
  registerPicker(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterPickerDto,
  ) {
    return this.pickersService.registerForUser(user.id, dto);
  }

  @Roles(UserRole.PICKER)
  @Get('me')
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.pickersService.getMyPicker(user.id);
  }

  @Roles(UserRole.PICKER)
  @Patch('me')
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePickerDto,
  ) {
    return this.pickersService.updateMyPicker(user.id, dto);
  }

  @Roles(UserRole.PICKER)
  @Get('me/verification')
  getMyVerification(@CurrentUser() user: AuthenticatedUser) {
    return this.pickersService.getMyVerification(user.id);
  }

  @Roles(UserRole.PICKER)
  @Patch('me/availability')
  updateAvailability(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return this.pickersService.updateAvailability(user.id, dto.isAvailable);
  }

  @Roles(UserRole.PICKER)
  @Post('me/documents')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 },
    }),
  )
  uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('documentType') documentType: string,
  ) {
    return this.pickersService.uploadMyDocument(user.id, documentType, file);
  }

  @Roles(UserRole.PICKER)
  @Post('me/profile-image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 },
    }),
  )
  uploadProfileImage(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.pickersService.uploadProfilePhoto(user.id, file);
  }

  @Roles(UserRole.PICKER, UserRole.ADMIN)
  @Get('me/documents/:docId')
  async downloadDocument(
    @Param('docId', ParseUUIDPipe) docId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { record, absolutePath } =
      await this.uploadsService.getAuthorizedPickerDocument(
        docId,
        user.id,
        user.role,
      );

    res.set({
      'Content-Type': record.mimeType,
      'Content-Disposition': `inline; filename="${record.originalFilename}"`,
    });

    return new StreamableFile(createReadStream(absolutePath));
  }
}
