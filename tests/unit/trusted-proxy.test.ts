import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { afterEach,expect,it } from 'vitest';
import { LoginLimiter } from '../../apps/server/src/modules/identity/login-limiter.js';
const require=createRequire(resolve('apps/server/package.json'));
const fastify=require('fastify') as typeof import('../../apps/server/node_modules/fastify/fastify.js').default;
let server:ReturnType<typeof fastify>|undefined;
afterEach(async()=>{await server?.close();server=undefined;});
it('direct caller spoofed forwarded chain does not bypass login throttling',async()=>{
  server=fastify({trustProxy:['172.30.60.2']});
  const limiter=new LoginLimiter();
  server.get('/probe',async(req,reply)=>{const limited=limiter.take(req.ip);return reply.code(limited?429:200).send({ip:req.ip});});
  for(let i=1;i<=31;i++){
    const result=await server.inject({url:'/probe',remoteAddress:'192.0.2.44',headers:{'x-forwarded-for':'198.51.100.'+i}});
    expect(result.json().ip).toBe('192.0.2.44');expect(result.statusCode).toBe(i===31?429:200);
  }
});
it('trusted proxy resolves closest nonproxy peer, not injected leftmost values',async()=>{
  server=fastify({trustProxy:['172.30.60.2']});
  server.get('/probe',async req=>({ip:req.ip}));
  const result=await server.inject({url:'/probe',remoteAddress:'172.30.60.2',headers:{'x-forwarded-for':'198.51.100.1, 192.0.2.88'}});
  expect(result.json().ip).toBe('192.0.2.88');
  expect((await server.inject({url:'/probe',remoteAddress:'172.30.60.3',headers:{'x-forwarded-for':'192.0.2.88'}})).json().ip).toBe('172.30.60.3');
});
