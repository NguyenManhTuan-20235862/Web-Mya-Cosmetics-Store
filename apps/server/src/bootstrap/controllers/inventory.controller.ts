import {requireExportReauth} from '../../modules/identity/export-security.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Post, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import type { Auth } from '../../modules/identity/session.js';
import { exportStockLedger, readStockLedger, stockLedgerExportInput } from '../../modules/inventory/stock-ledger.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, BUSINESS_STATUS_WRITES, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class InventoryController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(BUSINESS_STATUS_WRITES) private readonly businessStatusWrites: boolean,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  @Get('api/v1/products/:id/stock-ledger') @Header('Cache-Control', 'no-store') async ledger(@Req() req: FastifyRequest, @Param('id') rawId: string) {
    const actor = await this.auth.require(req, 'product.view', 'product.ledger.view');
    const id = parse(z.uuid(), rawId);
    return readStockLedger(this.db, actor, id, this.businessStatusWrites, this.localBookingPos);
  }


  @Post('api/v1/products/:id/stock-ledger/export') @HttpCode(200)
  async exportLedger(@Req() req: FastifyRequest, @Param('id') rawId: string, @Body() body: unknown, @Res() reply: FastifyReply) {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật xuất Thẻ kho');
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.ledger.view');
    const { format } = parse(stockLedgerExportInput, body);
    await requireExportReauth(this.db,this.auth,req);
    const file = await exportStockLedger(this.db, actor, parse(z.uuid(), rawId), format, this.localBookingPos);
    return reply.type(file.type).header('cache-control', 'no-store')
      .header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }
}
