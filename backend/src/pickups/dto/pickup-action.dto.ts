import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class PickupNotesDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class FailPickupDto {
  @IsString()
  @MinLength(5, {
    message: 'Please provide a clear failure reason (at least 5 characters).',
  })
  @MaxLength(500)
  reason!: string;
}
