import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { ArgumentsHost, Catch, HttpException, Module, type ExceptionFilter } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import cookie from '@fastify/cookie';
import type { FastifyReply } from 'fastify';
import pino, { type DestinationStream } from 'pino';
import type { Kysely } from 'kysely';
import { APP_ORIGIN, AUTH, BUSINESS_STATUS_WRITES, DB, GROUP_EDITS, LOCAL_BOOKING_POS, ENABLED_MODULES, STOCKTAKE_ENABLED, REPORTS_ENABLED, TRIAL_MODE, FIXTURE_SAMPLE, ORIGIN_AUTH, ORIGIN_ENABLED, STAFF_PROVIDER, STORAGE } from './tokens.js';
import { controllers } from './controller.js';
import {EXPORT_SECURITY_ENV} from './controllers/export-security.controller.js';
import { storeLogoPath, storeLogoTypes } from '../modules/store-profile/store-logo.js';
import { employeeAvatarRoute } from '../modules/identity/employee-avatar.js';
import {customerPhotoRoute} from '../modules/parties/customer-photo.js';
import { imageLimit } from '../platform/image-validation.js';
import { keycloakStaffProvider } from '../modules/identity/staff-provider.js';
import { OriginAuth } from '../modules/origin-integration/auth.js';
import { Auth } from '../modules/identity/session.js';
import { AuditClientIpPlugin, withAuditClientIp } from '../modules/audit/http-ip.js';
import { enabledModules, originModuleEnabled, type Config } from '../platform/config.js';
import { moduleGuard } from './module-guard.js';
import type { Schema } from '../platform/db.js';
import { Problem } from '../platform/problem.js';
import { Storage } from '../platform/storage.js';

export async function createApp(env: Config, db: Kysely<Schema>, storage: Storage, requestLogDestination?: DestinationStream) {
  const dbUrl = new URL(env.DATABASE_URL);
  // Sample reports are fixture-only; this switch never enables any module.
  const fixtureSample = env.LOCAL_POS_FIXTURE === '1' && env.NODE_ENV === 'test' &&
    dbUrl.hostname === '127.0.0.1' && dbUrl.pathname.endsWith('_test');
  const modules = enabledModules(env);
  const sales = modules.includes('sales');
  const log = requestLogDestination ? pino({ level: env.PINO_LEVEL }, requestLogDestination) : pino({ level: env.PINO_LEVEL });
  const requestDb = db.withPlugin(new AuditClientIpPlugin());
  const originAuth = new OriginAuth(requestDb, env);
  @Catch()
  class ProblemFilter implements ExceptionFilter {
    catch(error: unknown, host: ArgumentsHost) {
      const reply = host.switchToHttp().getResponse<FastifyReply>();
      const problem = error instanceof Problem ? error
        : error instanceof Error && 'code' in error && error.code === 'P1783'
          ? new Problem(409, 'PERIOD_LOCKED', 'Giao dịch thuộc kỳ đã khóa sổ. Không được sửa hoặc hủy chứng từ.')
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
    providers: [{provide:EXPORT_SECURITY_ENV,useValue:env},{ provide: DB, useValue: requestDb }, { provide: AUTH, useValue: new Auth(requestDb, env, log) }, { provide: STORAGE, useValue: storage },
      { provide: ORIGIN_AUTH, useValue: originAuth }, { provide: ORIGIN_ENABLED, useValue: originModuleEnabled(env) }, { provide: STAFF_PROVIDER, useValue: keycloakStaffProvider(env) }, { provide: APP_ORIGIN, useValue: env.APP_ORIGIN },
      { provide: APP_GUARD, useValue: moduleGuard(modules) },
      { provide: ENABLED_MODULES, useValue: modules },
      { provide: TRIAL_MODE, useValue: env.TRIAL_MODE === '1' },
      { provide: FIXTURE_SAMPLE, useValue: fixtureSample },
      { provide: LOCAL_BOOKING_POS, useValue: sales },
      { provide: STOCKTAKE_ENABLED, useValue: modules.includes('stocktake') },
      { provide: REPORTS_ENABLED, useValue: modules.includes('reports') },
      { provide: GROUP_EDITS, useValue: modules.includes('goods') },
      { provide: BUSINESS_STATUS_WRITES, useValue: modules.includes('goods') }],
  })
  class RuntimeModule {}

  const adapter = new FastifyAdapter({ trustProxy: env.TRUSTED_PROXY_IPS ? env.TRUSTED_PROXY_IPS.split(',').map(ip=>ip.trim()) : false, bodyLimit: 256 * 1024, requestTimeout: 15000, requestIdHeader: false,
    genReqId: (request: IncomingMessage) => {
      const supplied = request.headers['x-request-id'];
      return typeof supplied === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(supplied)
        ? supplied.toLowerCase() : randomUUID();
    },
  });
  const app = await NestFactory.create<NestFastifyApplication>(RuntimeModule, adapter, { logger: ['error', 'warn'] });
  await app.register(cookie);
  adapter.getInstance().addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: imageLimit },
    (request, body, done) => {
      if (request.method !== 'POST' || request.url !== '/api/v1/product-image-uploads') {
        done(new Problem(415, 'UNSUPPORTED_MEDIA_TYPE', 'Định dạng nội dung không được hỗ trợ'));
      } else done(null, body);
    });
  const http = adapter.getInstance();
  http.addHook('onRequest',(request,_reply,done)=>withAuditClientIp(request.ip,request.raw.socket.remoteAddress,done));
  http.addHook('onResponse', async (request, reply) => {
    const principal = originAuth.authenticatedPrincipal(request);
    // Never log the raw URL, query, parameters, request body, IP, cookies or tokens.
    // Fastify's route template is fixed at registration; unmatched routes use a constant label.
    log.info({ requestId: request.id, method: request.method, route: request.routeOptions.url ?? 'unmatched',
      status: reply.statusCode, durationMs: Number(reply.elapsedTime.toFixed(2)), ...(principal ?? {}) }, 'HTTP request completed');
  });
  http.addHook('onRoute', route => {
    if (route.method === 'PUT' && [storeLogoPath,employeeAvatarRoute,customerPhotoRoute].includes(route.url)) route.bodyLimit = imageLimit;
    if(route.method==='POST' && /^\/api\/v1\/(customers|suppliers)\/import\/(preview|commit)$/u.test(route.url))route.bodyLimit=4*1024*1024;
  });
  http.addContentTypeParser([...storeLogoTypes], { parseAs: 'buffer' }, (request, body, done) => {
    if (request.method !== 'PUT' || ![storeLogoPath,employeeAvatarRoute,customerPhotoRoute].includes(request.routeOptions.url ?? '')) {
      done(new Problem(415, 'UNSUPPORTED_MEDIA_TYPE', 'Định dạng nội dung không được hỗ trợ'));
    } else done(null, body);
  });
  http.addHook('onSend', async (_request, reply, payload) => {
    reply.header('cache-control', _request.routeOptions.url===customerPhotoRoute?'private, no-store':'no-store').header('x-content-type-options', 'nosniff')
      .header('referrer-policy', 'no-referrer').header('x-robots-tag', 'noindex, nofollow');
    return payload;
  });
  app.useGlobalFilters(new ProblemFilter());
  return app;
}
