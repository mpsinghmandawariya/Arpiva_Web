import { VerificationStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class VerifyNgoDto {
  @IsEnum(VerificationStatus, {
    message: 'Verification status must be VERIFIED or REJECTED.',
  })
  status!: VerificationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
