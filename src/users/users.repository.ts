import { Injectable } from '@nestjs/common';
import { ClickHouseService } from '../common/services/clickhouse.service';
import { User } from './models/user.model';

@Injectable()
export class UsersRepository {
  constructor(private clickhouse: ClickHouseService) {}

  async findByMobile(mobile: string): Promise<User | null> {
    const dbName = this.clickhouse.getDbName();
    const result = await this.clickhouse.query<User>(
      `SELECT userId, mobile, firstName, lastName, email, roles, pinHash, status, isPhoneVerified, createdOn 
       FROM ${dbName}.users 
       WHERE mobile = {mobile:String} 
       LIMIT 1`,
      { mobile },
    );

    if (result.length === 0) {
      return null;
    }

    const user = result[0];
    return {
      ...user,
      createdOn: new Date(user.createdOn),
      roles: Array.isArray(user.roles) ? user.roles : [],
      isPhoneVerified: !!user.isPhoneVerified,
    };
  }

  async create(user: Omit<User, 'createdOn'>): Promise<void> {
    await this.clickhouse.insert('users', {
      ...user,
      createdOn: new Date(),
    });
  }

  async updatePinHash(mobile: string, pinHash: string): Promise<void> {
    // ClickHouse requires mutations for updates on MergeTree
    // Using ALTER TABLE UPDATE which works with mutations enabled
    const dbName = this.clickhouse.getDbName();
    await this.clickhouse.update(
      `ALTER TABLE ${dbName}.users UPDATE pinHash = {pinHash:String} WHERE mobile = {mobile:String}`,
      { mobile, pinHash },
    );
  }

  async activateUser(mobile: string, pinHash: string): Promise<void> {
    const dbName = this.clickhouse.getDbName();
    await this.clickhouse.update(
      `ALTER TABLE ${dbName}.users 
       UPDATE status = 'active', isPhoneVerified = 1, pinHash = {pinHash:String} 
       WHERE mobile = {mobile:String}`,
      { mobile, pinHash },
    );
  }

  async updateUser(mobile: string, updates: Partial<User>): Promise<void> {
    const updateFields: string[] = [];
    const params: Record<string, unknown> = { mobile };

    if (updates.firstName !== undefined) {
      updateFields.push('firstName = {firstName:String}');
      params.firstName = updates.firstName;
    }
    if (updates.lastName !== undefined) {
      updateFields.push('lastName = {lastName:String}');
      params.lastName = updates.lastName;
    }
    if (updates.email !== undefined) {
      updateFields.push('email = {email:String}');
      params.email = updates.email;
    }
    if (updates.roles !== undefined) {
      updateFields.push('roles = {roles:Array(String)}');
      params.roles = updates.roles;
    }
    if (updates.status !== undefined) {
      updateFields.push('status = {status:String}');
      params.status = updates.status;
    }
    if (updates.isPhoneVerified !== undefined) {
      updateFields.push('isPhoneVerified = {isPhoneVerified:UInt8}');
      params.isPhoneVerified = updates.isPhoneVerified ? 1 : 0;
    }

    if (updateFields.length > 0) {
      // ClickHouse ALTER TABLE UPDATE with mutations
      const dbName = this.clickhouse.getDbName();
      const updateQuery = `ALTER TABLE ${dbName}.users UPDATE ${updateFields.join(', ')} WHERE mobile = {mobile:String}`;
      await this.clickhouse.update(updateQuery, params);
    }
  }
}

