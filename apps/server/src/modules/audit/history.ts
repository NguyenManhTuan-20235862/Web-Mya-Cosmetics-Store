import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {permissionLabel} from '../identity/staff-permissions.js';

const day=z.iso.date().refine(s=>!s.startsWith('0000-'));
const many=<T extends z.ZodType>(item:T)=>z.union([item.transform(x=>[x]),z.array(item).max(100)]).optional();
const code=z.string().regex(/^[a-z][a-z0-9_.]{0,99}$/u);
export const auditQuery=z.strictObject({q:z.string().trim().max(100).optional(),from:day.optional(),to:day.optional(),
 actor:many(z.union([z.uuid(),z.literal('system')])),feature:many(code),action:many(code),
 page:z.coerce.number().int().min(1).max(100000).default(1),pageSize:z.enum(['10','20','50','100']).default('20').transform(Number)
}).refine(v=>!v.from||!v.to||v.from<=v.to);
export const auditColumns=['actor','feature','time','detail','action','ip'] as const;
export const auditPreferences=z.strictObject({columns:z.array(z.enum(auditColumns)).min(1).max(6).refine(a=>new Set(a).size===a.length)});
const defaults=['actor','feature','time','detail'] as const;
const secret=/password|passwd|passphrase|otp|token|secret|cookie|authorization|credential|nonce|verifier|api.?key|private.?key|hash|email|phone|address|recipient|holder|bank.?number|account.?number|primaryphone|contact|ipaddress/i;
const safeKey=/^(?:before|after|changes|lines|data|pricingBefore|pricingAfter|pricing|id|[a-zA-Z_]+Id|[a-z_]+_id|code|sku|[a-zA-Z_]+Code|status|state|kind|format|role|action|sourceKind|[a-zA-Z]+Vnd|[a-z_]+_vnd|quantity|quantityBase|factor|unitFactor|[a-zA-Z]*Version|version|count|rowCount|active|enabled|isDefault|[a-zA-Z]+Changed|discount|documentDiscount|lineDiscount|value|amount|gross|net|total|note|reason|name|displayName|description|permissions|added|removed|fields|scope|filters|sellerName|assigneeName|categoryName|barcode|values|columns|from|to|lineCount|skuCount|defaultDelivery|accounted|disposition|offset|due|debt|cash|reversal|entries|debit|credit|receiptCodes|[a-zA-Z]+Ids|minStock|maxStock|weightGrams|startsAt|endsAt|skuSnapshot)$/u;
const safeStringKeys=/^(?:id|[a-zA-Z_]+Id|[a-z_]+_id|code|sku|[a-zA-Z_]+Code|status|state|kind|format|role|action|sourceKind|[a-zA-Z]+Vnd|[a-z_]+_vnd)$/u;
const safeCode=/^(?:[A-Z0-9_-]{1,40}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}|-?[0-9]{1,24})$/u;
// Business text the owner needs to read back: names, reasons and lists of codes. Notes stay masked.
const textKeys=/^(?:before|after|name|displayName|sellerName|assigneeName|categoryName|reason|value|barcode|added|removed|permissions|fields|columns|from|to|scope|format|kind|disposition|defaultDelivery|receiptCodes|startsAt|endsAt|report)$/u;
const contact=/[^\s@]+@[^\s@]+|\+?\d(?:[ .-]?\d){8,}/gu;
// Redact by field and value; contact and account numbers typed inside a text are masked too.
export function sanitizeAudit(value:unknown,key='',depth=0,action=''):unknown{
 if(secret.test(key)||depth>12)return '[Ẩn]';
 if(value===null||typeof value==='boolean'||typeof value==='number')return value;
 if(typeof value==='string'){
  if((safeStringKeys.test(key)||textKeys.test(key))&&safeCode.test(value))return value;
  if(['before','after','value','amount','gross','net','total','quantity','quantityBase','factor','unitFactor','offset','due','debt'].includes(key)&&/^-?[0-9]{1,18}(?:\.[0-9]{1,6})?$/u.test(value))return value;
  if(key==='barcode')return value;
  // Customer names are personal data; the entity ID already identifies the record.
  if(!textKeys.test(key)||(key==='name'&&action.startsWith('customer.')))return '[Ẩn]';
  if(action==='staff.permissions_updated'&&(key==='added'||key==='removed'))return permissionLabel(value);
  return value.replace(contact,'[Ẩn]');
 }
 if(Array.isArray(value))return value.map(v=>sanitizeAudit(v,key,depth+1,action));
 if(typeof value==='object')return Object.fromEntries(Object.entries(value as Record<string,unknown>).filter(([k])=>safeKey.test(k)&&!secret.test(k)).map(([k,v])=>[k,sanitizeAudit(v,k,depth+1,action)]));
 return '[Ẩn]';
}
const rowShape=sql`a.id,a.actor_id as "actorId",coalesce(a.actor_name,u.display_name,'Hệ thống') as actor,a.actor_name is not null as "actorSnapshot",a.action,split_part(a.action,'.',1) as feature,a.created_at as "at",a.entity_id as "entityId",a.details,host(a.ip_address) as "ipAddress"`;
type Row={id:string;actorId:string|null;actor:string;actorSnapshot:boolean;action:string;feature:string;at:Date;entityId:string;details:unknown;ipAddress:string|null};
const fold=(x:unknown)=>sql`lower(translate(normalize(${x}::text,NFD),${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'},'Dd'))`;
export async function listAudit(db:Kysely<Schema>,q:z.infer<typeof auditQuery>){
 const ids=q.actor?.filter(x=>x!=='system')??[],system=q.actor?.includes('system')??false;
 const where=sql`where (${q.from??null}::date is null or a.created_at>=${q.from??null}::date::timestamp at time zone 'Asia/Ho_Chi_Minh')
 and (${q.to??null}::date is null or a.created_at<(${q.to??null}::date+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
 and (${!q.actor?.length} or a.actor_id=any(${ids}::uuid[]) or (${system} and a.actor_id is null))
 and (${!q.feature?.length} or split_part(a.action,'.',1)=any(${q.feature??[]}::text[]))
 and (${!q.action?.length} or a.action=any(${q.action??[]}::text[]))
 and (${!q.q} or strpos(${fold(sql`concat_ws(' ',coalesce(a.actor_name,u.display_name,'Hệ thống'),a.action,a.entity_id,a.details->>'code',a.details->>'sku')`)},${fold(q.q??'')})>0)`;
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  const source=sql`from audit_logs a left join users u on u.id=a.actor_id`;
  const result=await sql<Row>`select ${rowShape} ${source} ${where} order by a.created_at desc,a.id desc limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx);
  const count=await sql<{count:string}>`select count(*)::text as count ${source} ${where}`.execute(trx);
  const actors=await sql<{id:string;name:string;active:boolean}>`select id,display_name as name,active from users order by display_name,id`.execute(trx);
  const actions=await sql<{action:string;feature:string}>`select distinct action,split_part(action,'.',1) feature from audit_logs order by action`.execute(trx);
  return {items:result.rows.map(({details,at,...r})=>({...r,at:at.toISOString(),details:sanitizeAudit(details,'',0,r.action)})),total:Number(count.rows[0]!.count),
    actors:[...actors.rows,{id:'system',name:'Hệ thống',active:true}],actions:actions.rows,page:q.page,pageSize:q.pageSize};
 });
}
export async function readAuditPreferences(db:Kysely<Schema>,actor:string){
 const {rows:[row]}=await sql<{columns:unknown}>`select columns from audit_history_preferences where user_id=${actor}`.execute(db);
 const parsed=auditPreferences.safeParse(row);return parsed.success?parsed.data:{columns:[...defaults]};
}
export async function updateAuditPreferences(db:Kysely<Schema>,actor:string,input:z.infer<typeof auditPreferences>){
 await sql`insert into audit_history_preferences(user_id,columns) values(${actor},${JSON.stringify(input.columns)}::jsonb)
 on conflict(user_id) do update set columns=excluded.columns`.execute(db);
 return input;
}
