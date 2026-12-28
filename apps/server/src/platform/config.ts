import { isIP } from 'node:net';
import { z } from 'zod';

const url = z.url();
const envSchema = z.object({
  ENABLED_MODULES: z.string().optional(),
  TRIAL_MODE: z.literal('1').optional(),
  TRUSTED_PROXY_IPS: z.string().optional().refine(value => !value || value.split(',').every(ip => isIP(ip.trim()) !== 0), 'Use explicit proxy IP addresses, never wildcards or a CIDR'),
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
  OIDC_NATIVE_SSO:z.literal('1').optional(),
  EXPORT_REAUTH_CLIENT_ID:z.string().min(1).optional(),
  EXPORT_REAUTH_CLIENT_SECRET:z.string().min(1).optional(),
  EXPORT_EVENTS_CLIENT_ID:z.string().min(1).optional(),
  EXPORT_EVENTS_CLIENT_SECRET:z.string().min(1).optional(),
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
  enabledModules(env);
  if (new URL(env.APP_ORIGIN).origin !== env.APP_ORIGIN) throw new Error('APP_ORIGIN must be an origin without a trailing slash');
  if (env.NODE_ENV === 'production') {
    if (!env.APP_ORIGIN.startsWith('https://') || !env.OIDC_ISSUER.startsWith('https://'))
      throw new Error('Production APP_ORIGIN and OIDC_ISSUER must use HTTPS');
    if (env.OIDC_CLIENT_SECRET === 'mya-oidc-local-only')
      throw new Error('Production needs a distinct OIDC client secret');
  }
  if (Boolean(env.STAFF_CLIENT_ID) !== Boolean(env.STAFF_CLIENT_SECRET) ||
      env.STAFF_CLIENT_ID === env.OIDC_CLIENT_ID) throw new Error('Use a separate staff management client and secret');
  const exportKeys=[env.EXPORT_REAUTH_CLIENT_ID,env.EXPORT_REAUTH_CLIENT_SECRET,env.EXPORT_EVENTS_CLIENT_ID,env.EXPORT_EVENTS_CLIENT_SECRET];
  if(exportKeys.some(Boolean)&&(!exportKeys.every(Boolean)||new Set([env.OIDC_CLIENT_ID,env.EXPORT_REAUTH_CLIENT_ID,env.EXPORT_EVENTS_CLIENT_ID,...(env.STAFF_CLIENT_ID?[env.STAFF_CLIENT_ID]:[])]).size!==3+(env.STAFF_CLIENT_ID?1:0))) throw new Error('Use separate export reauth and events clients and secrets');
  if (Boolean(env.S3_ACCESS_KEY) !== Boolean(env.S3_SECRET_KEY)) throw new Error('Set both S3 credential fields or neither');
  return env;
}

export type Config = ReturnType<typeof config>;
export const moduleNames = ['goods','stocktake','sales','reports','origin'] as const;
export type ModuleName = typeof moduleNames[number];

export function enabledModules(env: Config): ModuleName[] {
  const names = env.ENABLED_MODULES === undefined || env.ENABLED_MODULES === '' ? [] : env.ENABLED_MODULES.split(',');
  if (names.some(name => !(moduleNames as readonly string[]).includes(name)) || new Set(names).size !== names.length)
    throw new Error('ENABLED_MODULES must be a comma-separated list of unique known module names');
  return moduleNames.filter(name => names.includes(name));
}
export function originModuleEnabled(env: Config) {
  return enabledModules(env).includes('origin') && env.ORIGIN_INTEGRATION_ENABLED === '1';
}
