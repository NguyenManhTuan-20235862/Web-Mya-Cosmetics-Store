import 'reflect-metadata';
import { ArgumentsHost, Catch, Module, type ExceptionFilter } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import cookie from '@fastify/cookie';
import type { FastifyReply } from 'fastify';
import pino from 'pino';
import type { Kysely } from 'kysely';
import { AUTH, DB, HttpController, STORAGE } from './controller.js';
import { Auth } from '../modules/identity/session.js';
import type { Config } from '../platform/config.js';
import type { Schema } from '../platform/db.js';
import { Problem } from '../platform/problem.js';
import { Storage } from '../platform/storage.js';

export async function createApp(env: Config, db: Kysely<Schema>, storage: Storage) {
  const log = pino({ level: env.PINO_LEVEL });
  @Catch()
  class ProblemFilter implements ExceptionFilter {
    catch(error: unknown, host: ArgumentsHost) {
      const reply = host.switchToHttp().getResponse<FastifyReply>();
      const problem = error instanceof Problem ? error : new Problem(500, 'INTERNAL_ERROR', 'Lỗi hệ thống');
      if (!(error instanceof Problem)) log.error({ requestId: reply.request.id, errorType: error instanceof Error ? error.name : 'Unknown' }, 'Request failed');
      return reply.code(problem.status).type('application/problem+json').send({
        status: problem.status, code: problem.code, detail: problem.message, requestId: reply.request.id,
      });
    }
  }

  @Module({
    controllers: [HttpController],
    providers: [{ provide: DB, useValue: db }, { provide: AUTH, useValue: new Auth(db, env) }, { provide: STORAGE, useValue: storage }],
  })
  class RuntimeModule {}

  const adapter = new FastifyAdapter({ bodyLimit: 256 * 1024, requestTimeout: 15000 });
  const app = await NestFactory.create<NestFastifyApplication>(RuntimeModule, adapter, { logger: ['error', 'warn'] });
  await app.register(cookie);
  adapter.getInstance().addHook('onSend', async (_request, reply, payload) => {
    reply.header('cache-control', 'no-store').header('x-content-type-options', 'nosniff')
      .header('referrer-policy', 'no-referrer').header('x-robots-tag', 'noindex, nofollow');
    return payload;
  });
  app.useGlobalFilters(new ProblemFilter());
  return app;
}
