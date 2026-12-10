import { IsString, MinLength } from 'class-validator';

export class ForgotPasswordDto {
  @IsString()
  @MinLength(3, { message: 'Please enter your registered email or mobile number.' })
  identifier!: string;
}
