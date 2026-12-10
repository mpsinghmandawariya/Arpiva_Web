import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateNgoPickerDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @IsEmail({}, { message: 'Please provide a valid email address for the picker.' })
  @MaxLength(150)
  email!: string;

  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'Mobile number must be 10 to 15 digits.',
  })
  mobile!: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  @MaxLength(100)
  password!: string;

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

export class NgoAssignPickerDto {
  @IsUUID('4', { message: 'A valid pickerId is required.' })
  pickerId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
