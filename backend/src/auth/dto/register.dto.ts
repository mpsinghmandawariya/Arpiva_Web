import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '@prisma/client';

export const PASSWORD_STRENGTH_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;
export const PASSWORD_STRENGTH_MESSAGE =
  'Password must be 8–72 characters and include uppercase, lowercase, and a number.';

export class RegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(160)
  email!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'Mobile number must be 10 to 15 digits.',
  })
  mobile?: string;

  @IsString()
  @Matches(PASSWORD_STRENGTH_REGEX, { message: PASSWORD_STRENGTH_MESSAGE })
  password!: string;

  @IsOptional()
  @IsEnum(UserRole, { message: 'Invalid role selected.' })
  role?: UserRole;
}
