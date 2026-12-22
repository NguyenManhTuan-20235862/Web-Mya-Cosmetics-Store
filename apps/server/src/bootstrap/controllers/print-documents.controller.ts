import {Controller,Get,Header,Inject,Param,Req,Res} from '@nestjs/common';
import type {FastifyReply,FastifyRequest} from 'fastify';
import type {Kysely} from 'kysely';
import {z} from 'zod';
import {printKinds} from '../../modules/documents/print-pdf.js';
import {requireAdmin} from '../../modules/identity/permissions.js';
import type {Auth} from '../../modules/identity/session.js';
import type {Schema} from '../../platform/db.js';
import {parse,Problem} from '../../platform/problem.js';
import type {Storage} from '../../platform/storage.js';
import {AUTH,DB,LOCAL_BOOKING_POS,STORAGE} from '../tokens.js';

@Controller()
export class PrintDocumentsController {
  constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(AUTH) private readonly auth:Auth,
    @Inject(STORAGE) private readonly storage:Storage,@Inject(LOCAL_BOOKING_POS) private readonly localBookingPos:boolean) {}
  private async authorize(req:FastifyRequest) {
    if(!this.localBookingPos)throw new Problem(404,'PRINT_DISABLED','Mẫu in thử chưa được bật.');
    const actor=await this.auth.require(req);requireAdmin(actor);
  }
  @Get('api/v1/print-documents/source/:kind/:sourceId') @Header('Cache-Control','no-store')
  async source(@Req() req:FastifyRequest,@Param('kind') kind:string,@Param('sourceId') raw:string) {
    await this.authorize(req);
    const rows=await this.db.selectFrom('print_documents').select(['id','format','status','source_version'])
      .where('kind','=',parse(z.enum(printKinds),kind)).where('source_id','=',parse(z.uuid(),raw))
      .orderBy('source_version','desc').orderBy('format').execute();
    if(!rows.length)throw new Problem(404,'PRINT_NOT_FOUND','Chưa có bản in đã chốt của chứng từ.');
    return rows.filter(row=>row.source_version===rows[0]!.source_version).map(({source_version,...row})=>({...row,sourceVersion:source_version}));
  }
  @Get('api/v1/print-documents/:id/pdf') @Header('Cache-Control','no-store')
  async pdf(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Param('id') raw:string) {
    await this.authorize(req);
    const record=await this.db.selectFrom('print_documents').select(['status','object_key','format']).where('id','=',parse(z.uuid(),raw)).executeTakeFirst();
    if(!record)throw new Problem(404,'PRINT_NOT_FOUND','Không tìm thấy bản in.');
    if(record.status!=='READY'||!record.object_key)throw new Problem(409,'PDF_UNAVAILABLE','Tệp PDF chưa sẵn sàng.');
    const file=await this.storage.getPdf(record.object_key);
    if(!file.Body)throw new Problem(503,'PDF_UNAVAILABLE','Tệp PDF chưa sẵn sàng.');
    return reply.type('application/pdf').header('content-disposition','inline; filename="chung-tu-'+record.format.toLowerCase()+'.pdf"').send(file.Body);
  }
}
