import { VerificationStatus } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class VerifyPickerDto {
  @IsEnum(VerificationStatus)
  status!: VerificationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AssignPickerDto {
  @IsUUID()
  pickerId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class ReassignPickerDto {
  @IsUUID()
  pickerId!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class CancelAssignmentDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}
