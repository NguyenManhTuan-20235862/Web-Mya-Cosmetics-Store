import {requireExportReauth} from '../../modules/identity/export-security.js';
import { reconcileCashbook } from '../../modules/cashbook/reconciliation.js';
import { bookingDepositInfo, cancelBookingWithDeposit, cancelDepositInput, receiveBookingDeposit, receiveDepositInput, refundBookingDeposit, refundDepositInput } from '../../modules/cashbook/booking-deposits.js';
import { createCashTransfer, createManualVoucher, manualVoucherInput, transferInput, voidCashInput, voidCashTransfer, voidManualVoucher } from '../../modules/cashbook/workflow.js';
import {addCashCategory,disableCashCategory,categoryInput,disableCategoryInput,categoryKey,listCashCategories} from '../../modules/cashbook/categories.js';
import { listCashVouchers, readCashVoucher, voucherQuery,cashExportInput,exportCashVouchers } from '../../modules/cashbook/directory.js';
import { createFund, createFundInput, listFundSettings, removeFund, removeFundInput, updateFund, updateFundInput } from '../../modules/cashbook/accounts.js';
import { cashId } from '../../modules/cashbook/operations.js';
import {searchOtherParties,otherPartyQuery,createOtherParty,otherPartyInput,renameOtherParty,renameOtherPartyInput} from '../../modules/cashbook/other-parties.js';
import {accountingInput,updateAccounting} from '../../modules/cashbook/accounting.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Patch, Post, Query, Req,Res } from '@nestjs/common';
import type { FastifyRequest,FastifyReply } from 'fastify';
import { type Kysely } from 'kysely';
import { requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class CashbookController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  private async cashbookAdmin(req: FastifyRequest, writes = false) {
    if (!this.localBookingPos) throw new Problem(404, 'CASHBOOK_DISABLED', 'Chưa bật module bán hàng.');
    if (writes) this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }

  @Get('api/v1/cashbook/accounts') @Header('Cache-Control','no-store')
  async fundSettings(@Req() req: FastifyRequest) {
    await this.cashbookAdmin(req);
    return listFundSettings(this.db);
  }


  @Post('api/v1/cashbook/accounts')
  async newFund(@Req() req: FastifyRequest, @Body() body: unknown) {
    return createFund(this.db,(await this.cashbookAdmin(req,true)).id,parse(createFundInput,body));
  }


  @Patch('api/v1/cashbook/accounts/:id')
  async patchFund(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    return updateFund(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(updateFundInput,body));
  }


  @Post('api/v1/cashbook/accounts/:id/remove') @HttpCode(200)
  async removeFund(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    return removeFund(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(removeFundInput,body));
  }



  @Get('api/v1/cashbook/vouchers') @Header('Cache-Control','no-store')
  async cashVouchers(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor=await this.cashbookAdmin(req);
    return listCashVouchers(this.db,actor.id,parse(voucherQuery,query));
  }


  @Get('api/v1/cashbook/other-parties') @Header('Cache-Control','no-store')
  async otherParties(@Req() req:FastifyRequest,@Query() query:unknown){
    await this.cashbookAdmin(req);return searchOtherParties(this.db,parse(otherPartyQuery,query).q);
  }
  @Post('api/v1/cashbook/other-parties') @HttpCode(201)
  async addOtherParty(@Req() req:FastifyRequest,@Body() body:unknown){
    return createOtherParty(this.db,(await this.cashbookAdmin(req,true)).id,parse(otherPartyInput,body));
  }
  @Patch('api/v1/cashbook/other-parties/:id') @HttpCode(200)
  async renameOtherParty(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown){
    return renameOtherParty(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(renameOtherPartyInput,body));
  }
  @Patch('api/v1/cashbook/vouchers/:id/accounting') @HttpCode(200)
  async editAccounting(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown){
    return updateAccounting(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(accountingInput,body));
  }

  @Get('api/v1/cashbook/categories') @Header('Cache-Control','no-store')
  async cashCategories(@Req() req:FastifyRequest){await this.cashbookAdmin(req);return listCashCategories(this.db);}
  @Post('api/v1/cashbook/categories') @HttpCode(201)
  async addCategory(@Req() req:FastifyRequest,@Body() body:unknown){return addCashCategory(this.db,(await this.cashbookAdmin(req,true)).id,parse(categoryInput,body));}
  @Post('api/v1/cashbook/categories/:id/disable') @HttpCode(200)
  async disableCategory(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown){return disableCashCategory(this.db,(await this.cashbookAdmin(req,true)).id,parse(categoryKey,id),parse(disableCategoryInput,body));}
  @Post('api/v1/cashbook/vouchers/export') @HttpCode(200) @Header('Cache-Control','no-store')
  async cashExport(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Body() body:unknown){
    const actor=await this.cashbookAdmin(req,true);
    await requireExportReauth(this.db,this.auth,req);
    const file=await exportCashVouchers(this.db,actor.id,parse(cashExportInput,body));
    return reply.type(file.type).header('Content-Disposition','attachment; filename="'+file.name+'"').send(file.body);
  }
  @Get('api/v1/cashbook/vouchers/:id') @Header('Cache-Control','no-store')
  async cashVoucher(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor=await this.cashbookAdmin(req);
    return readCashVoucher(this.db,actor.id,parse(cashId,id));
  }



  @Post('api/v1/cashbook/vouchers')
  async newCashVoucher(@Req() req: FastifyRequest, @Body() body: unknown) {
    return createManualVoucher(this.db,(await this.cashbookAdmin(req,true)).id,parse(manualVoucherInput,body));
  }


  @Post('api/v1/cashbook/vouchers/:id/void') @HttpCode(200)
  async voidVoucher(@Req() req: FastifyRequest, @Param('id') id:string, @Body() body: unknown) {
    return voidManualVoucher(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(voidCashInput,body));
  }


  @Post('api/v1/cashbook/transfers')
  async cashTransfer(@Req() req: FastifyRequest, @Body() body:unknown) {
    return createCashTransfer(this.db,(await this.cashbookAdmin(req,true)).id,parse(transferInput,body));
  }


  @Post('api/v1/cashbook/transfers/:id/void') @HttpCode(200)
  async voidTransfer(@Req() req: FastifyRequest, @Param('id') id:string, @Body() body:unknown) {
    return voidCashTransfer(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(voidCashInput,body));
  }



  @Get('api/v1/bookings/:id/deposits') @Header('Cache-Control','no-store')
  async depositInfo(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.cashbookAdmin(req);
    return bookingDepositInfo(this.db,parse(cashId,id));
  }


  @Post('api/v1/bookings/:id/deposits')
  async depositReceive(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    return receiveBookingDeposit(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(receiveDepositInput,body));
  }


  @Post('api/v1/bookings/:id/deposits/:receiptId/refund') @HttpCode(200)
  async depositRefund(@Req() req:FastifyRequest,@Param('id') id:string,@Param('receiptId') receiptId:string,@Body() body:unknown) {
    return refundBookingDeposit(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(cashId,receiptId),parse(refundDepositInput,body));
  }


  @Post('api/v1/bookings/:id/deposits/cancel-booking') @HttpCode(200)
  async depositCancel(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    return cancelBookingWithDeposit(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(cancelDepositInput,body));
  }



  @Get('api/v1/cashbook/reconciliation') @Header('Cache-Control','no-store')
  async cashbookReconciliation(@Req() req:FastifyRequest) {
    await this.cashbookAdmin(req);
    return reconcileCashbook(this.db);
  }
}
