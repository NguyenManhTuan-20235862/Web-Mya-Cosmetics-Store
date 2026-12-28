import {requireExportReauth} from '../../modules/identity/export-security.js';
import { reportFilterNames, reportFilterOptions, withLinkedSellers } from '../../modules/reports/options.js';
import {readBookingReport} from '../../modules/reports/booking.js';
import {readPartyDebtReport,readSupplierReport} from '../../modules/reports/party-debt-supplier.js';
import { readSalesReport } from '../../modules/reports/sales.js';
import {readInventoryReport} from '../../modules/reports/stage175-inventory.js';
import { readGoodsSalesReport } from '../../modules/reports/goods-sales.js';
import { readDailyReport } from '../../modules/reports/daily.js';
import { readStoreName } from '../../modules/store-profile/store-profile.js';
import { renderReportOutput } from '../../modules/reports/output.js';
import { exportInput, pageInput, reportInput, reportScope, isStage173Report, stage173Modes, isStage175Report, stage175Modes, isInventoryReport } from '../../modules/reports/contract.js';
import { ReportSnapshots, reportPage, sampleSource } from '../../modules/reports/snapshots.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { requireAdmin,requirePermissions } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, REPORTS_ENABLED, FIXTURE_SAMPLE } from '../tokens.js';

@Controller()
export class ReportsController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(REPORTS_ENABLED) private readonly localBookingPos: boolean,
    @Inject(FIXTURE_SAMPLE) private readonly fixtureSample: boolean,
  ) {}

  private readonly reportSnapshots=new ReportSnapshots();


  private async reportActor(req:FastifyRequest,write=false) {
    if(!this.localBookingPos)throw new Problem(404,'REPORT_DISABLED','Báo cáo chưa được bật.');
    if(write)this.auth.checkOrigin(req);
    return this.auth.require(req,'report.daily.view');
  }


  @Get('api/v1/reports/filter-options') @Header('Cache-Control','no-store')
  async filterOptions(@Req() req:FastifyRequest,@Query() query:unknown) {
    const actor=await this.reportActor(req);
    const {report}=parse(z.strictObject({report:z.enum([...stage173Modes,...stage175Modes]).optional()}),query);
    const options=await reportFilterOptions(this.db,actor,report);
    if(reportScope(await this.reportActor(req),report??'DAILY_SALES').access!==reportScope(actor,report??'DAILY_SALES').access)throw new Problem(409,'REPORT_ACCESS_CHANGED','Quyền báo cáo đã đổi. Hãy tải lại.');
    return options;
  }

  @Post('api/v1/reports/snapshots') @Header('Cache-Control','no-store')
  async createReportSnapshot(@Req() req:FastifyRequest,@Body() input:unknown) {
    const actor=await this.reportActor(req,true);
    if(input&&typeof input==='object'&&'report' in input&&(isStage173Report(input.report)||isStage175Report(input.report)))requireAdmin(actor);
    const filter=parse(reportInput,input);
    const at=new Date();
    if(filter.report==='ENGINE_SAMPLE'){
      if(!this.fixtureSample)throw new Problem(404,'FEATURE_UNAVAILABLE','Sample report unavailable');
      const scope=reportScope(actor,filter.report);
      const storeName=await readStoreName(this.db);
      const current=await this.reportActor(req);
      if(reportScope(current,filter.report).access!==scope.access)throw new Problem(409,'REPORT_ACCESS_CHANGED','Quyền báo cáo đã đổi. Hãy lập lại.');
      return reportPage(this.reportSnapshots.create(current,filter,sampleSource(at),at,undefined,{},storeName),{page:1});
    }
    const scope=reportScope(actor,filter.report);
    if(filter.customerId)requirePermissions(actor,'customer.view');
    if(filter.paymentMethod&&!scope.money)requirePermissions(actor,'report.daily.money');
    const reader=filter.report==='BOOKING_GOODS'?readBookingReport:filter.report.endsWith('_DEBT')?readPartyDebtReport:
      filter.report.startsWith('SUPPLIER_')?readSupplierReport:
      isInventoryReport(filter.report)?readInventoryReport:
      ['GOODS_SALES','GOODS_PROFIT','CUSTOMER_GOODS','EMPLOYEE_GOODS'].includes(filter.report)?readGoodsSalesReport:
      filter.report.startsWith('SALES_')||filter.report.startsWith('CUSTOMER_')||filter.report.startsWith('EMPLOYEE_')?readSalesReport:readDailyReport;
    const {rows,...projection}=await reader(this.db,actor,await withLinkedSellers(this.db,filter),at);
    const filterNames=await reportFilterNames(this.db,actor,filter);
    const storeName=await readStoreName(this.db);
    const current=await this.reportActor(req);
    if(reportScope(current,filter.report).access!==scope.access)throw new Problem(409,'REPORT_ACCESS_CHANGED','Quyền báo cáo đã đổi. Hãy lập lại.');
    return reportPage(this.reportSnapshots.create(current,filter,rows,at,projection,filterNames,storeName),{page:1});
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
    if(input.format!=='print')await requireExportReauth(this.db,this.auth,req);
    if(this.reportExports.has(actor.id)||this.reportExports.size>=2)
      throw new Problem(429,'REPORT_EXPORT_BUSY','Đang chuẩn bị file. Hãy thử lại sau.');
    this.reportExports.add(actor.id);
    this.reportSnapshots.pin(s.id);
    try {
      const file=await renderReportOutput(s,input);
      if(file.body.byteLength>16*1024*1024)throw new Problem(422,'REPORT_OUTPUT_TOO_LARGE','File quá lớn. Hãy thu hẹp kỳ.');
      this.reportSnapshots.read(await this.reportActor(req),s.id);
      await this.db.insertInto('audit_logs').values({actor_id:actor.id,action:s.filters.report==='ENGINE_SAMPLE'?'report.sample.export':s.filters.report.startsWith('DAILY_')?'report.daily.export':'report.export',entity_id:s.id,
        details:JSON.stringify({report:s.filters.report,from:s.filters.from,to:s.filters.to,
          fromTime:s.filters.fromTime,untilTime:s.filters.untilTime,sku:s.filters.sku,customerId:s.filters.customerId,sellerIds:s.filters.sellerIds??(s.filters.sellerId?[s.filters.sellerId]:undefined),creatorIds:s.filters.creatorIds??(s.filters.creatorId?[s.filters.creatorId]:undefined),saleMethod:s.filters.saleMethod,paymentMethod:s.filters.paymentMethod,groupBy:s.filters.groupBy,categoryIds:s.filters.categoryIds,asOf:s.asOf,count:s.rows.length,
          customerWalkIn:s.filters.customerWalkIn,supplierIds:s.filters.supplierIds,bookingStatuses:s.filters.bookingStatuses,expectedFrom:s.filters.expectedFrom,expectedTo:s.filters.expectedTo,format:input.format,orientation:input.orientation})}).execute();
      this.reportSnapshots.read(await this.reportActor(req),s.id);
      return reply.type(file.type).header('Content-Disposition',(input.format==='print'?'inline':'attachment')+'; filename="'+file.name+'"').send(file.body);
    }finally{this.reportSnapshots.unpin(s.id);this.reportExports.delete(actor.id);}
  }
}
