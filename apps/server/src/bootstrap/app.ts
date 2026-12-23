import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ArgumentsHost, Catch, HttpException, Module, type ExceptionFilter } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import cookie from '@fastify/cookie';
import type { FastifyReply } from 'fastify';
import pino from 'pino';
import type { Kysely } from 'kysely';
import { APP_ORIGIN, AUTH, BUSINESS_STATUS_WRITES, DB, GROUP_EDITS, LOCAL_BOOKING_POS, STAFF_PROVIDER, STORAGE } from './tokens.js';
import { controllers } from './controller.js';
import { storeLogoPath, storeLogoTypes } from '../modules/store-profile/store-logo.js';
import { employeeAvatarRoute } from '../modules/identity/employee-avatar.js';
import { imageLimit } from '../platform/image-validation.js';
import { keycloakStaffProvider } from '../modules/identity/staff-provider.js';
import { OriginAuth, type OriginScope } from '../modules/origin-integration/auth.js';
import { Auth } from '../modules/identity/session.js';
import type { Config } from '../platform/config.js';
import type { Schema } from '../platform/db.js';
import { Problem } from '../platform/problem.js';
import { Storage } from '../platform/storage.js';

export async function createApp(env: Config, db: Kysely<Schema>, storage: Storage) {
  const dbUrl = new URL(env.DATABASE_URL);
  // Fixture-only write surface: even a development or production DB with a test server cannot enable it.
  const localBookingPos = env.LOCAL_POS_FIXTURE === '1' && env.NODE_ENV === 'test' &&
    dbUrl.hostname === '127.0.0.1' && dbUrl.pathname.endsWith('_test');
  const log = pino({ level: env.PINO_LEVEL });
  @Catch()
  class ProblemFilter implements ExceptionFilter {
    catch(error: unknown, host: ArgumentsHost) {
      const reply = host.switchToHttp().getResponse<FastifyReply>();
      const problem = error instanceof Problem ? error
        : (error instanceof HttpException && error.getStatus() === 413)
          || (error instanceof Error && 'statusCode' in error && error.statusCode === 413)
          ? new Problem(413, 'BODY_TOO_LARGE', 'Tệp hoặc nội dung gửi lên quá lớn')
          : (error instanceof HttpException && error.getStatus() === 415)
            || (error instanceof Error && 'statusCode' in error && error.statusCode === 415)
            ? new Problem(415, 'UNSUPPORTED_MEDIA_TYPE', 'Định dạng nội dung không được hỗ trợ')
            : error instanceof HttpException && error.getStatus() === 404
              ? new Problem(404, 'NOT_FOUND', 'Không tìm thấy đường dẫn')
              : new Problem(500, 'INTERNAL_ERROR', 'Lỗi hệ thống');
      if (problem.status >= 500 && !(error instanceof Problem)) log.error({ requestId: reply.request.id, errorType: error instanceof Error ? error.name : 'Unknown' }, 'Request failed');
      return reply.code(problem.status).type('application/problem+json').send({
        status: problem.status, code: problem.code, detail: problem.message, requestId: reply.request.id,
      });
    }
  }

  @Module({
    controllers,
    providers: [{ provide: DB, useValue: db }, { provide: AUTH, useValue: new Auth(db, env, log) }, { provide: STORAGE, useValue: storage },
      { provide: STAFF_PROVIDER, useValue: keycloakStaffProvider(env) }, { provide: APP_ORIGIN, useValue: env.APP_ORIGIN },
      { provide: LOCAL_BOOKING_POS, useValue: localBookingPos },
      { provide: GROUP_EDITS, useValue: env.NODE_ENV !== 'production' },
      { provide: BUSINESS_STATUS_WRITES, useValue: env.NODE_ENV !== 'production' }],
  })
  class RuntimeModule {}

  const adapter = new FastifyAdapter({ bodyLimit: 256 * 1024, requestTimeout: 15000 });
  const app = await NestFactory.create<NestFastifyApplication>(RuntimeModule, adapter, { logger: ['error', 'warn'] });
  await app.register(cookie);
  adapter.getInstance().addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: imageLimit },
    (request, body, done) => {
      if (request.method !== 'POST' || request.url !== '/api/v1/product-image-uploads') {
        done(new Problem(415, 'UNSUPPORTED_MEDIA_TYPE', 'Định dạng nội dung không được hỗ trợ'));
      } else done(null, body);
    });
  const http = adapter.getInstance();
  const originAuth = new OriginAuth(db, env);
  // Reserve the machine-only namespace; business controllers are implemented in 157.
  http.addHook('onRequest', async (request, reply) => {
    const path=request.url.split('?')[0]!;
    const prefix='/api/v1/integration/origin';
    if(!path.startsWith(prefix+'/'))return;
    const relative=path.slice(prefix.length);
    const supplied=request.headers['x-request-id'];
    const requestId=typeof supplied==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(supplied)?supplied:randomUUID();
    const scope:OriginScope=relative==='/events'?'events.read':relative==='/reconciliation'?'reconcile.read':
      relative.startsWith('/orders')?(request.method==='GET'?'orders.read':'orders.write'):'catalog.read';
    try {
      const principal=await originAuth.requireOriginIntegration(request,reply,scope);
      log.info({requestId,clientId:principal.clientId,actorId:principal.actorId,scope,code:'STORE_UNAVAILABLE'},'Origin machine request authenticated');
    }
    catch(error) {
      const problem=error instanceof Problem?error:new Problem(503,'STORE_UNAVAILABLE','Integration unavailable');
      return reply.code(problem.status).type('application/problem+json').send({status:problem.status,code:problem.code,detail:problem.message,requestId});
    }
    // Authorized requests still get no business data until 157.
    return reply.code(503).type('application/problem+json').send({status:503,code:'STORE_UNAVAILABLE',detail:'Origin endpoints are not active yet',requestId});
  });
  http.addHook('onRoute', route => {
    if (route.method === 'PUT' && [storeLogoPath,employeeAvatarRoute].includes(route.url)) route.bodyLimit = imageLimit;
  });
  http.addContentTypeParser([...storeLogoTypes], { parseAs: 'buffer' }, (request, body, done) => {
    if (request.method !== 'PUT' || ![storeLogoPath,employeeAvatarRoute].includes(request.routeOptions.url ?? '')) {
      done(new Problem(415, 'UNSUPPORTED_MEDIA_TYPE', 'Định dạng nội dung không được hỗ trợ'));
    } else done(null, body);
  });
  http.addHook('onSend', async (_request, reply, payload) => {
    reply.header('cache-control', 'no-store').header('x-content-type-options', 'nosniff')
      .header('referrer-policy', 'no-referrer').header('x-robots-tag', 'noindex, nofollow');
    return payload;
  });
  app.useGlobalFilters(new ProblemFilter());
  return app;
}
