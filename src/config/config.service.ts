import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class ConfigService {
  constructor(private configService: NestConfigService) {}

  // Generic getter for nested config values
  get<T = any>(path: string): T | undefined {
    return this.configService.get<T>(path);
  }

  // JWT Configuration
  get jwtSecret(): string {
    return this.get<string>('jwt.secret') || 'default-secret';
  }

  get jwtAccessTokenExpiration(): string {
    return this.get<string>('jwt.accessTokenExpiration') || '15m';
  }

  get jwtRefreshTokenExpiration(): string {
    return this.get<string>('jwt.refreshTokenExpiration') || '7d';
  }

  // Database Configuration
  get clickhouseHost(): string {
    return this.get<string>('database.host') || 'localhost';
  }

  get clickhousePort(): number {
    return this.get<number>('database.port') || 8123;
  }

  get clickhouseUser(): string {
    return this.get<string>('database.username') || 'default';
  }

  get clickhousePassword(): string {
    return this.get<string>('database.password') || '';
  }

  get clickhouseDatabase(): string {
    return this.get<string>('database.database') || 'trish_db';
  }

  get port(): number {
    return this.get<number>('server.port') || 3000;
  }
}

