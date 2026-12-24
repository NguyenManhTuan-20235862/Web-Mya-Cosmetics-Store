import { Body, Controller, Get, Header, Inject, Param, Put, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Auth } from '../../modules/identity/session.js';
import {
  columnPreferenceInput, readColumnPreference, readStarPreference, requireDirectoryAccess, salesDirectoryInput, starPreferenceInput,
  writeColumnPreference, writeStarPreference,
} from '../../modules/list-preferences/sales-list-preferences.js';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';
import { AUTH, DB } from '../tokens.js';

@Controller('api/v1/sales-list-preferences')
export class SalesListPreferencesController {
  constructor(@Inject(DB) private readonly db: Kysely<Schema>, @Inject(AUTH) private readonly auth: Auth) {}

  @Get(':directory') @Header('Cache-Control','no-store')
  async columns(@Req() req: FastifyRequest, @Param('directory') directory:string) {
    return readColumnPreference(this.db,await this.auth.require(req),parse(salesDirectoryInput,directory));
  }

  @Put(':directory') @Header('Cache-Control','no-store')
  async saveColumns(@Req() req: FastifyRequest, @Param('directory') directory:string,@Body() body:unknown) {
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req),target=parse(salesDirectoryInput,directory);
    requireDirectoryAccess(actor,target);
    return writeColumnPreference(this.db,actor,target,parse(columnPreferenceInput,body));
  }

  @Get(':directory/stars/:id') @Header('Cache-Control','no-store')
  async star(@Req() req:FastifyRequest,@Param('directory') directory:string,@Param('id') id:string) {
    return readStarPreference(this.db,await this.auth.require(req),parse(salesDirectoryInput,directory),parse(z.uuid(),id));
  }

  @Put(':directory/stars/:id') @Header('Cache-Control','no-store')
  async saveStar(@Req() req:FastifyRequest,@Param('directory') directory:string,@Param('id') id:string,@Body() body:unknown) {
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req),target=parse(salesDirectoryInput,directory);
    requireDirectoryAccess(actor,target);
    return writeStarPreference(this.db,actor,target,parse(z.uuid(),id),parse(starPreferenceInput,body).starred);
  }
}
