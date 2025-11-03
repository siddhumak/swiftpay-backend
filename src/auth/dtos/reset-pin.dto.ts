import { IsString, Length, Matches } from 'class-validator';

export class ResetPinDto {
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'mobile must be a valid phone number with country code (e.g., +919137319804)',
  })
  mobile: string;

  @IsString()
  @Length(4, 6)
  pin: string;

  @IsString()
  otp: string;
}

