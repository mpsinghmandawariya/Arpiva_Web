import { IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @MinLength(3, { message: 'Email or mobile number is required.' })
  identifier!: string;

  @IsString()
  @MinLength(1, { message: 'Password is required.' })
  password!: string;
}
