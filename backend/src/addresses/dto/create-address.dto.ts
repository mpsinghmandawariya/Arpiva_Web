import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateAddressDto {
  @IsString()
  @MinLength(5, { message: 'Please enter a complete pickup address.' })
  @MaxLength(250)
  addressLine!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  landmark?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  state!: string;

  @IsString()
  @Matches(/^[0-9]{4,10}$/, {
    message: 'PIN code must contain 4 to 10 digits.',
  })
  pincode!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'Contact number must be 10 to 15 digits.',
  })
  contactNumber?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
