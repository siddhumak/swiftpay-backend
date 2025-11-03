import { IsString, IsEmail, IsEnum, Matches } from 'class-validator';
import { UserRole } from './roles.enum';

export class RegisterDto {
  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsEmail()
  email: string;

  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'mobile must be a valid phone number with country code (e.g., +919137319804)',
  })
  mobile: string;

  @IsEnum(UserRole)
  role: UserRole;
}

