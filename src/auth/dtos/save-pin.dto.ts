import { IsString, Length } from 'class-validator';

export class SavePinDto {
  @IsString()
  @Length(4, 6)
  pin: string;
}

