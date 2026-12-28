import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {expect,it} from 'vitest';

type Entry={controller:string;endpoint:string;kind:'existing'|'new-event'|'booking-exception'|'read-only'|'personal'|'master-data';reason:string};
const base=fileURLToPath(new URL('../../apps/server/src/bootstrap/controllers/',import.meta.url));
const inventory=JSON.parse(readFileSync(new URL('../fixtures/period-lock-routes.json',import.meta.url),'utf8')) as Entry[];
it('178.3 classifies each existing write route, including the 176 booking and 177 voucher-accounting routes',()=>{
 const baseline=new Set(inventory.map(row=>row.controller));
 const actual:string[]=[];
 const securityOnly=new Set(['POST /api/v1/reauth','POST /api/v1/reauth/status','PUT /api/v1/security/staff-mfa','POST /api/v1/users/:id/reset-mfa','POST /api/v1/users/:id/logout-everywhere']);
 // Security-only controllers added in 178.1/.2/.4/.5/.6 are outside this business-registry scope.
 for(const name of readdirSync(base).filter(name=>baseline.has(name))){
  const content=readFileSync(join(base,name),'utf8');
  const prefix=content.match(/@Controller\(['"]([^'"]+)['"]\)/u)?.[1]??'';
  for(const match of content.matchAll(/@(Post|Patch|Put|Delete)\(['"]([^'"]+)['"]\)/gu)){
   const endpoint=match[1]!.toUpperCase()+' /'+[prefix,match[2]].filter(Boolean).join('/');
   if(!securityOnly.has(endpoint))actual.push(endpoint);
  }
 }
 expect(new Set(inventory.map(row=>row.endpoint)).size).toBe(inventory.length);
 expect(actual.sort()).toEqual(inventory.map(row=>row.endpoint).sort());
 expect(inventory.every(row=>row.reason.length>0)).toBe(true);
 const find=(endpoint:string)=>inventory.find(row=>row.endpoint===endpoint)?.kind;
 expect(find('PATCH /api/v1/cashbook/vouchers/:id/accounting')).toBe('existing');
 expect(find('POST /api/v1/bookings/merge')).toBe('booking-exception');
 expect(find('PATCH /api/v1/bookings/:id/booked-date')).toBe('booking-exception');
 expect(find('POST /api/v1/pos/checkout')).toBe('new-event');
 expect(find('POST /api/v1/customers/:id/debt/receipts')).toBe('new-event');
 expect(find('POST /api/v1/cashbook/vouchers/export')).toBe('read-only');
});