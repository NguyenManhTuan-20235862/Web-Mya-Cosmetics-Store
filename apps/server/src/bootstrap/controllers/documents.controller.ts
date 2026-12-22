import { Controller, Get, Inject, Param, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { hasPermission } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';
import { DB, AUTH, STORAGE } from '../tokens.js';

@Controller()
export class DocumentsController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(STORAGE) private readonly storage: Storage,
  ) {}

  @Get('api/v1/documents/:id/pdf')
  async pdf(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Param('id') rawId: string) {
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.print');
    const record = await this.db.selectFrom('documents as document')
      .innerJoin('purchase_receipts as receipt', 'receipt.id', 'document.receipt_id')
      .select(['document.status', 'document.object_key']).where('document.id', '=', parse(z.uuid(), rawId))
      .$if(!hasPermission(actor, 'purchase.view.others'), query => query.where(eb => eb.or([
        eb('receipt.created_by', '=', actor.id), eb('receipt.assigned_to', '=', actor.id),
      ])))
      .executeTakeFirst();
    if (!record) throw new Problem(404, 'DOCUMENT_NOT_FOUND', 'Không tìm thấy chứng từ');
    if (record.status !== 'READY' || !record.object_key) throw new Problem(409, 'PDF_UNAVAILABLE', 'Tệp phiếu nhập chưa sẵn sàng');
    const file = await this.storage.getPdf(record.object_key);
    if (!file.Body) throw new Problem(503, 'PDF_UNAVAILABLE', 'Tệp phiếu nhập chưa sẵn sàng');
    return reply.type('application/pdf').header('content-disposition', 'inline; filename="phieu-nhap.pdf"').send(file.Body);
  }
}
