import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository';
import { User } from './models/user.model';

@Injectable()
export class UsersService {
  constructor(private usersRepository: UsersRepository) {}

  async findByMobile(mobile: string): Promise<User | null> {
    return this.usersRepository.findByMobile(mobile);
  }

  async createUser(userData: Omit<User, 'createdOn' | 'roles'> & { roles?: string[] }): Promise<User> {
    const user: Omit<User, 'createdOn'> = {
      ...userData,
      roles: userData.roles || [],
    };

    await this.usersRepository.create(user);
    const created = await this.usersRepository.findByMobile(user.mobile);
    if (!created) {
      throw new Error('Failed to create user');
    }
    return created;
  }

  async updatePinHash(mobile: string, pinHash: string): Promise<void> {
    await this.usersRepository.updatePinHash(mobile, pinHash);
  }

  async activateUser(mobile: string, pinHash: string): Promise<void> {
    await this.usersRepository.activateUser(mobile, pinHash);
  }

  async updateUser(mobile: string, updates: Partial<User>): Promise<void> {
    await this.usersRepository.updateUser(mobile, updates);
  }

  async getUserProfile(mobile: string): Promise<User> {
    const user = await this.usersRepository.findByMobile(mobile);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }
}

