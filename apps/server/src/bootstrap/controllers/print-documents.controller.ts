import {printTemplates,renderTemplatePdf,type TemplateKind} from '../../modules/documents/print-templates.js';
import {Controller,Get,Header,Inject,Param,Req,Res} from '@nestjs/common';
import type {FastifyReply,FastifyRequest} from 'fastify';
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import {printKinds,type PrintKind} from '../../modules/documents/print-pdf.js';
import {forbidden,hasPermission,requireAdmin,requirePermissions} from '../../modules/identity/permissions.js';
import type {Auth} from '../../modules/identity/session.js';
import type {Schema} from '../../platform/db.js';
import {parse,Problem} from '../../platform/problem.js';
import type {Storage} from '../../platform/storage.js';
import {AUTH,DB,LOCAL_BOOKING_POS,STORAGE} from '../tokens.js';

type Actor=Awaited<ReturnType<Auth['require']>>;
@Controller()
export class PrintDocumentsController {
  constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(AUTH) private readonly auth:Auth,
    @Inject(STORAGE) private readonly storage:Storage,@Inject(LOCAL_BOOKING_POS) private readonly localBookingPos:boolean) {}
  private async authorize(req:FastifyRequest) {
    if(!this.localBookingPos)throw new Problem(404,'PRINT_DISABLED','Mẫu in thử chưa được bật.');
    const actor=await this.auth.require(req);
    requirePermissions(actor,'invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.print');
    return actor;
  }
  private async authorizeSource(actor:Actor,kind:PrintKind,sourceId:string) {
    if(actor.role==='ADMIN')return;
    if(kind!=='POS_INVOICE')throw forbidden();
    const {rows:[invoice]}=await sql<{id:string}>`select id from sales_pos_invoices where id=${sourceId}
      and (${hasPermission(actor,'invoice.view.others')} or created_by=${actor.id})`.execute(this.db);
    if(!invoice)throw new Problem(404,'PRINT_NOT_FOUND','Không tìm thấy bản in.');
  }
  private readonly previewing=new Set<string>();
  @Get('api/v1/settings/print-templates') @Header('Cache-Control','no-store')
  async templates(@Req() req:FastifyRequest) {
    requireAdmin(await this.auth.require(req));
    return printTemplates;
  }
  @Get('api/v1/settings/print-templates/:kind/:format/pdf') @Header('Cache-Control','no-store')
  async templatePdf(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Param('kind') kind: string,@Param('format') rawFormat:string) {
    const actor=await this.auth.require(req);requireAdmin(actor);
    const template=printTemplates.find(t=>t.kind===kind),format=parse(z.enum(['A4','K80']),rawFormat);
    if(!template||!(template.formats as readonly string[]).includes(format))throw new Problem(422,'PRINT_TEMPLATE_FORMAT','Mẫu hoặc khổ giấy không hỗ trợ.');
    if(this.previewing.has(actor.id)||this.previewing.size>=2)throw new Problem(429,'PRINT_PREVIEW_BUSY','Đang chuẩn bị bản in thử. Hãy thử lại.');
    this.previewing.add(actor.id);
    try {
      const pdf=await renderTemplatePdf(kind as TemplateKind,format);
      requireAdmin(await this.auth.require(req));
      return reply.type('application/pdf').header('content-disposition','inline; filename="ban-in-thu-'+format.toLowerCase()+'.pdf"').send(pdf);
    }finally{this.previewing.delete(actor.id);}
  }
  @Get('api/v1/print-documents/source/:kind/:sourceId') @Header('Cache-Control','no-store')
  async source(@Req() req:FastifyRequest,@Param('kind') kind:string,@Param('sourceId') raw:string) {
    const actor=await this.authorize(req);
    const sourceId=parse(z.uuid(),raw),printKind=parse(z.enum(printKinds),kind);
    await this.authorizeSource(actor,printKind,sourceId);
    const rows=await this.db.selectFrom('print_documents').select(['id','format','status','source_version'])
      .where('kind','=',printKind).where('source_id','=',sourceId)
      .orderBy('source_version','desc').orderBy('format').execute();
    if(!rows.length)throw new Problem(404,'PRINT_NOT_FOUND','Chưa có bản in đã chốt của chứng từ.');
    return rows.filter(row=>row.source_version===rows[0]!.source_version).map(({source_version,...row})=>({...row,sourceVersion:source_version}));
  }
  @Get('api/v1/print-documents/:id/pdf') @Header('Cache-Control','no-store')
  async pdf(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Param('id') raw:string) {
    const actor=await this.authorize(req);
    const record=await this.db.selectFrom('print_documents').select(['status','object_key','format','kind','source_id','source_version'])
      .where('id','=',parse(z.uuid(),raw)).executeTakeFirst();
    if(!record)throw new Problem(404,'PRINT_NOT_FOUND','Không tìm thấy bản in.');
    await this.authorizeSource(actor,record.kind,record.source_id);
    const newer=await this.db.selectFrom('print_documents').select('id').where('kind','=',record.kind)
      .where('source_id','=',record.source_id).where('source_version','>',record.source_version).executeTakeFirst();
    if(newer)throw new Problem(409,'PRINT_SUPERSEDED','Bản in đã có phiên bản mới. Hãy mở bản mới nhất.');
    if(record.status!=='READY'||!record.object_key)throw new Problem(409,'PDF_UNAVAILABLE','Tệp PDF chưa sẵn sàng.');
    const file=await this.storage.getPdf(record.object_key);
    if(!file.Body)throw new Problem(503,'PDF_UNAVAILABLE','Tệp PDF chưa sẵn sàng.');
    return reply.type('application/pdf').header('content-disposition','inline; filename="chung-tu-'+record.format.toLowerCase()+'.pdf"').send(file.Body);
  }
}
