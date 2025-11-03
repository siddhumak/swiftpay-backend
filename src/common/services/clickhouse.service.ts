import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';
import { ClickHouseClient, createClient } from '@clickhouse/client';
import { createClickHouseClient } from '../../config/database.config';
import { formatDateTimeForDB, formatDateForDB } from '../utils/timezone.util';

@Injectable()
export class ClickHouseService implements OnModuleInit {
  private readonly logger = new Logger(ClickHouseService.name);
  private client: ClickHouseClient;
  private readonly dbName: string;

  constructor(private configService: NestConfigService) {
    this.dbName = this.configService.get<string>('database.database') || 'trish_db';
  }

  async onModuleInit() {
    try {
      // First, create client without database to create the database if needed
      const tempClient = this.createTempClient();
      
      // Initialize database and tables
      await this.initializeDatabase(tempClient);
      
      // Now create the main client with the database
      this.client = createClickHouseClient(this.configService);
      this.logger.log('ClickHouse client initialized');
      this.logger.log('Database initialization completed');
    } catch (error) {
      this.logger.error('Failed to initialize ClickHouse', error);
      throw error;
    }
  }

  /**
   * Create a temporary client without database specification for initial setup
   */
  private createTempClient(): ClickHouseClient {
    const host = this.configService.get<string>('database.host') || 'localhost';
    const port = this.configService.get<number>('database.port') || 8123;
    const username = this.configService.get<string>('database.username') || 'default';
    const password = this.configService.get<string>('database.password') || '';

    const protocol = port === 8443 || host.includes('.clickhouse.cloud') ? 'https' : 'http';
    const url = `${protocol}://${host}:${port}`;

    return createClient({
      url,
      username,
      password,
      // Don't specify database - connect to 'default' database which always exists
    });
  }

  /**
   * Initialize database and create required tables
   */
  private async initializeDatabase(tempClient: ClickHouseClient): Promise<void> {
    try {
      // Create database if not exists (using temp client connected to 'default' database)
      await tempClient.exec({
        query: `CREATE DATABASE IF NOT EXISTS ${this.dbName}`,
      });
      this.logger.log(`Database '${this.dbName}' is ready`);

      // Close temp client
      await tempClient.close();

      // Now use the main client (which is connected to the correct database)
      // Note: We'll create tables after the main client is initialized
      // Create a new client for table creation
      const tableClient = createClickHouseClient(this.configService);
      
      // Create users table with new schema
      await tableClient.exec({
        query: `
          CREATE TABLE IF NOT EXISTS ${this.dbName}.users
          (
              userId String,
              mobile String,
              firstName String,
              lastName String,
              email String,
              roles Array(String),
              pinHash Nullable(String),
              status String DEFAULT 'pending',
              isPhoneVerified UInt8 DEFAULT 0,
              createdOn DateTime DEFAULT now()
          )
          ENGINE = MergeTree()
          ORDER BY userId
          PRIMARY KEY userId
        `,
      });
      this.logger.log('Users table initialized');

      // Create sms table
      await tableClient.exec({
        query: `
          CREATE TABLE IF NOT EXISTS ${this.dbName}.sms
          (
              request_id String,
              recipient String,
              message String,
              createdOn DateTime DEFAULT now()
          )
          ENGINE = MergeTree()
          ORDER BY (recipient, createdOn)
          PRIMARY KEY (recipient, createdOn)
        `,
      });
      this.logger.log('SMS table initialized');

      
      // Close table client
      await tableClient.close();
    } catch (error) {
      this.logger.error('Database initialization error', error);
      throw error;
    }
  }

  /**
   * Execute a query and return results
   * @param query - SQL query with optional parameters
   * @param params - Query parameters
   * @returns Array of results
   */
  async query<T = unknown>(query: string, params?: Record<string, unknown>): Promise<T[]> {
    try {
      const result = await this.client.query({
        query,
        query_params: params || {},
      });

      const raw = await result.text();

      if (!raw || raw.trim() === '') {
        this.logger.warn('Empty ClickHouse response for query:', query.substring(0, 100));
        return [];
      }

      const jsonResult = JSON.parse(raw);
      const rows = jsonResult.data || [];

      // Convert boolean-like UInt8 values to actual booleans
      return rows.map((row: any) => {
        if ('isPhoneVerified' in row) {
          row.isPhoneVerified = !!row.isPhoneVerified;
        }
        if ('isEmailVerified' in row) {
          row.isEmailVerified = !!row.isEmailVerified;
        }
        if ('hasCompletedOnboarding' in row) {
          row.hasCompletedOnboarding = !!row.hasCompletedOnboarding;
        }
        return row;
      }) as T[];
    } catch (error) {
      this.logger.error('ClickHouse query error:', error);
      throw error;
    }
  }

