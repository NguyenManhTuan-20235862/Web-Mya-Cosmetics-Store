import { Controller, Get, Header, Inject, Param, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { employeeAvatar } from '../../modules/identity/employee-avatar.js';
import { employeeQuery, listEmployees, readEmployee, readEmployeeColumns } from '../../modules/identity/employee-directory.js';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';
import { DB, AUTH, STORAGE } from '../tokens.js';

@Controller()
export class EmployeesController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(STORAGE) private readonly storage: Storage,
  ) {}

  @Get('api/v1/employees') @Header('Cache-Control','no-store')
  async employees(@Req() req:FastifyRequest,@Query() query:unknown) {
    requireAdmin(await this.auth.require(req));
    return listEmployees(this.db,parse(employeeQuery,query));
  }


  @Get('api/v1/employees/:id') @Header('Cache-Control','no-store')
  async employee(@Req() req:FastifyRequest,@Param('id') id:string) {
    requireAdmin(await this.auth.require(req));
    return readEmployee(this.db,parse(z.uuid(),id));
  }


  @Get('api/v1/employees/:id/avatar') @Header('Cache-Control','no-store')
  async employeeAvatar(@Req() req:FastifyRequest,@Param('id') id:string,@Res() reply:FastifyReply) {
    requireAdmin(await this.auth.require(req));
    const avatar=await employeeAvatar(this.db,this.storage,parse(z.uuid(),id));
    return reply.type(avatar.type).send(avatar.bytes);
  }


  @Get('api/v1/employee-list-columns') @Header('Cache-Control','no-store')
  async employeeColumns(@Req() req:FastifyRequest) {
    const actor=await this.auth.require(req);
    requireAdmin(actor);
    return readEmployeeColumns(this.db,actor.id);
  }
}
