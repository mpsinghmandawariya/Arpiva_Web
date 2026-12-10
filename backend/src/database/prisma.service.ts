import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private connected = false;

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.connected = true;
      this.logger.log('Connected to PostgreSQL via Prisma');
    } catch (error) {
      this.connected = false;
      this.logger.warn(
        `Initial PostgreSQL connection failed (server will still boot so /health can report DB status): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.$disconnect();
    }
  }

  async checkConnection(): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
    const start = Date.now();
    try {
      await this.$queryRaw`SELECT 1`;
      this.connected = true;
      return {
        connected: true,
        latencyMs: Date.now() - start,
      };
    } catch (error) {
      this.connected = false;
      return {
        connected: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
