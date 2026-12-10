import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async getHealth() {
    const db = await this.prisma.checkConnection();

    return {
      status: db.connected ? 'ok' : 'degraded',
      service: 'arpiva-backend',
      timestamp: new Date().toISOString(),
      database: {
        status: db.connected ? 'up' : 'down',
        ...(db.latencyMs !== undefined ? { latencyMs: db.latencyMs } : {}),
        ...(db.error ? { error: db.error } : {}),
      },
    };
  }
}
