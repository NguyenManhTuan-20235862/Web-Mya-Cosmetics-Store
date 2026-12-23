import { Body, Controller, Get, Inject, Patch, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { Kysely } from 'kysely';
import { requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { changeOriginAdminSettings, originSettingsPatch, readOriginAdminSettings } from '../../modules/origin-integration/admin-settings.js';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';
import { AUTH, DB } from '../tokens.js';

@Controller()
export class OriginAdminSettingsController {
  constructor(@Inject(DB) private readonly db: Kysely<Schema>, @Inject(AUTH) private readonly auth: Auth) {}

  @Get('api/v1/settings/origin')
  async read(@Req() req: FastifyRequest) {
    requireAdmin(await this.auth.require(req));
    return readOriginAdminSettings(this.db);
  }

  @Patch('api/v1/settings/origin')
  async update(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return changeOriginAdminSettings(this.db, actor.id, parse(originSettingsPatch, body));
  }
}
