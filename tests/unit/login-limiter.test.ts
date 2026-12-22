import {expect,it} from 'vitest';
import {LoginLimiter} from '../../apps/server/src/modules/identity/login-limiter.js';

it('limits one peer and resets after the bounded window',()=>{
  const limiter=new LoginLimiter();
  for(let i=0;i<30;i++)expect(limiter.take('peer-a',0)).toBeNull();
  expect(limiter.take('peer-a',0)).toEqual({retryAfter:60,report:true});
  expect(limiter.take('peer-a',59_001)).toEqual({retryAfter:1,report:false});
  expect(limiter.take('peer-b',59_001)).toBeNull();
  expect(limiter.take('peer-a',60_000)).toBeNull();
});

it('limits the aggregate even if peers are distinct',()=>{
  const limiter=new LoginLimiter();
  for(let i=0;i<120;i++)expect(limiter.take('peer-'+i,100)).toBeNull();
  expect(limiter.take('another-peer',100)).toEqual({retryAfter:60,report:true});
  expect(limiter.take('yet-another',60_100)).toBeNull();
});

it('keeps the local Keycloak realm at the Store password minimum with fixed post-logout redirect',async()=>{
  const {readFileSync}=await import('node:fs');
  const realm=JSON.parse(readFileSync(new URL('../../infra/keycloak/mya-local-realm.json',import.meta.url),'utf8'));
  expect(realm.passwordPolicy).toBe('length(15)');
  const web=realm.clients.find((client:{clientId:string})=>client.clientId==='mya-web');
  expect(web.attributes['post.logout.redirect.uris']).toBe('http://localhost:5173/');
  expect(web.attributes['pkce.code.challenge.method']).toBe('S256');
  expect(web.directAccessGrantsEnabled).toBe(false);
});
