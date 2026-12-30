import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import type { Config } from '../../apps/server/src/platform/config.js';

test('every completed request has one safe route-template log; no URL/query, headers, body or CORS', async () => {
  const config: Config = { NODE_ENV:'test', ENABLED_MODULES:'goods', APP_ORIGIN:'https://shop.example.invalid',
    API_HOST:'127.0.0.1', PORT:3000, DATABASE_URL:'postgresql://fixture@127.0.0.1/unused_test',
    OIDC_ISSUER:'https://identity.example.invalid', OIDC_CLIENT_ID:'fixture', OIDC_CLIENT_SECRET:'fixture-only',
    S3_REGION:'us-east-1', S3_BUCKET:'unused', PINO_LEVEL:'info', WORKER_CONCURRENCY:1 };
  const db=makeDb(config.DATABASE_URL), storage=new Storage(config), lines:string[]=[];
  const app=await createApp(config,db,storage,{write(line){lines.push(line);}});
  try {
    await app.init();
    const http=app.getHttpAdapter().getInstance();
    const headers={origin:'https://untrusted.invalid',cookie:'unrelated=private-cookie-marker',authorization:'Bearer private-token-marker',
      'x-request-id':'private-request-marker'};
    const live=await http.inject({method:'GET',url:'/health/live?private-query-marker',headers});
    expect(live.statusCode).toBe(200);
    const denied=await http.inject({method:'GET',url:'/api/v1/products/private-path-marker/notes?q=private-query-marker',headers});
    expect(denied.statusCode).toBe(401);
    const write=await http.inject({method:'POST',url:'/api/v1/products',headers,payload:{name:'private-body-marker'}});
    expect(write.statusCode).toBe(403);
    const notFound=await http.inject({method:'GET',url:'/private-unmatched-marker?private-query-marker',headers});
    expect(notFound.statusCode).toBe(404);
    const preflight=await http.inject({method:'OPTIONS',url:'/api/v1/products',headers:{...headers,'access-control-request-method':'POST'}});
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
    expect(live.headers['access-control-allow-origin']).toBeUndefined();
    const completed=lines.map(line=>JSON.parse(line)).filter(row=>row.msg==='HTTP request completed');
    expect(completed).toHaveLength(5);
    expect(completed.map(row=>[row.method,row.status])).toEqual([['GET',200],['GET',401],['POST',403],['GET',404],['OPTIONS',preflight.statusCode]]);
    expect(completed[0].route).toBe('/health/live');
    expect(completed[1].route).toBe('/api/v1/products/:id/notes');
    expect(completed[2].route).toBe('/api/v1/products');
    expect(completed[3].route).toBe('unmatched');
    for(const row of completed){
      expect(row.requestId).toMatch(/^[0-9a-f-]{36}$/u);
      expect(row.durationMs).toBeGreaterThanOrEqual(0);
    }
    expect(lines.join('')).not.toContain('private-');
    expect(lines.join('')).not.toContain('https://untrusted.invalid');
  } finally { await app.close(); storage.destroy(); await db.destroy(); }
},20_000);

test('Store proxy and web image apply the same restrictive policy; same-origin PDF embedding remains possible', () => {
  const files=['infra/docker/web-nginx.conf','infra/trial/Caddyfile','infra/staging/Caddyfile'];
  const policies=files.map(file=>readFileSync(file,'utf8').match(/Content-Security-Policy "([^"]+)"/u)?.[1]);
  expect(policies[0]).toBeDefined();
  expect(new Set(policies).size).toBe(1);
  expect(policies[0]).toContain("frame-ancestors 'self'");
  expect(policies[0]).toContain("frame-src 'self' blob:");
  expect(policies[0]).toContain("script-src 'self'");
  expect(policies[0]).not.toContain('unsafe-eval');
  expect(policies[0]).toContain("object-src 'none'");
  for(const file of files)expect(readFileSync(file,'utf8')).toContain('X-Frame-Options SAMEORIGIN');
});

test('Tailscale Funnel overlay stays on loopback and only its two listeners trust a forwarded visitor address', () => {
  const overlay=readFileSync('infra/trial/compose.funnel.yaml','utf8'), caddy=readFileSync('infra/trial/Caddyfile','utf8');
  const site=readFileSync('infra/trial/funnel.caddy','utf8');
  expect(overlay.match(/^\s+- "[^"]*:\d+"$/gmu)?.map(line=>line.trim())).toEqual(['- "127.0.0.1:53161:8080"','- "127.0.0.1:53162:8081"']);
  expect(overlay).toContain('ports: !override');
  expect([...caddy.matchAll(/servers (\S+) \{\s+trusted_proxies static ([^\r\n]+)/gu)].map(m=>[m[1],m[2]]))
    .toEqual([[':8080','172.31.60.1 172.31.60.128'],[':8081','172.31.60.1 172.31.60.128']]);
  expect(caddy.match(/trusted_proxies/gu)).toHaveLength(2);
  expect(site.match(/^http:\/\/\S+/gmu)).toEqual(['http://{$TRIAL_STORE_DOMAIN}:8080','http://{$TRIAL_STORE_DOMAIN}:8081']);
  expect(site).not.toContain('reverse_proxy');
});
