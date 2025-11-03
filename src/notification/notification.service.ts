import { Injectable } from '@nestjs/common';
import { ClickHouseService } from '../common/services/clickhouse.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class NotificationService {
  constructor(private clickhouse: ClickHouseService) {}

  async sendOTP(mobile: string): Promise<{ request_id: string; otp: string }> {
    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const request_id = uuidv4();

    // Store SMS record in ClickHouse
    await this.clickhouse.insert('sms', {
      request_id,
      recipient: mobile,
      message: otp,
      createdOn: new Date(),
    });

    // In production, you would integrate with an SMS provider here
    // For now, we just log it (in production, send via Twilio, AWS SNS, etc.)
    console.log(`[OTP] Sending OTP to ${mobile}: ${otp}`);

    return { request_id, otp };
  }

  async verifyOTP(mobile: string, otp: string): Promise<boolean> {
    const dbName = this.clickhouse.getDbName();
    const result = await this.clickhouse.query<{ createdOn: string }>(
      `SELECT createdOn 
       FROM ${dbName}.sms 
       WHERE recipient = {mobile:String} 
         AND message = {otp:String} 
       ORDER BY createdOn DESC 
       LIMIT 1`,
      { mobile, otp },
    );

    if (result.length === 0) {
      return false;
    }

    // Check if OTP is within 5 minutes
    const createdOn = new Date(result[0].createdOn);
    const now = new Date();
    const diffMinutes = (now.getTime() - createdOn.getTime()) / (1000 * 60);

    return diffMinutes <= 5;
  }
}

