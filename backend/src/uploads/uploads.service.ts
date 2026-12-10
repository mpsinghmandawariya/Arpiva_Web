import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AssignmentStatus, EvidenceType, UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { PrismaService } from '../database/prisma.service';

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const IMAGE_MIME_EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const DOCUMENT_MIME_EXTENSIONS: Record<string, string[]> = {
  ...IMAGE_MIME_EXTENSIONS,
  'application/pdf': ['.pdf'],
};

@Injectable()
export class UploadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async saveItemPhoto(file: Express.Multer.File | undefined, userId: string) {
    return this.saveEvidencePhoto(
      file,
      userId,
      EvidenceType.ITEM_PHOTO,
      'donations',
    );
  }

  async saveEvidencePhoto(
    file: Express.Multer.File | undefined,
    userId: string,
    evidenceType: EvidenceType,
    subFolder: string,
    donationId?: string,
  ) {
    const stored = await this.validateAndStoreFile(
      file,
      IMAGE_MIME_EXTENSIONS,
      subFolder,
    );

    const record = await this.prisma.evidenceFile.create({
      data: {
        donationId: donationId ?? null,
        uploadedBy: userId,
        evidenceType,
        filePath: stored.relativePath,
        originalFilename: stored.sanitizedOriginalName,
        mimeType: stored.mimeType,
        fileSize: stored.fileSize,
      },
      select: {
        id: true,
        donationId: true,
        evidenceType: true,
        originalFilename: true,
        mimeType: true,
        fileSize: true,
        createdAt: true,
      },
    });

    return {
      ...record,
      url: `/api/v1/uploads/${record.id}`,
    };
  }

  async savePickerDocument(
    file: Express.Multer.File | undefined,
    pickerId: string,
    documentType: string,
  ) {
    const stored = await this.validateAndStoreFile(
      file,
      DOCUMENT_MIME_EXTENSIONS,
      'picker-documents',
    );

    const record = await this.prisma.pickerDocument.create({
      data: {
        pickerId,
        documentType: documentType.trim(),
        filePath: stored.relativePath,
        originalFilename: stored.sanitizedOriginalName,
        mimeType: stored.mimeType,
        fileSize: stored.fileSize,
      },
      select: {
        id: true,
        pickerId: true,
        documentType: true,
        originalFilename: true,
        mimeType: true,
        fileSize: true,
        verificationStatus: true,
        uploadedAt: true,
      },
    });

    return {
      ...record,
      url: `/api/v1/pickers/me/documents/${record.id}`,
    };
  }

  async getAuthorizedPickerDocument(
    docId: string,
    requesterId: string,
    requesterRole: UserRole,
  ) {
    const record = await this.prisma.pickerDocument.findUnique({
      where: { id: docId },
      include: {
        picker: {
          select: { userId: true },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Picker verification document not found.');
    }

    if (
      record.picker.userId !== requesterId &&
      requesterRole !== UserRole.ADMIN
    ) {
      throw new ForbiddenException(
        'You do not have permission to access this picker document.',
      );
    }

    const storageRoot = path.resolve(
      this.configService.get<string>('storageRoot', './storage'),
    );
    const absolutePath = path.resolve(storageRoot, record.filePath);
    this.assertPathInside(storageRoot, absolutePath);

    try {
      await fs.access(absolutePath);
    } catch {
      throw new NotFoundException('Document binary no longer exists on storage.');
    }

    return { record, absolutePath };
  }

  async saveNgoDocument(
    file: Express.Multer.File | undefined,
    ngoId: string,
    documentType: string,
  ) {
    const stored = await this.validateAndStoreFile(
      file,
      DOCUMENT_MIME_EXTENSIONS,
      'ngo-documents',
    );

    const record = await this.prisma.ngoDocument.create({
      data: {
        ngoId,
        documentType: documentType.trim(),
        filePath: stored.relativePath,
        originalFilename: stored.sanitizedOriginalName,
        mimeType: stored.mimeType,
        fileSize: stored.fileSize,
      },
      select: {
        id: true,
        ngoId: true,
        documentType: true,
        originalFilename: true,
        mimeType: true,
        fileSize: true,
        verificationStatus: true,
        uploadedAt: true,
      },
    });

    return {
      ...record,
      url: `/api/v1/ngos/me/documents/${record.id}`,
    };
  }

  async saveNgoLogo(file: Express.Multer.File | undefined, ngoId: string) {
    const stored = await this.validateAndStoreFile(
      file,
      IMAGE_MIME_EXTENSIONS,
      'ngo-logos',
    );

    const record = await this.prisma.ngoDocument.create({
      data: {
        ngoId,
        documentType: 'ORGANIZATION_LOGO',
        filePath: stored.relativePath,
        originalFilename: stored.sanitizedOriginalName,
        mimeType: stored.mimeType,
        fileSize: stored.fileSize,
      },
      select: {
        id: true,
        ngoId: true,
        documentType: true,
        originalFilename: true,
        mimeType: true,
        fileSize: true,
        uploadedAt: true,
      },
    });

    return {
      ...record,
      url: `/api/v1/ngos/${ngoId}/logo`,
    };
  }

  async getPublicNgoLogo(ngoId: string) {
    const record = await this.prisma.ngoDocument.findFirst({
      where: {
        ngoId,
        documentType: 'ORGANIZATION_LOGO',
      },
      orderBy: { uploadedAt: 'desc' },
    });

    if (!record) {
      throw new NotFoundException('NGO logo not found.');
    }

    const storageRoot = path.resolve(
      this.configService.get<string>('storageRoot', './storage'),
    );
    const absolutePath = path.resolve(storageRoot, record.filePath);
    this.assertPathInside(storageRoot, absolutePath);

    try {
      await fs.access(absolutePath);
    } catch {
      throw new NotFoundException('Logo binary no longer exists on storage.');
    }

    return { record, absolutePath };
  }

  async getAuthorizedNgoDocument(
    docId: string,
    requesterId: string,
    requesterRole: UserRole,
  ) {
    const record = await this.prisma.ngoDocument.findUnique({
      where: { id: docId },
      include: {
        ngo: {
          select: { userId: true },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('NGO verification document not found.');
    }

    if (
      record.ngo.userId !== requesterId &&
      requesterRole !== UserRole.ADMIN
    ) {
      throw new ForbiddenException(
        'You do not have permission to access this NGO document.',
      );
    }

    const storageRoot = path.resolve(
      this.configService.get<string>('storageRoot', './storage'),
    );
    const absolutePath = path.resolve(storageRoot, record.filePath);
    this.assertPathInside(storageRoot, absolutePath);

    try {
      await fs.access(absolutePath);
    } catch {
      throw new NotFoundException('Document binary no longer exists on storage.');
    }

    return { record, absolutePath };
  }

  async getAuthorizedFile(
    fileId: string,
    requesterId: string,
    requesterRole: UserRole,
  ) {
    const record = await this.prisma.evidenceFile.findUnique({
      where: { id: fileId },
      include: {
        donation: {
          select: {
            donorId: true,
            ngo: {
              select: { userId: true },
            },
            assignments: {
              select: {
                status: true,
                picker: {
                  select: { userId: true },
                },
              },
            },
          },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Uploaded file not found.');
    }

    const donorId = record.donation?.donorId;
    const assignedNgoUserId = record.donation?.ngo?.userId;
    const isAssignedPicker =
      record.donation?.assignments?.some(
        (assignment) =>
          assignment.picker?.userId === requesterId &&
          assignment.status !== AssignmentStatus.CANCELLED,
      ) ?? false;

    if (
      record.uploadedBy !== requesterId &&
      donorId !== requesterId &&
      assignedNgoUserId !== requesterId &&
      !isAssignedPicker &&
      requesterRole !== UserRole.ADMIN
    ) {
      throw new ForbiddenException(
        'You do not have permission to access this uploaded file.',
      );
    }

    const storageRoot = path.resolve(
      this.configService.get<string>('storageRoot', './storage'),
    );
    const absolutePath = path.resolve(storageRoot, record.filePath);
    this.assertPathInside(storageRoot, absolutePath);

    try {
      await fs.access(absolutePath);
    } catch {
      throw new NotFoundException('File binary no longer exists on storage.');
    }

    return {
      record,
      absolutePath,
    };
  }

  private async validateAndStoreFile(
    file: Express.Multer.File | undefined,
    allowedMap: Record<string, string[]>,
    subFolder: string,
  ) {
    if (!file) {
      throw new BadRequestException('Please select a file to upload.');
    }
    if (file.size <= 0) {
      throw new BadRequestException('Uploaded file is empty.');
    }
    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      throw new PayloadTooLargeException(
        'File exceeds the maximum allowed size of 5 MB.',
      );
    }

    const mimeType = file.mimetype.toLowerCase();
    const allowedExts = allowedMap[mimeType];
    if (!allowedExts) {
      throw new BadRequestException('Unsupported file content type.');
    }

    const originalExt = path.extname(file.originalname).toLowerCase();
    if (!allowedExts.includes(originalExt)) {
      throw new BadRequestException(
        'File extension does not match the file content type.',
      );
    }

    if (!this.matchesMagicBytes(file.buffer, mimeType)) {
      throw new BadRequestException(
        'Invalid or corrupted file content.',
      );
    }

    const storageRoot = path.resolve(
      this.configService.get<string>('storageRoot', './storage'),
    );
    const targetDir = path.resolve(storageRoot, subFolder);
    await fs.mkdir(targetDir, { recursive: true });

    const safeFilename = `${randomUUID()}${originalExt}`;
    const absoluteTarget = path.resolve(targetDir, safeFilename);
    this.assertPathInside(targetDir, absoluteTarget);

    await fs.writeFile(absoluteTarget, file.buffer);

    const relativePath = path.posix.join(subFolder, safeFilename);
    const sanitizedOriginalName =
      path
        .basename(file.originalname)
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 120) || safeFilename;

    return {
      relativePath,
      sanitizedOriginalName,
      mimeType,
      fileSize: file.size,
    };
  }

  private assertPathInside(parentDir: string, targetPath: string): void {
    const relative = path.relative(parentDir, targetPath);
    if (
      !relative ||
      relative.startsWith('..') ||
      path.isAbsolute(relative)
    ) {
      throw new BadRequestException('Invalid storage path.');
    }
  }

  private matchesMagicBytes(buffer: Buffer, mimeType: string): boolean {
    if (!buffer || buffer.length < 5) return false;

    if (mimeType === 'application/pdf') {
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    }
    if (buffer.length < 12) return false;

    if (mimeType === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimeType === 'image/png') {
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    }
    if (mimeType === 'image/webp') {
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  }
}
