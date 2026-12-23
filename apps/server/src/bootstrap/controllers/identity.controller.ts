import { Controller, Get, Header, Inject, Post, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ModuleName } from '../../platform/config.js';
import type { Auth } from '../../modules/identity/session.js';
import { AUTH, STOCKTAKE_ENABLED, LOCAL_BOOKING_POS, ENABLED_MODULES, TRIAL_MODE } from '../tokens.js';

@Controller()
export class IdentityController {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(STOCKTAKE_ENABLED) private readonly stocktakeEnabled: boolean,
    @Inject(ENABLED_MODULES) private readonly modules: ModuleName[],
    @Inject(TRIAL_MODE) private readonly trialMode: boolean,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  @Get('auth/login') login(@Req() req: FastifyRequest, @Res() reply: FastifyReply) { return this.auth.start(req, reply); }

  @Get('auth/account') account(@Req() req:FastifyRequest,@Res() reply:FastifyReply) { return this.auth.account(req,reply); }

  @Get('auth/callback') callback(@Req() req: FastifyRequest, @Res() reply: FastifyReply) { return this.auth.callback(req, reply); }

  @Post('auth/logout') logout(@Req() req: FastifyRequest, @Res() reply: FastifyReply) { return this.auth.logout(req, reply); }

  @Get('api/v1/session') @Header('Cache-Control', 'no-store') async session(@Req() req: FastifyRequest) {
    return { ...await this.auth.require(req), enabledModules: this.modules, trialMode: this.trialMode, stocktakeWorkspace: this.stocktakeEnabled, cashbookWorkspace: this.localBookingPos };
  }
}
