import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterPickerDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'Mobile number must be 10 to 15 digits.',
  })
  mobile!: string;

  @IsString()
  @MinLength(5)
  @MaxLength(250)
  addressLine!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city!: string;

  @IsString()
  @Matches(/^[0-9]{4,10}$/, {
    message: 'Pincode must be 4 to 10 digits.',
  })
  pincode!: string;
}

export class UpdatePickerDto {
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
  @MinLength(5)
  @MaxLength(250)
  addressLine?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{4,10}$/, {
    message: 'Pincode must be 4 to 10 digits.',
  })
  pincode?: string;
}

export class UpdateAvailabilityDto {
  @IsBoolean()
  isAvailable!: boolean;
}
