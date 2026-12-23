import {z} from 'zod';
import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {issueOriginCursor,readOriginCursor} from './cursors.js';
import {validateOriginEventProjection} from './outbox.js';

export const originEventQuery=z.strictObject({cursor:z.string().min(1).max(2048).optional(),limit:z.coerce.number().int().min(1).max(500).optional()});
export async function readOriginEvents(db:Kysely<Schema>,clientId:string,input:z.infer<typeof originEventQuery>){
 return db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
  const settings=await trx.selectFrom('origin_integration_settings').select(['version','enabled']).where('singleton','=',true).executeTakeFirstOrThrow();
  if(!settings.enabled)throw new Problem(503,'STORE_UNAVAILABLE','Origin integration is disabled');
  const state=await trx.selectFrom('origin_relay_state').select('high_watermark').where('singleton','=',true).executeTakeFirstOrThrow();
  const cursor=input.cursor?await readOriginCursor(trx,input.cursor,clientId,'events',settings.version):null;
  const upper=cursor?.upper??state.high_watermark,limit=cursor?.limit??input.limit??500;
  if(input.limit!==undefined&&cursor&&input.limit!==cursor.limit)throw new Problem(410,'RESYNC_REQUIRED','Origin cursor parameters changed');
  const {rows:[retained]}=await sql<{first:string|null}>`select min(sequence)::text first from origin_outbox where sequence is not null`.execute(trx);
  const through=retained?.first===null||retained?.first===undefined?BigInt(state.high_watermark):BigInt(retained.first)-1n;
  const position=cursor?.position??String(through);
  if(BigInt(position)<through||BigInt(upper)>BigInt(state.high_watermark)||BigInt(position)>BigInt(upper))
    throw new Problem(410,'RESYNC_REQUIRED','Origin event history is no longer retained');
  const rows=await trx.selectFrom('origin_outbox').selectAll().where('sequence','>',position).where('sequence','<=',upper)
    .where(eb=>eb.or([eb('client_id','is',null),eb('client_id','=',clientId)])).orderBy('sequence').limit(limit+1).execute();
  const hasMore=rows.length>limit,page=rows.slice(0,limit);
  const nextPosition=hasMore?page.at(-1)!.sequence!:upper;
  const nextCursor=await issueOriginCursor(trx,{clientId,kind:'events',settingsVersion:settings.version,position:nextPosition,upper:hasMore?upper:null,limit});
  const events=page.map(row=>({schemaVersion:1 as const,eventId:row.event_id,sequence:row.sequence!,type:row.event_type,
    aggregateId:row.aggregate_id,version:row.version,occurredAt:row.occurred_at.toISOString(),reason:row.reason,
    projection:validateOriginEventProjection(row)}));
  return {items:events,nextCursor,hasMore,highWatermark:upper};
 });
}
// Delete only the published contiguous prefix; pending rows are never pruned.
export async function cleanupOriginEvents(db:Kysely<Schema>,at=new Date(),limit=1000){
 return db.transaction().execute(async trx=>{
  await trx.selectFrom('origin_relay_state').select('high_watermark').where('singleton','=',true).forUpdate().executeTakeFirstOrThrow();
  const cutoff=at.getTime()-30*86_400_000;
  const rows=await trx.selectFrom('origin_outbox').select(['event_id','published_at']).where('sequence','is not',null).orderBy('sequence').limit(limit).execute();
  const ids:string[]=[];
  for(const row of rows){if(!row.published_at||row.published_at.getTime()>=cutoff)break;ids.push(row.event_id);}
  if(ids.length)await trx.deleteFrom('origin_outbox').where('event_id','in',ids).execute();
  return ids.length;
 });
}
