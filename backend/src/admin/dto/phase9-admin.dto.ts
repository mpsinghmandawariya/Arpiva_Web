import { VerificationStatus } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateUserStatusDto {
  @IsBoolean()
  active!: boolean;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class NgoReasonDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class AdminEntityStatusDto {
  @IsBoolean()
  isActive!: boolean;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class AdminDecisionReasonDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class CreateAssignmentBodyDto {
  @IsUUID()
  donationId!: string;

  @IsUUID()
  pickerId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class AdminCategoryDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  categoryName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateAdminCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  categoryName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateSystemSettingsDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  allowedUploadTypes?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(25)
  maxUploadSizeMb?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  minMoneyDonationInr?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10000000)
  maxMoneyDonationInr?: number;

  @IsOptional()
  @IsBoolean()
  maintenanceMode?: boolean;
}

export { VerificationStatus };
