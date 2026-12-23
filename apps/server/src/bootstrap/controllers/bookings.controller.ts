import {listSellers,changeSeller,sellerChangeInput} from '../../modules/document-seller/seller.js';
import { bookingPosBody, confirmLocalBookingPos } from '../../modules/sales/pos-source.js';
import { listPosCashWarehouses } from '../../modules/cashbook/pos-cash.js';
import { bookingEditInput, editBooking } from '../../modules/booking/booking-edit.js';
import { bookingListQuery } from '../../modules/booking/booking-search.js';
import { bookingInput, bookingCancelInput, listBookings, createBooking, openBooking, cancelBooking } from '../../modules/booking/bookings.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { hasPermission, requireAdmin, forbidden } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, BUSINESS_STATUS_WRITES, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class BookingsController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(BUSINESS_STATUS_WRITES) private readonly businessStatusWrites: boolean,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  private bookingAvailable() {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật phiếu đặt.');
  }


  @Get('api/v1/sellers') @Header('Cache-Control','no-store')
  async sellers(@Req() req:FastifyRequest) {
    this.bookingAvailable();
    const actor=await this.auth.require(req);
    if(!hasPermission(actor,'booking.view')&&!hasPermission(actor,'invoice.view'))throw forbidden();
    return listSellers(this.db,actor.id);
  }

  @Patch('api/v1/bookings/:id/seller')
  async bookingSeller(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown){
    this.bookingAvailable();this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);requireAdmin(actor);
    return changeSeller(this.db,actor.id,'booking',parse(z.uuid(),id),parse(sellerChangeInput,body));
  }

  @Get('api/v1/bookings') async bookings(@Req() req: FastifyRequest, @Query() query: unknown) {
    this.bookingAvailable();
    const actor = await this.auth.require(req, 'booking.view', 'product.view', 'product.saleprice.view');
    const canConvert = this.localBookingPos && actor.role === 'ADMIN';
    const [list, cashWarehouses] = await Promise.all([
      listBookings(this.db, actor.id, hasPermission(actor, 'booking.view.others'), {
        canOpen: hasPermission(actor, 'booking.create'), canCancel: hasPermission(actor, 'booking.cancel'),
        canCancelOthers: actor.role === 'ADMIN', canConvert,
        canViewCustomer: hasPermission(actor, 'customer.view'), canViewContact: hasPermission(actor, 'customer.sensitive.view'),
        canEdit: hasPermission(actor, 'booking.edit'), canEditOthers: actor.role === 'ADMIN',
      }, parse(bookingListQuery, query)),
      canConvert ? listPosCashWarehouses(this.db) : Promise.resolve([]),
    ]);
    return { ...list, ...(canConvert ? { cashWarehouses } : {}) };
  }


  @Post('api/v1/bookings/:id/confirm-local-pos') @HttpCode(200)
  async confirmBookingPos(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    if (!this.localBookingPos) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật hóa đơn thử.');
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'product.view', 'product.saleprice.view');
    requireAdmin(actor);
    return confirmLocalBookingPos(this.db, { environment: 'test', actor }, {
      ...parse(bookingPosBody, body), bookingId: parse(z.uuid(), id),
    });
  }


  @Post('api/v1/bookings') async createBooking(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.bookingAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'booking.create', 'product.view', 'product.saleprice.view');
    return createBooking(this.db, actor.id, parse(bookingInput, body), {
      canViewCustomer: hasPermission(actor, 'customer.view'), canViewContact: hasPermission(actor, 'customer.sensitive.view'),
    });
  }


  @Patch('api/v1/bookings/:id')
  async patchBooking(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.bookingAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'booking.edit', 'product.view', 'product.saleprice.view');
    return editBooking(this.db, actor.id, parse(z.uuid(), id), parse(bookingEditInput, body), {
      admin: actor.role === 'ADMIN', viewOthers: hasPermission(actor, 'booking.view.others'),
      canViewCustomer: hasPermission(actor, 'customer.view'), canViewContact: hasPermission(actor, 'customer.sensitive.view'),
    });
  }


  @Post('api/v1/bookings/:id/open') @HttpCode(200)
  async openBooking(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.bookingAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'booking.create', 'product.view', 'product.saleprice.view');
    return openBooking(this.db, actor.id, parse(z.uuid(), id), false, {
      canViewCustomer: hasPermission(actor, 'customer.view'), canViewContact: hasPermission(actor, 'customer.sensitive.view'),
    });
  }


  @Post('api/v1/bookings/:id/cancel') @HttpCode(200)
  async cancelBooking(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.bookingAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'booking.cancel', 'product.view', 'product.saleprice.view');
    return cancelBooking(this.db, actor.id, parse(z.uuid(), id), parse(bookingCancelInput, body),
      hasPermission(actor, 'booking.view.others'), actor.role === 'ADMIN');
  }
}
