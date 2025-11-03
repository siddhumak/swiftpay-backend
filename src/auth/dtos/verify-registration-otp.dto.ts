import { IsString, Matches } from 'class-validator';

export class VerifyRegistrationOtpDto {
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'mobile must be a valid phone number with country code (e.g., +919137319804)',
  })
  mobile: string;

  @IsString()
  otp: string;
}

