import { Module, Global } from '@nestjs/common';
import { ClickHouseService } from './services/clickhouse.service';
import { ConfigModule } from '../config/config.module';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [ClickHouseService],
  exports: [ClickHouseService],
})
export class DatabaseModule {}

