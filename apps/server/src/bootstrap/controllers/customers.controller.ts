import {requireExportReauth} from '../../modules/identity/export-security.js';
import { collectCustomerDebt, collectCustomerDebtInput, allocateCustomerDebt, allocateCustomerDebtInput, adjustCustomerDebt, adjustCustomerDebtInput, customerDebtSummary, debtHistoryInput } from '../../modules/parties/customer-debt.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { forbidden, hasPermission, requirePermissions, requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { changeCustomerStatus, customerAddressInput, customerStatusInput, readCustomerAddresses, saveCustomerAddress } from '../../modules/parties/customer-addresses.js';
import { readCustomerPolicy } from '../../modules/parties/customer-policy.js';
import { customerExportInput, exportCustomers } from '../../modules/parties/customer-export.js';
import { createCustomer, createCustomerInput, updateCustomer, updateCustomerInput } from '../../modules/parties/customer-profile.js';
import { customerDirectoryAccess, customerSearchInput, filteredCustomers, readCustomer, searchCustomers } from '../../modules/parties/customers.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { administrativeAreasQuery, listAdministrativeAreas } from '../../modules/administrative-areas/catalog.js';
import { DB, AUTH, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class CustomersController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  @Post('api/v1/customers/search') @HttpCode(200)
  async customerSearch(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view');
    return searchCustomers(this.db, parse(customerSearchInput, body), customerDirectoryAccess(actor,this.localBookingPos));
  }


  @Post('api/v1/customers')
  async customerCreate(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view', 'customer.sensitive.view', 'customer.create');
    return createCustomer(this.db, actor.id, parse(createCustomerInput, body));
  }


  @Patch('api/v1/customers/:id')
  async customerUpdate(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view', 'customer.sensitive.view', 'customer.edit');
    const input = parse(updateCustomerInput, body);
    if (input.profileAddress) requirePermissions(actor, 'customer.address.edit');
    return updateCustomer(this.db, actor.id, parse(z.uuid(), id), input);
  }


  @Get('api/v1/customer-form-policy')
  async customerFormPolicy(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'customer.view', 'customer.sensitive.view');
    if (!['customer.create', 'customer.edit'].some(code => hasPermission(actor, code))) throw forbidden();
    return readCustomerPolicy(this.db);
  }


  @Post('api/v1/customers/export') @HttpCode(200)
  async customerExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view', 'customer.export');
    const input=parse(customerExportInput,body),access=customerDirectoryAccess(actor,this.localBookingPos);
    filteredCustomers(this.db,input.filters??{status:'all'},access,false); // preflight sensitive filter permissions, no query executed
    await requireExportReauth(this.db,this.auth,req);
    const file = await exportCustomers(this.db, access, input);
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }


  @Get('api/v1/customer-administrative-areas')
  async customerAreas(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'customer.view');
    if (!['customer.sensitive.view', 'customer.address.edit', 'customer.create', 'customer.edit'].some(code => hasPermission(actor, code))) throw forbidden();
    return listAdministrativeAreas(parse(administrativeAreasQuery, query).provinceCode);
  }


  @Get('api/v1/customers/:id/addresses')
  async customerAddresses(@Req() req: FastifyRequest, @Param('id') id: string) {
    await this.auth.require(req, 'customer.view', 'customer.sensitive.view');
    return readCustomerAddresses(this.db, parse(z.uuid(), id));
  }


  @Put('api/v1/customers/:id/addresses')
  async customerAddressSave(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view', 'customer.sensitive.view', 'customer.address.edit');
    return saveCustomerAddress(this.db, actor.id, parse(z.uuid(), id), parse(customerAddressInput, body));
  }


  @Patch('api/v1/customers/:id/status')
  async customerStatus(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view');
    const input = parse(customerStatusInput, body);
    requirePermissions(actor, input.active ? 'customer.reactivate' : 'customer.deactivate');
    return changeCustomerStatus(this.db, actor.id, parse(z.uuid(), id), input);
  }


  private async debtAdmin(req: FastifyRequest, write=false) {
    if(!this.localBookingPos)throw new Problem(404,'CUSTOMER_DEBT_DISABLED','Chưa bật module bán hàng.');
    if(write)this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }

  @Get('api/v1/customers/:id/debt') @Header('Cache-Control','no-store')
  async debtSummary(@Req() req: FastifyRequest,@Param('id') id:string,@Query() query:unknown) {
    await this.debtAdmin(req);
    return customerDebtSummary(this.db,parse(z.uuid(),id),parse(debtHistoryInput,query));
  }

  @Post('api/v1/customers/:id/debt/receipts')
  async debtCollect(@Req() req: FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    return collectCustomerDebt(this.db,(await this.debtAdmin(req,true)).id,parse(z.uuid(),id),parse(collectCustomerDebtInput,body));
  }

  @Post('api/v1/customers/:id/debt/allocations')
  async debtAllocate(@Req() req: FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    return allocateCustomerDebt(this.db,(await this.debtAdmin(req,true)).id,parse(z.uuid(),id),parse(allocateCustomerDebtInput,body));
  }

  @Post('api/v1/customers/:id/debt/adjustments')
  async debtAdjust(@Req() req: FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    return adjustCustomerDebt(this.db,(await this.debtAdmin(req,true)).id,parse(z.uuid(),id),parse(adjustCustomerDebtInput,body));
  }

  @Get('api/v1/customers/:id')
  async customerDetail(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'customer.view');
    return readCustomer(this.db, parse(z.uuid(), id), hasPermission(actor, 'customer.sensitive.view'));
  }
}