  /**
   * Insert data into a table
   * Automatically formats dates to IST timezone
   * @param table - Table name (without database prefix)
   * @param values - Record with column values
   */
  async insert(table: string, values: Record<string, any>): Promise<void> {
    const fullTableName = `${this.dbName}.${table}`;

    try {
      // Transform dates into IST timezone format for ClickHouse
      // DateTime columns: 'YYYY-MM-DD HH:MM:SS' in IST
      // Date columns: 'YYYY-MM-DD' in IST
      const formattedValues = Object.fromEntries(
        Object.entries(values).map(([key, val]) => {
          if (val instanceof Date) {
            // Check if this is likely a Date column (common Date column names)
            if (
              key.toLowerCase().includes('date') &&
              !key.toLowerCase().includes('at') &&
              !key.toLowerCase().includes('time')
            ) {
              return [key, formatDateForDB(val)];
            }
            // Otherwise treat as DateTime
            return [key, formatDateTimeForDB(val)];
          }

          if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(val)) {
            // ISO date string - convert to IST
            if (
              key.toLowerCase().includes('date') &&
              !key.toLowerCase().includes('at') &&
              !key.toLowerCase().includes('time')
            ) {
              return [key, formatDateForDB(val)];
            }
            return [key, formatDateTimeForDB(val)];
          }

          if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
            // Already in Date format, keep as is
            return [key, val];
          }

          return [key, val];
        }),
      );

      await this.client.insert({
        table: fullTableName,
        values: [formattedValues],
        format: 'JSONEachRow',
      });
    } catch (error) {
      this.logger.error('ClickHouse insert error:', error);
      throw error;
    }
  }

  /**
   * Insert multiple records into a table
   * @param table - Table name (without database prefix)
   * @param data - Array of records
   */
  async insertMany<T = unknown>(table: string, data: T[]): Promise<void> {
    const fullTableName = `${this.dbName}.${table}`;

    try {
      // Format dates for each record
      const formattedData = data.map((record: any) => {
        return Object.fromEntries(
          Object.entries(record).map(([key, val]) => {
            if (val instanceof Date) {
              if (
                key.toLowerCase().includes('date') &&
                !key.toLowerCase().includes('at') &&
                !key.toLowerCase().includes('time')
              ) {
                return [key, formatDateForDB(val)];
              }
              return [key, formatDateTimeForDB(val)];
            }

            if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(val)) {
              if (
                key.toLowerCase().includes('date') &&
                !key.toLowerCase().includes('at') &&
                !key.toLowerCase().includes('time')
              ) {
                return [key, formatDateForDB(val)];
              }
              return [key, formatDateTimeForDB(val)];
            }

            return [key, val];
          }),
        );
      });

      await this.client.insert({
        table: fullTableName,
        values: formattedData,
        format: 'JSONEachRow',
      });
    } catch (error) {
      this.logger.error('ClickHouse insertMany error:', error);
      throw error;
    }
  }

  /**
   * Execute update query (ALTER TABLE UPDATE)
   * @param query - SQL query with optional parameters
   * @param params - Query parameters
   */
  async update(query: string, params?: Record<string, any>): Promise<void> {
    try {
      await this.client.exec({
        query,
        query_params: params || {},
      });
    } catch (error) {
      this.logger.error('ClickHouse update error:', error);
      throw error;
    }
  }

  /**
   * Execute delete query
   * @param query - SQL query with optional parameters
   * @param params - Query parameters
   */
  async delete(query: string, params?: Record<string, any>): Promise<void> {
    try {
      await this.client.exec({
        query,
        query_params: params || {},
      });
    } catch (error) {
      this.logger.error('ClickHouse delete error:', error);
      throw error;
    }
  }

  /**
   * Execute a command (CREATE, DROP, ALTER, etc.)
   * @param query - SQL command
   */
  async command(query: string): Promise<void> {
    try {
      await this.client.exec({ query });
    } catch (error) {
      this.logger.error('ClickHouse command error:', error);
      throw error;
    }
  }

  /**
   * Get the ClickHouse client instance (for advanced usage)
   */
  getClient(): ClickHouseClient {
    return this.client;
  }

  /**
   * Get the database name
   */
  getDbName(): string {
    return this.dbName;
  }
}

