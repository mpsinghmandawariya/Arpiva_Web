import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'Mobile number must be 10 to 15 digits.',
  })
  mobile?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  profileImage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  village?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{4,10}$/, {
    message: 'PIN code must contain 4 to 10 digits.',
  })
  pincode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  bloodGroup?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  language?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  about?: string;
}
