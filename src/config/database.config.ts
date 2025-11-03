import { ConfigService } from '@nestjs/config';
import { createClient, ClickHouseClient } from '@clickhouse/client';

/**
 * Factory function to create ClickHouse client
 * @param configService - NestJS ConfigService instance
 * @returns Configured ClickHouseClient
 */
export const createClickHouseClient = (configService: ConfigService): ClickHouseClient => {
  const host = configService.get<string>('database.host') || 'localhost';
  const port = configService.get<number>('database.port') || 8123;
  const username = configService.get<string>('database.username') || 'default';
  const password = configService.get<string>('database.password') || '';
  const database = configService.get<string>('database.database') || 'trish_db';

  // Determine protocol based on port (8443 = HTTPS for ClickHouse Cloud, 8123 = HTTP for local)
  const protocol = port === 8443 || host.includes('.clickhouse.cloud') ? 'https' : 'http';
  const url = `${protocol}://${host}:${port}`;

  return createClient({
    url,
    username,
    password,
    database, // This sets the default database
  });
};

