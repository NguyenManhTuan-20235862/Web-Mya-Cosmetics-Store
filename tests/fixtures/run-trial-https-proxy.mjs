import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdirSync,writeFileSync,readFileSync,unlinkSync,rmdirSync,existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { request } from 'node:https';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { LoginLimiter } from '../../apps/server/src/modules/identity/login-limiter.ts';

const require=createRequire(resolve('apps/server/package.json'));
const fastify=require('fastify');
const server=fastify({trustProxy:['127.0.0.1']});
const limiter=new LoginLimiter();
server.get('/probe',async(req,reply)=>reply.code(limiter.take(req.ip)?429:200).send({ip:req.ip,peer:req.socket.remoteAddress,forwarded:req.headers['x-forwarded-for']}));
const name='mya160-proxy-'+randomUUID().slice(0,8),dir=resolve('node_modules','.'+name),caddy=resolve(dir,'Caddyfile'),ca=resolve(dir,'root.crt');
mkdirSync(dir);
writeFileSync(caddy,`https://localhost:53160 {
  tls internal
  reverse_proxy host.docker.internal:53161 {
    header_up X-Forwarded-For {http.request.remote.host}
    header_up X-Forwarded-Proto https
    header_up -Forwarded
    header_up -X-Real-IP
  }
}
`);
function docker(args){return spawnSync('docker',args,{windowsHide:true,stdio:'ignore'}).status;}
let started=false;
try{
  await server.listen({port:53161,host:'127.0.0.1'});
  if(docker(['run','--rm','-d','--pull','never','--name',name,'-p','127.0.0.1:53160:53160','--mount','type=bind,source='+caddy+',target=/etc/caddy/Caddyfile,readonly','caddy:2'])!==0)throw Error('Disposable HTTPS proxy failed to start');
  started=true;
  for(let i=0;i<50&&!existsSync(ca);i++){docker(['cp',name+':/data/caddy/pki/authorities/local/root.crt',ca]);if(!existsSync(ca))await sleep(300);}
  if(!existsSync(ca))throw Error('Disposable TLS root not ready');
  const authority=readFileSync(ca);
  const call=(spoof)=>new Promise((ok,bad)=>{
    const req=request({hostname:'127.0.0.1',port:53160,path:'/probe',servername:'localhost',headers:{host:'localhost:53160','x-forwarded-for':spoof},ca:authority,timeout:5000},res=>{
      const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>{try{ok({status:res.statusCode,...JSON.parse(Buffer.concat(chunks).toString())});}catch(e){bad(e);}});
    });req.on('timeout',()=>req.destroy(Error('timeout')));req.on('error',bad);req.end();
  });
  let first;
  for(let i=1;i<=31;i++){
    const spoof='198.51.100.'+i;let r;
    for(let attempt=0;attempt<20&&!r;attempt++){try{r=await call(spoof);}catch(error){if(i!==1||attempt===19)throw error;await sleep(500);}}
    first??=r.ip;
    assert.equal(r.ip,first);assert.notEqual(r.forwarded,spoof);assert.equal(r.ip,r.forwarded);
    assert.equal(r.status,i===31?429:200);
  }
  console.log('Real Caddy HTTPS (verified CA) + Fastify: 31 forged XFF requests shared one IP; 31st rate-limited');
}finally{
  if(started)docker(['rm','-f',name]);await server.close();
  for(const file of [caddy,ca])if(existsSync(file))unlinkSync(file);rmdirSync(dir);
}
