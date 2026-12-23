import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
export type OriginCursorKind='snapshot'|'catalog'|'events';
export type OriginCursor={clientId:string;kind:OriginCursorKind;settingsVersion:string;position:string;upper?:string|null;snapshotId?:string|null;lastId?:string|null;limit:number};
export const resync=()=>new Problem(410,'RESYNC_REQUIRED','Catalog or event cursor expired or does not match; take a fresh snapshot.');
export async function issueOriginCursor(trx:Kysely<Schema>,c:OriginCursor){
 const {rows:[row]}=await sql<{token:string}>`insert into origin_read_cursors(client_id,kind,settings_version,position,upper_bound,snapshot_id,last_id,page_limit,expires_at)
 values(${c.clientId},${c.kind},${c.settingsVersion},${c.position},${c.upper??null},${c.snapshotId??null},${c.lastId??null},${c.limit},clock_timestamp()+case when ${c.kind}='snapshot' then interval '10 minutes' else interval '30 days' end)
 on conflict(client_id,kind,settings_version,position,upper_bound,snapshot_id,last_id,page_limit) do update set expires_at=case when origin_read_cursors.expires_at>clock_timestamp() then origin_read_cursors.expires_at else excluded.expires_at end,
 token=case when origin_read_cursors.expires_at>clock_timestamp() then origin_read_cursors.token else gen_random_uuid() end returning token::text`.execute(trx);return row!.token;
}
export async function readOriginCursor(trx:Kysely<Schema>,token:string,clientId:string,kind:OriginCursorKind,settingsVersion:string):Promise<OriginCursor>{
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(token))throw resync();
 const {rows:[row]}=await sql<OriginCursor>`select client_id as "clientId",kind,settings_version::text as "settingsVersion",position::text,upper_bound::text as "upper",snapshot_id as "snapshotId",last_id as "lastId",page_limit as "limit" from origin_read_cursors where token=${token} and client_id=${clientId} and kind=${kind} and settings_version=${settingsVersion} and expires_at>clock_timestamp()`.execute(trx);
 if(!row)throw resync();return row;
}
