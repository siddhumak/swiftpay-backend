import { Injectable, UnauthorizedException, ConflictException, BadRequestException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { NotificationService } from '../notification/notification.service';
import { ConfigService } from '../config/config.service';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { RegisterDto } from './dtos/register.dto';
import { VerifyRegistrationOtpDto } from './dtos/verify-registration-otp.dto';
import { SetRegistrationPinDto } from './dtos/set-registration-pin.dto';
import { LoginDto } from './dtos/login.dto';
import { SavePinDto } from './dtos/save-pin.dto';
import { ResetPinDto } from './dtos/reset-pin.dto';
import { VerifyOtpDto } from './dtos/verify-otp.dto';
import { User } from '../users/models/user.model';
import { UserStatus } from './dtos/roles.enum';
import { JwtPayload } from './strategies/jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private notificationService: NotificationService,
    private configService: ConfigService,
  ) {}

  /**
   * Step 1: Register - Create pending user (NO OTP sent)
   */
  async register(registerDto: RegisterDto) {
    // Check if user already exists
    const existingUser = await this.usersService.findByMobile(registerDto.mobile);
    
    if (existingUser) {
      // Handle different user statuses
      switch (existingUser.status) {
        case UserStatus.ACTIVE:
          // User is fully registered and active
          throw new ConflictException(
            'This mobile number is already registered. Please login instead.'
          );
        
        case UserStatus.OTP_VERIFIED:
          // User verified OTP but didn't set PIN
          throw new ConflictException(
            'Registration incomplete. Please set your PIN to complete registration.'
          );
        
        case UserStatus.PENDING:
          // User started registration but didn't verify OTP
          // Allow re-registration: Update user data
          return await this.handlePendingRegistration(existingUser, registerDto);
        
        case UserStatus.BLOCKED:
        case UserStatus.INACTIVE:
          throw new ConflictException(
            'This account has been disabled. Please contact support.'
          );
        
        default:
          throw new ConflictException('User with this mobile already exists');
      }
    }

    // New user - proceed with normal registration
    const userId = uuidv4();

    const user = await this.usersService.createUser({
      userId,
      mobile: registerDto.mobile,
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
      email: registerDto.email,
      roles: [registerDto.role],
      status: UserStatus.PENDING,
      isPhoneVerified: false,
    });

    return {
      message: 'Registration successful. Please generate OTP to verify your mobile number.',
      userId: user.userId,
      mobile: user.mobile,
    };
  }

  /**
   * Handle re-registration for pending users
   * Allows users to retry if they didn't complete registration
   */
  private async handlePendingRegistration(
    existingUser: User,
    registerDto: RegisterDto,
  ) {
    // Update user data (in case they want to correct information)
    await this.usersService.updateUser(registerDto.mobile, {
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
      email: registerDto.email,
      roles: [registerDto.role],
    });

    return {
      message: 'Registration was incomplete. User data updated. Please generate OTP to continue.',
      userId: existingUser.userId,
      mobile: existingUser.mobile,
      isRetry: true,
    };
  }

  /**
   * Step 2: Generate OTP for registration
   * Separate endpoint to send OTP - gives more control
   */
  async generateRegistrationOTP(mobile: string) {
    // Check if user exists
    const user = await this.usersService.findByMobile(mobile);
    
    if (!user) {
      throw new NotFoundException(
        'User not found. Please register first.'
      );
    }

    // Check user status
    if (user.status === UserStatus.ACTIVE) {
      throw new ConflictException(
        'User already active. Please login instead.'
      );
    }

    if (user.status === UserStatus.OTP_VERIFIED) {
      throw new ConflictException(
        'OTP already verified. Please set your PIN to complete registration.'
      );
    }

    if (user.status === UserStatus.BLOCKED || user.status === UserStatus.INACTIVE) {
      throw new ConflictException(
        'Account disabled. Please contact support.'
      );
    }

    // Only PENDING users can generate OTP
    if (user.status !== UserStatus.PENDING) {
      throw new BadRequestException('Invalid user status for OTP generation.');
    }

    // Send OTP
    const otpResult = await this.notificationService.sendOTP(mobile);

    return {
      message: 'OTP sent successfully to your mobile number.',
      request_id: otpResult.request_id,
      userId: user.userId,
      // In development, return OTP for testing. Remove in production!
      otp: otpResult.otp,
    };
  }

  /**
   * Step 3: Verify Registration OTP
   */
  async verifyRegistrationOTP(verifyOtpDto: VerifyRegistrationOtpDto) {
    // Verify OTP
    const isOtpValid = await this.notificationService.verifyOTP(verifyOtpDto.mobile, verifyOtpDto.otp);
    if (!isOtpValid) {
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    // Get user (must be in pending status)
    const user = await this.usersService.findByMobile(verifyOtpDto.mobile);
    if (!user) {
      throw new UnauthorizedException('User not found. Please register first.');
    }

    // Check if user is already active
    if (user.status === UserStatus.ACTIVE) {
      throw new ConflictException('User already activated. Please login instead.');
    }

    // Update user: set status=otp_verified, isPhoneVerified=true
    await this.usersService.updateUser(verifyOtpDto.mobile, {
      status: UserStatus.OTP_VERIFIED,
      isPhoneVerified: true,
    });

    return {
      message: 'OTP verified successfully. Please set your PIN to complete registration.',
      userId: user.userId,
    };
  }

  /**
   * Step 4: Set Registration PIN - Activate user account
   */
  async setRegistrationPin(setPinDto: SetRegistrationPinDto) {
    // Get user (must be in otp_verified status)
    const user = await this.usersService.findByMobile(setPinDto.mobile);
    if (!user) {
      throw new UnauthorizedException('User not found. Please register first.');
    }

    // Check if user has verified OTP
    if (user.status === UserStatus.PENDING) {
      throw new BadRequestException('Please verify OTP first before setting PIN.');
    }

    // Check if user is already active
    if (user.status === UserStatus.ACTIVE) {
      throw new ConflictException('User already activated. Please login instead.');
    }

    // Hash PIN
    const pinHash = await bcrypt.hash(setPinDto.pin, 10);

    // Activate user: set status=active, pinHash
    await this.usersService.activateUser(setPinDto.mobile, pinHash);

    // Get updated user
    const activatedUser = await this.usersService.findByMobile(setPinDto.mobile);
    if (!activatedUser) {
      throw new Error('Failed to retrieve activated user');
    }

    // Generate tokens
    const tokens = await this.generateTokens(activatedUser);

    return {
      user: this.sanitizeUser(activatedUser),
      ...tokens,
    };
  }

  async validateUser(mobile: string, pin: string): Promise<User | null> {
    const user = await this.usersService.findByMobile(mobile);
    
    // Check if user exists
    if (!user || !user.pinHash) {
      return null;
    }

    // Check if user is active
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account not activated. Please complete registration first.');
    }

    // Validate PIN
    const isPinValid = await bcrypt.compare(pin, user.pinHash);
    if (!isPinValid) {
      return null;
    }

    return user;
  }

  async login(loginDto: LoginDto) {
    const user = await this.validateUser(loginDto.mobile, loginDto.pin);
    if (!user) {
      throw new UnauthorizedException('Invalid mobile or PIN');
    }

    // Generate tokens
    const tokens = await this.generateTokens(user);

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.configService.jwtSecret,
      });

      const user = await this.usersService.findByMobile(payload.sub);
      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      return await this.generateTokens(user);
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }


  
  async generateTokensForUser(user: User) {
    return await this.generateTokens(user);
  }

  private async generateTokens(user: User) {
    const payload: JwtPayload = {
      sub: user.mobile,
      email: user.email,
      roles: user.roles || [],
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.jwtSecret,
        expiresIn: this.configService.jwtAccessTokenExpiration as any,
      } as any),
      this.jwtService.signAsync(payload, {
        secret: this.configService.jwtSecret,
        expiresIn: this.configService.jwtRefreshTokenExpiration as any,
      } as any),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  sanitizeUser(user: User) {
    const { pinHash, ...sanitized } = user;
    return sanitized;
  }
}

