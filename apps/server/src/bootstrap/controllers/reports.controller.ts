import { readDailyReport } from '../../modules/reports/daily.js';
import { renderReportOutput } from '../../modules/reports/output.js';
import { exportInput, pageInput, reportInput, reportScope } from '../../modules/reports/contract.js';
import { ReportSnapshots, reportPage, sampleSource } from '../../modules/reports/snapshots.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { requirePermissions } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class ReportsController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  private readonly reportSnapshots=new ReportSnapshots();


  private async reportActor(req:FastifyRequest,write=false) {
    if(!this.localBookingPos)throw new Problem(404,'REPORT_DISABLED','Báo cáo thử chưa được bật.');
    if(write)this.auth.checkOrigin(req);
    return this.auth.require(req,'report.daily.view');
  }


  @Post('api/v1/reports/snapshots') @Header('Cache-Control','no-store')
  async createReportSnapshot(@Req() req:FastifyRequest,@Body() input:unknown) {
    const actor=await this.reportActor(req,true);
    const filter=parse(reportInput,input);
    const at=new Date();
    if(filter.report==='ENGINE_SAMPLE')return reportPage(this.reportSnapshots.create(actor,filter,sampleSource(at),at),{page:1});
    const scope=reportScope(actor,filter.report);
    const {rows,...projection}=await readDailyReport(this.db,actor,filter,at);
    const current=await this.reportActor(req);
    if(reportScope(current,filter.report).access!==scope.access)throw new Problem(409,'REPORT_ACCESS_CHANGED','Quyền báo cáo đã đổi. Hãy lập lại.');
    return reportPage(this.reportSnapshots.create(current,filter,rows,at,projection),{page:1});
  }


  @Get('api/v1/reports/snapshots/:id') @Header('Cache-Control','no-store')
  async readReportSnapshot(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown) {
    const actor=await this.reportActor(req);
    return reportPage(this.reportSnapshots.read(actor,parse(z.uuid(),id)),parse(pageInput,query));
  }


  private readonly reportExports=new Set<string>();


  @Post('api/v1/reports/snapshots/:id/export') @HttpCode(200) @Header('Cache-Control','no-store')
  async exportReportSnapshot(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.reportActor(req,true);
    const input=parse(exportInput,body);
    const s=this.reportSnapshots.read(actor,parse(z.uuid(),id));
    if(s.filters.report!=='ENGINE_SAMPLE')requirePermissions(actor,input.format==='print'?'report.daily.print':'report.daily.export');
    if(this.reportExports.has(actor.id)||this.reportExports.size>=2)
      throw new Problem(429,'REPORT_EXPORT_BUSY','Đang chuẩn bị file. Hãy thử lại sau.');
    this.reportExports.add(actor.id);
    try {
      const file=await renderReportOutput(s,input);
      if(file.body.byteLength>16*1024*1024)throw new Problem(422,'REPORT_OUTPUT_TOO_LARGE','File quá lớn. Hãy thu hẹp kỳ.');
      this.reportSnapshots.read(await this.reportActor(req),s.id);
      await this.db.insertInto('audit_logs').values({actor_id:actor.id,action:s.filters.report==='ENGINE_SAMPLE'?'report.sample.export':'report.daily.export',entity_id:s.id,
        details:JSON.stringify({report:s.filters.report,from:s.filters.from,to:s.filters.to,
          fromTime:s.filters.fromTime,untilTime:s.filters.untilTime,sku:s.filters.sku,asOf:s.asOf,count:s.rows.length,
          format:input.format,orientation:input.orientation})}).execute();
      this.reportSnapshots.read(await this.reportActor(req),s.id);
      return reply.type(file.type).header('Content-Disposition',(input.format==='print'?'inline':'attachment')+'; filename="'+file.name+'"').send(file.body);
    }finally{this.reportExports.delete(actor.id);}
  }
}
