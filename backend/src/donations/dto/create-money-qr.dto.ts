import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateMoneyQrDto {
  @IsUUID()
  ngoId!: string;

  @IsInt()
  @Min(1)
  @Max(1000000)
  amountInr!: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  donorNote?: string;
}
