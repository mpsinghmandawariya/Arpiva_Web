import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateDistributionDto {
  @IsUUID('4', { message: 'A valid donationItemId is required.' })
  donationItemId!: string;

  @IsInt()
  @Min(1, { message: 'Distributed quantity must be at least 1.' })
  @Max(100000)
  distributedQuantity!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  beneficiaryCount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  beneficiarySummary?: string;

  @IsDateString({}, { message: 'Provide a valid ISO distribution date.' })
  distributionDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  remarks?: string;

  @IsOptional()
  @IsBoolean()
  markComplete?: boolean;
}
