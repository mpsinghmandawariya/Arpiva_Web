import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class UpdateNgoUpiDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/, {
    message: 'Enter a valid UPI ID (for example: trustname@okicici).',
  })
  upiId!: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  upiMerchantName?: string;
}
