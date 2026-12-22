import { Body, Controller, Delete, Get, Inject, Patch, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { customerPolicyInput, readCustomerPolicy, updateCustomerPolicy } from '../../modules/parties/customer-policy.js';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';
import { administrativeAreasQuery, listAdministrativeAreas } from '../../modules/administrative-areas/catalog.js';
import { putStoreLogo, readCurrentStoreLogo, removeStoreLogo, storeLogoVersion } from '../../modules/store-profile/store-logo.js';
import { readStoreProfile, storeProfilePatch, updateStoreProfile } from '../../modules/store-profile/store-profile.js';
import { DB, AUTH, STORAGE, APP_ORIGIN } from '../tokens.js';

@Controller()
export class SettingsController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(STORAGE) private readonly storage: Storage,
    @Inject(APP_ORIGIN) private readonly appOrigin: string,
  ) {}

  @Get('api/v1/settings/store-profile') async storeProfile(@Req() req: FastifyRequest) {
    requireAdmin(await this.auth.require(req));
    return readStoreProfile(this.db, this.appOrigin);
  }


  @Patch('api/v1/settings/store-profile') async patchStoreProfile(@Req() req: FastifyRequest, @Body() body: unknown) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    this.auth.checkOrigin(req);
    return updateStoreProfile(this.db, actor.id, this.appOrigin, parse(storeProfilePatch, body));
  }


  @Get('api/v1/settings/store-profile/logo')
  async storeLogo(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    requireAdmin(await this.auth.require(req));
    const file = await readCurrentStoreLogo(this.db, this.storage);
    return reply.type(file.type).send(file.bytes);
  }


  @Put('api/v1/settings/store-profile/logo')
  async uploadStoreLogo(@Req() req: FastifyRequest, @Query() query: unknown, @Body() body: unknown) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    this.auth.checkOrigin(req);
    return putStoreLogo(this.db, this.storage, actor.id, this.appOrigin, parse(storeLogoVersion, query).expectedVersion,
      body, req.headers['content-type']);
  }


  @Delete('api/v1/settings/store-profile/logo')
  async deleteStoreLogo(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    this.auth.checkOrigin(req);
    return removeStoreLogo(this.db, actor.id, this.appOrigin, parse(storeLogoVersion, query).expectedVersion);
  }


  @Get('api/v1/settings/store-profile/administrative-areas') async storeAdministrativeAreas(@Req() req: FastifyRequest, @Query() query: unknown) {
    requireAdmin(await this.auth.require(req));
    return listAdministrativeAreas(parse(administrativeAreasQuery, query).provinceCode);
  }


  @Get('api/v1/settings/customers')
  async customerSettings(@Req() req: FastifyRequest) {
    requireAdmin(await this.auth.require(req));
    return readCustomerPolicy(this.db);
  }


  @Patch('api/v1/settings/customers')
  async customerSettingsUpdate(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return updateCustomerPolicy(this.db, actor.id, parse(customerPolicyInput, body));
  }
}
