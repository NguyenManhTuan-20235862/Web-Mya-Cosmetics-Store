import {sql,type Kysely,type RawBuilder} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';

type DB=Kysely<Schema>;
const defaultColumns=['code','displayName','phone','username','role','status'] as const;
const extraColumns=['email','gender','birthDate','address','createdAt','creatorName','notes'] as const;
const columnKey=z.enum([...defaultColumns,...extraColumns]);
const columns=z.array(columnKey).max(13).refine(values=>new Set(values).size===values.length);
export const employeeListColumns=z.strictObject({columns});
export const employeeQuery=z.strictObject({
  q:z.string().trim().max(100).optional(),
  status:z.enum(['active','inactive','all']).default('active'),
  role:z.enum(['ADMIN','STAFF','none']).optional(),
  page:z.string().regex(/^\d{1,5}$/u).transform(Number).pipe(z.int().min(1).max(10000)).default(1),
  pageSize:z.enum(['10','20','50','100']).transform(Number).default(20),
  columns:z.preprocess(value=>typeof value==='string'?[value]:value,columns.optional()),
});

function employees(db:DB) {
  return db.selectFrom('employees as e').leftJoin('users as u','u.id','e.user_id');
}

const summaryFields=['e.id','e.code','e.display_name as displayName','e.phone','e.active','e.created_at as createdAt',
  'u.id as accountId','u.username','u.role','u.active as accountActive','u.password_reset_pending as resetPending','u.disable_sync_pending as disablePending'] as const;
function summary(row:Awaited<ReturnType<ReturnType<typeof summaryQuery>['executeTakeFirstOrThrow']>>) {
  return {id:row.id,code:row.code,displayName:row.displayName,phone:row.phone,status:row.active?'ACTIVE' as const:'INACTIVE' as const,
    createdAt:row.createdAt?.toISOString()??null,
    account:row.accountId&&row.role&&row.accountActive!==null?{id:row.accountId,username:row.username,role:row.role,active:row.accountActive,resetPending:row.resetPending??false,disablePending:row.disablePending??false}:null};
}

function summaryQuery(db:DB) { return employees(db).select(summaryFields); }
function includes(field:RawBuilder<unknown>, term:string) {
  return sql<boolean>`strpos(regexp_replace(translate(normalize(coalesce(${field}, ''), NFD),
    'ABCDEFGHIJKLMNOPQRSTUVWXYZĐđ','abcdefghijklmnopqrstuvwxyzdd'), '[̀-ͯ]', '', 'g'), ${term})>0`;
}

export async function listEmployees(db:DB,input:z.infer<typeof employeeQuery>) {
  const {q,status,role,page,pageSize}=input;
  const term=(q??'').normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replaceAll('đ','d');
  const wants=new Set<string>(input.columns??[]);
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
    let base=employees(trx);
    if(status!=='all') base=base.where('e.active','=',status==='active');
    if(role==='none') base=base.where('e.user_id','is',null);
    else if(role) base=base.where('u.role','=',role);
    if(term) base=base.where(sql<boolean>`(${includes(sql`e.code`,term)} or ${includes(sql`e.display_name`,term)}
      or ${includes(sql`e.phone`,term)} or ${includes(sql`u.username`,term)})`);
    const {total}=await base.select(sql<number>`count(*)::int`.as('total')).executeTakeFirstOrThrow();
    const rows=await base.select(summaryFields).select([
      sql<string|null>`case when ${wants.has('email')} then e.email end`.as('email'),
      sql<string|null>`case when ${wants.has('gender')} then e.gender end`.as('gender'),
      sql<string|null>`case when ${wants.has('birthDate')} then to_char(e.birth_date,'YYYY-MM-DD') end`.as('birthDate'),
      sql<string|null>`case when ${wants.has('address')} then e.address end`.as('address'),
      sql<string|null>`case when ${wants.has('notes')} then e.notes end`.as('notes'),
      sql<string|null>`case when ${wants.has('creatorName')} then e.creator_name end`.as('creatorName'),
    ]).orderBy(sql`e.created_at desc nulls last`).orderBy('e.id','desc').limit(pageSize).offset((page-1)*pageSize).execute();
    return {items:rows.map(row=>({...summary(row),...Object.fromEntries(extraColumns.filter(key=>key!=='createdAt'&&wants.has(key))
      .map(key=>[key,row[key as Exclude<typeof key,'createdAt'>]]))})),total,page,pageSize,hasMore:page*pageSize<total};
  });
}

export async function readEmployee(db:DB,id:string) {
  const row=await summaryQuery(db).select(['e.email','e.gender','e.address','e.notes','e.created_by as createdBy',
    'e.creator_name as creatorName','e.updated_at as updatedAt','e.version','e.avatar_id as avatarId',
    sql<string|null>`to_char(e.birth_date,'YYYY-MM-DD')`.as('birthDate')]).where('e.id','=',id).executeTakeFirst();
  if(!row) throw new Problem(404,'EMPLOYEE_NOT_FOUND','Không tìm thấy hồ sơ nhân viên.');
  return {...summary(row),email:row.email,gender:row.gender,address:row.address,notes:row.notes,birthDate:row.birthDate,
    createdBy:row.createdBy,creatorName:row.creatorName,updatedAt:row.updatedAt?.toISOString()??null,version:row.version,hasAvatar:row.avatarId!==null};
}

export async function readEmployeeColumns(db:DB,userId:string) {
  const row=await db.selectFrom('employee_list_columns').select('columns').where('user_id','=',userId).executeTakeFirst();
  const valid=columns.safeParse(row?.columns);
  return {columns:valid.success&&valid.data.length?valid.data:[...defaultColumns]};
}

export async function saveEmployeeColumns(db:DB,userId:string,input:z.infer<typeof employeeListColumns>) {
  if(!input.columns.length) await db.deleteFrom('employee_list_columns').where('user_id','=',userId).execute();
  else await db.insertInto('employee_list_columns').values({user_id:userId,columns:input.columns})
    .onConflict(c=>c.column('user_id').doUpdateSet({columns:input.columns})).execute();
  return readEmployeeColumns(db,userId);
}
