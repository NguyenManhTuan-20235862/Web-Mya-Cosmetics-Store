import {z} from 'zod';
import {sql,type RawBuilder} from 'kysely';

export const searchTerm=z.string().trim().max(100).refine(value=>!/[\p{Cc}\p{Cs}]/u.test(value));
export const term=searchTerm.optional();
const fold=(x:RawBuilder<unknown>)=>sql`lower(translate(normalize(coalesce(${x},''),NFD),${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'},'Dd'))`;
export const matches=(x:RawBuilder<unknown>,q:string)=>sql`strpos(${fold(x)},${fold(sql`${q}::text`)})>0`;
export const many=<T extends z.ZodType>(item:T)=>z.preprocess(value=>typeof value==='string'?[value]:value,
  z.array(item).max(100).refine(values=>new Set(values).size===values.length).optional());
export const uuidList=many(z.uuid());
export const boolParam=z.preprocess(value=>value==='true'?true:value==='false'?false:value,z.boolean().optional());
export const sourceKind=z.enum(['POS','DELIVERY']);
export const sourceLabels:Record<z.infer<typeof sourceKind>,string>={POS:'Tại quầy',DELIVERY:'Giao hàng'};
export const pageFields={page:z.coerce.number().int().min(1).max(10000).default(1),
  pageSize:z.union([z.enum(['10','20','50','100']).transform(Number),z.literal([10,20,50,100])]).default(20)};
export const dateFields={from:z.iso.date().optional(),to:z.iso.date().optional()};
export const validDates=(q:{from?:string|undefined;to?:string|undefined})=>!(q.from&&q.to&&q.from>q.to);
export const fromDate=(s:string)=>new Date(s+'T00:00:00+07:00');
export const throughDate=(s:string)=>new Date(fromDate(s).getTime()+86400000);
export const selectedIds=z.array(z.uuid()).min(1).max(5000).refine(ids=>new Set(ids).size===ids.length);
export const exportFormat=z.enum(['xlsx','csv']);
export const oneOf=(column:RawBuilder<unknown>,values:readonly string[],kind:'uuid'|'text'='text')=>
  values.length?sql`${column}=any(${values}::${sql.raw(kind)}[])`:sql`true`;
export function and(clauses:RawBuilder<unknown>[]){return sql`${sql.join(clauses,sql` and `)}`;}
export const stars=(actorId:string,directory:'INVOICE'|'RETURN',id:RawBuilder<unknown>)=>sql`exists(select 1 from sales_list_stars st where st.user_id=${actorId} and st.directory=${directory} and st.document_id=${id})`;
export const sourceDetailQuery=z.strictObject({sourceKind:sourceKind.optional()});

 // Use an index-compatible LIKE predicate only on the invoice-line snapshots.
 // Translate exactly as matches(); LIKE metacharacters are escaped, not wildcards.
 export const indexedLineMatches=(column:RawBuilder<unknown>,query:string)=>{
   const normalized=(x:RawBuilder<unknown>)=>sql`lower(translate(normalize(coalesce(${x},''),NFD),${sql.lit('Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323')},'Dd'))`;
   const needle=normalized(sql`${query}::text`);
   const escaped=sql`replace(replace(replace(${needle},chr(92),chr(92)||chr(92)),'%',chr(92)||'%'),'_',chr(92)||'_')`;
   return sql`${normalized(column)} like ('%'||${escaped}||'%') escape chr(92)`;
 };
