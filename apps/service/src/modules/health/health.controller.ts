import { Controller, Get, Logger } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { ApiRoutePrefixesEnum } from '@profilehub/types';
import { Public } from '../auth/decorators';

export interface HealthCheckResponse {
  status: 'ok' | 'degraded';
  timestamp: string;
  database: 'up' | 'down';
}

@ApiTags('Health')
@Controller(ApiRoutePrefixesEnum.HEALTH)
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly dataSource: DataSource) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Service and database health check' })
  @ApiResponse({ status: 200, description: 'Health status payload' })
  async check(): Promise<HealthCheckResponse> {
    let database: 'up' | 'down' = 'up';

    try {
      await this.dataSource.query('SELECT 1');
    } catch (error) {
      database = 'down';
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Database health check failed: ${message}`);
    }

    return {
      status: database === 'up' ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      database,
    };
  }
}
