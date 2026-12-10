import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo() {
    return {
      name: 'ARPIVA API',
      version: 'v1',
      status: 'running',
    };
  }
}
