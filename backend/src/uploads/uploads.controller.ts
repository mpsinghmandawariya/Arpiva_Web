import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { createReadStream } from 'node:fs';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { MAX_UPLOAD_SIZE_BYTES, UploadsService } from './uploads.service';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES + 1024 },
    }),
  )
  uploadItemImage(
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.uploadsService.saveItemPhoto(file, user.id);
  }

  @Get(':id')
  async getUploadedFile(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { record, absolutePath } = await this.uploadsService.getAuthorizedFile(
      id,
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
