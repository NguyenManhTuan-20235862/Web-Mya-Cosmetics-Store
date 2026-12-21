import {createHash} from 'node:crypto';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {readEmployee} from './employee-directory.js';

type DB=Kysely<Schema>;
type Tx=Transaction<Schema>;
type Actor={id:string;displayName:string};
const text=(max:number)=>z.string().trim().max(max).transform(value=>value||null).nullable();
const code=z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{0,63}$/u);
const fields={
  displayName:z.string().trim().min(1).max(100),
  phone:z.string().trim().regex(/^\+?[0-9(). -]{7,20}$/u).refine(v=>v.replace(/\D/g,'').length>=7).nullable(),
  email:z.email().max(254).nullable(),
  gender:z.enum(['MALE','FEMALE','OTHER']).nullable(),
  birthDate:z.iso.date().refine(v=>v<=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date())).nullable(),
  address:text(500),notes:text(1000),
};
export const employeeCreate=z.strictObject({...fields,requestId:z.uuid(),code:z.union([code,z.literal('')]).optional(),
  phone:fields.phone.optional(),email:fields.email.optional(),gender:fields.gender.optional(),birthDate:fields.birthDate.optional(),
  address:fields.address.optional(),notes:fields.notes.optional()});
export const employeeEdit=z.strictObject({displayName:fields.displayName.optional(),code:code.optional(),phone:fields.phone.optional(),
  email:fields.email.optional(),gender:fields.gender.optional(),birthDate:fields.birthDate.optional(),
  address:fields.address.optional(),notes:fields.notes.optional(),expectedVersion:z.int().positive().max(2_147_483_647)})
  .refine(v=>Object.keys(v).length>1);
type Create=z.infer<typeof employeeCreate>;
type Edit=z.infer<typeof employeeEdit>;
const fingerprint=(input:object)=>createHash('sha256').update(JSON.stringify(input)).digest('hex');
const taken=()=>new Problem(409,'EMPLOYEE_CODE_TAKEN','Mã nhân viên đã được sử dụng.');
const stale=()=>new Problem(409,'EMPLOYEE_VERSION_CONFLICT','Hồ sơ đã thay đổi. Tải lại trước khi lưu.');

export async function lockEmployee(db:Tx,id:string,expectedVersion?:number) {
  const row=await db.selectFrom('employees').selectAll().where('id','=',id).forUpdate().executeTakeFirst();
  if(!row) throw new Problem(404,'EMPLOYEE_NOT_FOUND','Không tìm thấy hồ sơ nhân viên.');
  if(expectedVersion!==undefined&&row.version!==expectedVersion) throw stale();
  return row;
}

export async function employeeAudit(trx:Tx,actor:string,id:string,action:string,details:object) {
  await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'employee.'+action,details:JSON.stringify(details)}).execute();
}

async function allocateCode(trx:Tx,id:string,manual?:string) {
  const counter=await trx.selectFrom('document_counters').select('prefix').where('prefix','=','NV').forUpdate().executeTakeFirst();
  if(!counter) throw new Problem(409,'COUNTER_UNAVAILABLE','Không thể cấp mã nhân viên.');
  for(let i=0;i<1000;i++) {
    const value=manual||await nextDocumentCode(trx,'NV');
    const saved=await trx.insertInto('employee_codes').values({code:value,employee_id:id})
      .onConflict(c=>c.column('code').doNothing()).returning('code').executeTakeFirst();
    if(saved) return value;
    if(manual) throw taken();
  }
  throw new Problem(409,'COUNTER_UNAVAILABLE','Cần đối soát dải mã nhân viên.');
}

export async function addEmployeeRecord(trx:Tx,actor:Actor,input:Omit<Create,'requestId'>,requestId?:string) {
  const now=new Date();
  const row=await trx.insertInto('employees').values({display_name:input.displayName,phone:input.phone??null,email:input.email??null,
    gender:input.gender??null,birth_date:input.birthDate??null,address:input.address??null,notes:input.notes??null,user_id:null,
    created_at:now,updated_at:now,created_by:actor.id,creator_name:actor.displayName,
    ...(requestId?{create_request_id:requestId,create_request_input:fingerprint(input)}:{})}).returning('id').executeTakeFirstOrThrow();
  const next=await allocateCode(trx,row.id,input.code);
  await trx.updateTable('employees').set({code:next}).where('id','=',row.id).execute();
  await employeeAudit(trx,actor.id,row.id,'create',{after:{code:next,active:true}});
  return row.id;
}

export function createEmployee(db:DB,actor:Actor,{requestId,...input}:Create) {
  return db.transaction().execute(async trx=>{
    await sql`select pg_advisory_xact_lock(hashtextextended(${requestId},119))`.execute(trx);
    const found=await trx.selectFrom('employees').select(['id','created_by','create_request_input']).where('create_request_id','=',requestId).executeTakeFirst();
    if(found) {
      if(found.create_request_input!==fingerprint(input)||found.created_by!==actor.id) throw new Problem(409,'EMPLOYEE_REQUEST_REUSED','Yêu cầu đã dùng cho dữ liệu khác.');
      return readEmployee(trx,found.id);
    }
    return readEmployee(trx,await addEmployeeRecord(trx,actor,input,requestId));
  });
}

export function updateEmployee(db:DB,actor:Actor,id:string,input:Edit) {
  return db.transaction().execute(async trx=>{
    const before=await lockEmployee(trx,id,input.expectedVersion);
    const next=input.code!==undefined&&input.code!==before.code?await allocateCode(trx,id,input.code):before.code;
    const changed={...(input.displayName===undefined?{}:{display_name:input.displayName}),
      ...(input.phone===undefined?{}:{phone:input.phone}),...(input.email===undefined?{}:{email:input.email}),
      ...(input.gender===undefined?{}:{gender:input.gender}),...(input.birthDate===undefined?{}:{birth_date:input.birthDate}),
      ...(input.address===undefined?{}:{address:input.address}),...(input.notes===undefined?{}:{notes:input.notes})};
    await trx.updateTable('employees').set({...changed,code:next,version:before.version+1,updated_at:new Date()}).where('id','=',id).execute();
    if(before.user_id&&input.displayName!==undefined) await trx.updateTable('users')
      .set({display_name:input.displayName}).where('id','=',before.user_id).execute();
    await employeeAudit(trx,actor.id,id,'edit',{fields:Object.keys(changed),before:{version:before.version,code:before.code},
      after:{version:before.version+1,code:next}});
    return readEmployee(trx,id);
  });
}
