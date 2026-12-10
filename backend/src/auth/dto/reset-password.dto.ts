import { IsString, Matches, MinLength } from 'class-validator';
import {
  PASSWORD_STRENGTH_MESSAGE,
  PASSWORD_STRENGTH_REGEX,
} from './register.dto';

export class ResetPasswordDto {
  @IsString()
  @MinLength(6, { message: 'Reset verification code is required.' })
  token!: string;

  @IsString()
  @Matches(PASSWORD_STRENGTH_REGEX, { message: PASSWORD_STRENGTH_MESSAGE })
  newPassword!: string;
}
