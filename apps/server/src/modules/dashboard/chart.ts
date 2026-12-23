
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import {Problem} from '../../platform/problem.js';
import type {Schema} from '../../platform/db.js';
import {dayStart,salesEvents,shiftDay,vnDay} from './revenue.js';

export const periods=['TODAY','YESTERDAY','LAST_7_DAYS','THIS_MONTH','LAST_MONTH'] as const;
export const groups=['day','hour','weekday'] as const;
export const chartQuery=z.object({period:z.enum(periods).default('THIS_MONTH'),group:z.enum(groups).default('day')}).strict();
type Period=typeof periods[number];

export function periodBounds(period:Period,at:Date) {
  const today=vnDay(at);
  const month=today.slice(0,7)+'-01';
  const yesterday=shiftDay(today,-1);
  const priorEnd=shiftDay(month,-1);
  const priorStart=priorEnd.slice(0,7)+'-01';
  switch(period) {
    case 'TODAY':return {from:today,to:today,upper:at};
    case 'YESTERDAY':return {from:yesterday,to:yesterday,upper:dayStart(today)};
    case 'LAST_7_DAYS':return {from:shiftDay(today,-6),to:today,upper:at};
    case 'LAST_MONTH':return {from:priorStart,to:priorEnd,upper:dayStart(month)};
    case 'THIS_MONTH':return {from:month,to:today,upper:at};
  }
}

export async function salesChart(db:Kysely<Schema>,{period,group}:z.infer<typeof chartQuery>,at=new Date()) {
  const {from,to,upper}=periodBounds(period,at);
  const local=sql`posted_at at time zone 'Asia/Ho_Chi_Minh'`;
  const bucket=group==='day'?sql`(${local})::date::text`:group==='hour'
    ?sql`extract(hour from ${local})::int::text`:sql`extract(isodow from ${local})::int::text`;
  const {rows}=await sql<{key:string;vnd:string;unverified:boolean}>`
    ${salesEvents(dayStart(from),upper)}
    select ${bucket} as key,sum(amount)::text as vnd,bool_or(source='delivery_unverified') unverified from events group by 1
  `.execute(db);
  if(rows.some(r=>r.unverified))throw new Problem(409,'DASHBOARD_UNVERIFIED','N/A: Nguồn thu giao hàng trong kỳ chưa đối soát đầy đủ.');
  const found=new Map(rows.map(r=>[r.key,r.vnd]));
  const keys:string[]=[];
  if(group==='day'){for(let day=from;day<=to;day=shiftDay(day,1))keys.push(day);}
  else for(let i=group==='hour'?0:1;i<=(group==='hour'?23:7);i++)keys.push(String(i));
  const points=keys.map(key=>({key,vnd:found.get(key)??'0'}));
  return {scope:'VERIFIED_FIXTURE_SOURCES' as const,group,from,to,totalVnd:points.reduce((sum,p)=>sum+BigInt(p.vnd),0n).toString(),points};
}
