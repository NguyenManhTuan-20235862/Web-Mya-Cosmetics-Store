import { Body, Controller, Delete, Get, Header, HttpCode, Inject, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { readStaffPermissions, staffPermissionsInput, updateStaffPermissions } from '../../modules/identity/staff-permissions.js';
import type { StaffProvider } from '../../modules/identity/staff-provider.js';
import {changeStaffMfaPolicy,readStaffMfaPolicy,staffMfaInput,staffSecurityStatus,revokeStaffSecurity} from '../../modules/identity/staff-security.js';
import { listAvailableEmployees, createStaff, editStaff, setStaffActive, resetStaffPassword, staffCreateInput, staffEditInput, staffActiveInput, staffPasswordInput } from '../../modules/identity/staff-accounts.js';
import { changeEmployeeStatus, employeeStatus } from '../../modules/identity/employee-status.js';
import { changeEmployeeAvatar } from '../../modules/identity/employee-avatar.js';
import { createEmployee, employeeCreate, employeeEdit, updateEmployee } from '../../modules/identity/employee-profile.js';
import { employeeListColumns, saveEmployeeColumns } from '../../modules/identity/employee-directory.js';
import { listUserAccounts, readUserAccount, userDirectoryQuery, readUserColumns, saveUserColumns, userListColumns } from '../../modules/identity/user-directory.js';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';
import { storeLogoVersion } from '../../modules/store-profile/store-logo.js';
import { DB, AUTH, STAFF_PROVIDER, STORAGE, LOCAL_BOOKING_POS, REPORTS_ENABLED } from '../tokens.js';

@Controller()
export class StaffController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(STAFF_PROVIDER) private readonly staffProvider: StaffProvider,
    @Inject(STORAGE) private readonly storage: Storage,
    @Inject(LOCAL_BOOKING_POS) private readonly salesEnabled: boolean,
    @Inject(REPORTS_ENABLED) private readonly reportsEnabled: boolean,
  ) {}

  @Get('api/v1/security/staff-mfa') @Header('Cache-Control','no-store')
  async staffMfaPolicy(@Req() req:FastifyRequest){
    requireAdmin(await this.auth.require(req));
    return readStaffMfaPolicy(this.db);
  }

  @Put('api/v1/security/staff-mfa') @Header('Cache-Control','no-store')
  async saveStaffMfaPolicy(@Req() req:FastifyRequest,@Body() body:unknown){
    const actor=await this.staffManager(req),input=parse(staffMfaInput,body);
    await this.auth.consumeReauth(req,'security:mfa');
    return changeStaffMfaPolicy(this.db,actor,this.staffProvider,input);
  }

  @Get('api/v1/users/:id/security') @Header('Cache-Control','no-store')
  async staffSecurity(@Req() req:FastifyRequest,@Param('id') id:string){
    const actor=await this.auth.require(req);requireAdmin(actor);
    return staffSecurityStatus(this.db,actor,this.staffProvider,parse(z.uuid(),id));
  }

  @Post('api/v1/users/:id/reset-mfa') @HttpCode(200) @Header('Cache-Control','no-store')
  async resetMfa(@Req() req:FastifyRequest,@Param('id') id:string){
    const actor=await this.staffManager(req),target=parse(z.uuid(),id);
    await this.auth.consumeReauth(req,'security:mfa-reset:'+target);
    return revokeStaffSecurity(this.db,actor,this.staffProvider,target,'MFA_RESET');
  }

  @Post('api/v1/users/:id/logout-everywhere') @HttpCode(200) @Header('Cache-Control','no-store')
  async logoutStaffEverywhere(@Req() req:FastifyRequest,@Param('id') id:string){
    const actor=await this.staffManager(req),target=parse(z.uuid(),id);
    await this.auth.consumeReauth(req,'security:logout:'+target);
    return revokeStaffSecurity(this.db,actor,this.staffProvider,target,'LOGOUT');
  }

  @Get('api/v1/users') async userAccounts(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return listUserAccounts(this.db, actor, parse(userDirectoryQuery, query));
  }


  @Post('api/v1/employees') @Header('Cache-Control','no-store')
  async createEmployee(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return createEmployee(this.db,actor,parse(employeeCreate,body));
  }


  @Patch('api/v1/employees/:id') @Header('Cache-Control','no-store')
  async updateEmployee(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return updateEmployee(this.db,actor,parse(z.uuid(),id),parse(employeeEdit,body));
  }


  @Post('api/v1/employees/:id/status') @HttpCode(200) @Header('Cache-Control','no-store')
  async setEmployeeStatus(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return changeEmployeeStatus(this.db,this.staffProvider,actor.id,parse(z.uuid(),id),parse(employeeStatus,body));
  }


  @Put('api/v1/employees/:id/avatar') @Header('Cache-Control','no-store')
  async putEmployeeAvatar(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return changeEmployeeAvatar(this.db,this.storage,actor.id,parse(z.uuid(),id),parse(storeLogoVersion,query).expectedVersion,
      {bytes:body,type:req.headers['content-type']});
  }


  @Delete('api/v1/employees/:id/avatar') @Header('Cache-Control','no-store')
  async deleteEmployeeAvatar(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown) {
    const actor=await this.staffManager(req);
    return changeEmployeeAvatar(this.db,this.storage,actor.id,parse(z.uuid(),id),parse(storeLogoVersion,query).expectedVersion);
  }


  @Put('api/v1/employee-list-columns') @Header('Cache-Control','no-store')
  async updateEmployeeColumns(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return saveEmployeeColumns(this.db,actor.id,parse(employeeListColumns,body));
  }


  @Get('api/v1/user-list-columns') @Header('Cache-Control','no-store')
  async userColumns(@Req() req:FastifyRequest) {
    return readUserColumns(this.db,await this.auth.require(req));
  }

  @Put('api/v1/user-list-columns') @Header('Cache-Control','no-store')
  async updateUserColumns(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor = await this.staffManager(req);
    return saveUserColumns(this.db,actor,parse(userListColumns,body));
  }

  @Get('api/v1/users/available-employees')
  async availableEmployees(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return listAvailableEmployees(this.db, actor);
  }


  private async staffManager(req: FastifyRequest) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }


  @Post('api/v1/users')
  async addStaff(@Req() req: FastifyRequest, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return createStaff(this.db, actor, this.staffProvider, parse(staffCreateInput, body));
  }


  @Patch('api/v1/users/:id')
  async updateStaff(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return editStaff(this.db, actor, parse(z.uuid(), id), parse(staffEditInput, body));
  }


  @Post('api/v1/users/:id/status') @HttpCode(200)
  async staffStatus(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return setStaffActive(this.db, actor, this.staffProvider, parse(z.uuid(), id), parse(staffActiveInput, body));
  }


  @Post('api/v1/users/:id/reset-password') @HttpCode(200)
  async staffPassword(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return resetStaffPassword(this.db, actor, this.staffProvider, parse(z.uuid(), id), parse(staffPasswordInput, body));
  }


  @Get('api/v1/users/:id/permissions') @Header('Cache-Control', 'no-store')
  async getStaffPermissions(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return readStaffPermissions(this.db, actor, parse(z.uuid(), id), this.salesEnabled, this.reportsEnabled);
  }


  @Put('api/v1/users/:id/permissions') @Header('Cache-Control', 'no-store')
  async putStaffPermissions(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return updateStaffPermissions(this.db, actor, parse(z.uuid(), id), parse(staffPermissionsInput, body), this.salesEnabled, this.reportsEnabled);
  }


  @Get('api/v1/users/:id') async userAccount(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return readUserAccount(this.db, actor, parse(z.uuid(), id));
  }
}
