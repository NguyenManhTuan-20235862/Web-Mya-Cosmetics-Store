import { Controller, Get, Inject } from '@nestjs/common';
import { sql, type Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { DB } from '../tokens.js';

@Controller()
export class HealthController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
  ) {}

  @Get('health/live') live() { return { status: 'ok' }; }


  @Get('health/ready') async ready() {
    try { await sql`select 1`.execute(this.db); }
    catch { throw new Problem(503, 'DATABASE_UNAVAILABLE', 'Cơ sở dữ liệu chưa sẵn sàng'); }
    return { status: 'ok' };
  }
}
