import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Req,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RegisterDto } from './dtos/register.dto';
import { VerifyRegistrationOtpDto } from './dtos/verify-registration-otp.dto';
import { SetRegistrationPinDto } from './dtos/set-registration-pin.dto';
import { LoginDto } from './dtos/login.dto';
import { SavePinDto } from './dtos/save-pin.dto';
import { ResetPinDto } from './dtos/reset-pin.dto';
import { VerifyOtpDto } from './dtos/verify-otp.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.OK)
  async register(@Body() registerDto: RegisterDto) {
    return await this.authService.register(registerDto);
  }

  @Public()
  @Post('generate-registration-otp')
  @HttpCode(HttpStatus.OK)
  async generateRegistrationOTP(@Body() body: { mobile: string }) {
    return await this.authService.generateRegistrationOTP(body.mobile);
  }

  @Public()
  @Post('verify-registration-otp')
  @HttpCode(HttpStatus.OK)
  async verifyRegistrationOTP(@Body() verifyOtpDto: VerifyRegistrationOtpDto) {
    return await this.authService.verifyRegistrationOTP(verifyOtpDto);
  }

  @Public()
  @Post('set-registration-pin')
  @HttpCode(HttpStatus.OK)
  async setRegistrationPin(
    @Body() setPinDto: SetRegistrationPinDto,
    @Res() res: Response,
  ) {
    const result = await this.authService.setRegistrationPin(setPinDto);

    // Set cookies
    this.setTokenCookies(res, result.accessToken, result.refreshToken);

    return res.json({
      user: result.user,
      message: 'Registration completed successfully. You are now logged in.',
    });
  }

  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Req() req: Request, @Res() res: Response) {
    // User is already validated by LocalStrategy and attached to req.user
    if (!req.user || !('mobile' in req.user)) {
      return res.status(HttpStatus.UNAUTHORIZED).json({ message: 'User not authenticated' });
    }

    const user = req.user as any; // LocalStrategy returns full User
    const result = await this.authService.generateTokensForUser(user);

    // Set cookies
    this.setTokenCookies(res, result.accessToken, result.refreshToken);

    return res.json({
      user: this.authService.sanitizeUser(user),
    });
  }

  @Public()
  @Get('refresh')
  async refresh(@Req() req: Request, @Res() res: Response) {
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) {
      return res.status(HttpStatus.UNAUTHORIZED).json({ message: 'Refresh token not found' });
    }

    const tokens = await this.authService.refreshToken(refreshToken);
    this.setTokenCookies(res, tokens.accessToken, tokens.refreshToken);

    return res.json({ message: 'Tokens refreshed successfully' });
  }

  

  
  private setTokenCookies(res: Response, accessToken: string, refreshToken: string) {
    const isProduction = process.env.NODE_ENV === 'production';

    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'strict' : 'lax',
      maxAge: 15 * 60 * 1000, // 15 minutes
    });

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'strict' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  }
}

