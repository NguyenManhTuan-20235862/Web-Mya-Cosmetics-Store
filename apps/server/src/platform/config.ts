import { z } from 'zod';

const url = z.url();
const envSchema = z.object({
  ORIGIN_INTEGRATION_ENABLED: z.literal('1').optional(),
  LOCAL_POS_FIXTURE: z.literal('1').optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ORIGIN: url.default('http://localhost:5173'),
  API_HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: url,
  OIDC_ISSUER: url,
  STAFF_CLIENT_ID: z.string().min(1).optional(),
  STAFF_CLIENT_SECRET: z.string().min(1).optional(),
  OIDC_CLIENT_ID: z.string().min(1),
  OIDC_CLIENT_SECRET: z.string().min(1),
  S3_ENDPOINT: url.optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  PINO_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),
});

export function databaseUrl() {
  const value = process.env.DATABASE_URL;
  if (!value || !/^postgres(?:ql)?:\/\//.test(value)) throw new Error('Set DATABASE_URL to a PostgreSQL connection URL');
  return value;
}

export function config() {
  const env = envSchema.parse(process.env);
  if (new URL(env.APP_ORIGIN).origin !== env.APP_ORIGIN) throw new Error('APP_ORIGIN must be an origin without a trailing slash');
  if (env.NODE_ENV === 'production') {
    if (!env.APP_ORIGIN.startsWith('https://') || !env.OIDC_ISSUER.startsWith('https://'))
      throw new Error('Production APP_ORIGIN and OIDC_ISSUER must use HTTPS');
    if (env.OIDC_CLIENT_SECRET === 'mya-oidc-local-only')
      throw new Error('Production needs a distinct OIDC client secret');
  }
  if (Boolean(env.STAFF_CLIENT_ID) !== Boolean(env.STAFF_CLIENT_SECRET) ||
      env.STAFF_CLIENT_ID === env.OIDC_CLIENT_ID) throw new Error('Use a separate staff management client and secret');
  if (Boolean(env.S3_ACCESS_KEY) !== Boolean(env.S3_SECRET_KEY)) throw new Error('Set both S3 credential fields or neither');
  return env;
}

export type Config = ReturnType<typeof config>;
