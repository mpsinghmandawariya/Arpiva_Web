import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AcceptDonationDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  remarks?: string;
}

export class RejectDonationDto {
  @IsString()
  @MinLength(3, { message: 'Please provide a reason for rejecting this donation.' })
  @MaxLength(300)
  reason!: string;
}
