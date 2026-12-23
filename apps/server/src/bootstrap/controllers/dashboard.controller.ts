import {dashboardInventory} from '../../modules/dashboard/inventory.js';
import { chartQuery, salesChart } from '../../modules/dashboard/chart.js';
import { dashboardRanking, rankingQuery } from '../../modules/dashboard/ranking.js';
import { salesActivity } from '../../modules/dashboard/activity.js';
import { salesSummary } from '../../modules/dashboard/revenue.js';
import { Controller, Get, Header, Inject, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { requireAdmin,hasPermission } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class DashboardController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  @Get('api/v1/dashboard/inventory') @Header('Cache-Control','no-store')
  async dashboardStock(@Req() req:FastifyRequest){const actor=await this.auth.require(req,'product.view');return dashboardInventory(this.db,actor.role==='ADMIN',hasPermission(actor,'product.inactive.view'));}
  @Get('api/v1/dashboard/sales') @Header('Cache-Control','no-store')
  async dashboardSales(@Req() req:FastifyRequest) {
    if(!this.localBookingPos)throw new Problem(404,'DASHBOARD_SALES_DISABLED','Dữ liệu bán hàng chưa được bật.');
    requireAdmin(await this.auth.require(req));
    return salesSummary(this.db);
  }


  @Get('api/v1/dashboard/revenue') @Header('Cache-Control','no-store')
  async dashboardRevenue(@Req() req:FastifyRequest,@Query() input:unknown) {
    if(!this.localBookingPos)throw new Problem(404,'DASHBOARD_SALES_DISABLED','Dữ liệu bán hàng chưa được bật.');
    requireAdmin(await this.auth.require(req));
    return salesChart(this.db,parse(chartQuery,input));
  }


  @Get('api/v1/dashboard/ranking') @Header('Cache-Control','no-store')
  async dashboardRanking(@Req() req:FastifyRequest,@Query() input:unknown) {
    if(!this.localBookingPos)throw new Problem(404,'DASHBOARD_SALES_DISABLED','Dữ liệu bán hàng chưa được bật.');
    requireAdmin(await this.auth.require(req));
    return dashboardRanking(this.db,parse(rankingQuery,input));
  }


  @Get('api/v1/dashboard/activity') @Header('Cache-Control','no-store')
  async dashboardActivity(@Req() req:FastifyRequest) {
    if(!this.localBookingPos)throw new Problem(404,'DASHBOARD_SALES_DISABLED','Dữ liệu bán hàng chưa được bật.');
    requireAdmin(await this.auth.require(req));
    return salesActivity(this.db);
  }
}
