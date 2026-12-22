import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {digest,uuid,version} from './create.js';
import {lockShipment,checkVersion} from './workflow.js';
import {matches,searchTerm} from '../sales/invoice-directory.js';

export const assignmentInput=z.strictObject({requestId:uuid,expectedVersion:version,assigneeId:uuid.nullable()});
export const assigneeQuery=z.strictObject({q:searchTerm.optional()});
export async function activeAssignees(db:Kysely<Schema>,q:z.infer<typeof assigneeQuery>) {
  const result=await sql<{id:string;name:string;code:string|null}>`select id,display_name as name,code from employees
    where active and (${q.q?sql`(${matches(sql`display_name`,q.q)} or ${matches(sql`code`,q.q)})`:sql`true`})
    order by display_name,id limit 101`.execute(db);
  return {items:result.rows.slice(0,100),truncated:result.rows.length>100};
}
export async function assignShipment(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof assignmentInput>) {
  return db.transaction().execute(async trx=>{
    const shipment=await lockShipment(trx,id);
    const hash=digest([input.expectedVersion,input.assigneeId]);
    const {rows:[previous]}=await sql<{version:number;assigneeId:string|null;assigneeName:string|null;hash:string}>`
      select version,assignee_id as "assigneeId",assignee_name as "assigneeName",input_hash as hash
      from shipment_assignment_events where shipment_id=${id} and actor_id=${actor} and request_id=${input.requestId}`.execute(trx);
    if(previous) {
      if(previous.hash!==hash)throw new Problem(409,'DELIVERY_REPLAY_MISMATCH','Mã yêu cầu đã ghi nội dung khác.');
      return {id,version:previous.version,assigneeId:previous.assigneeId,assigneeName:previous.assigneeName};
    }
    checkVersion(shipment,input.expectedVersion);
    if(shipment.status!=='PROCESSING')throw new Problem(409,'SHIPMENT_ASSIGNMENT_BLOCKED','Chỉ phân công vận đơn đang xử lý.');
    let name:string|null=null;
    if(input.assigneeId) {
      const employee=await trx.selectFrom('employees').select('display_name').where('id','=',input.assigneeId)
        .where('active','=',true).forShare().executeTakeFirst();
      if(!employee)throw new Problem(422,'SHIPMENT_ASSIGNEE_INVALID','Chọn nhân viên nội bộ đang hoạt động.');
      name=employee.display_name;
    }
    const next=shipment.version+1;
    const {rows:[before]}=await sql<{assigneeId:string|null;assigneeName:string|null}>`select assignee_id as "assigneeId",assignee_name as "assigneeName" from shipments where id=${id}`.execute(trx);
    await sql`update shipments set assignee_id=${input.assigneeId},assignee_name=${name},version=${next} where id=${id}`.execute(trx);
    await sql`insert into shipment_assignment_events(shipment_id,actor_id,request_id,input_hash,version,assignee_id,assignee_name,at)
      values(${id},${actor},${input.requestId},${hash},${next},${input.assigneeId},${name},now())`.execute(trx);
    await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'delivery.assignee_changed',
      details:JSON.stringify({before,assigneeId:input.assigneeId,assigneeName:name,version:next})}).execute();
    return {id,version:next,assigneeId:input.assigneeId,assigneeName:name};
  });
}
