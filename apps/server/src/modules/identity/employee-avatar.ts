import {randomUUID} from 'node:crypto';
import type {Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import type {Storage} from '../../platform/storage.js';
import {Problem} from '../../platform/problem.js';
import {imageLimit,validateImage} from '../../platform/image-validation.js';
import {verifyDecodableImage} from '../../platform/image-decode.js';
import {readEmployee} from './employee-directory.js';
import {employeeAudit,lockEmployee} from './employee-profile.js';

type DB=Kysely<Schema>;
type Store=Pick<Storage,'putImage'|'getImage'|'removeImage'>;
export const employeeAvatarRoute='/api/v1/employees/:id/avatar';
const key=(id:string)=>'employee-avatars/'+id;
const unavailable=()=>new Problem(503,'EMPLOYEE_AVATAR_UNAVAILABLE','Không truy cập được kho ảnh nhân viên.');
const missing=()=>new Problem(404,'EMPLOYEE_AVATAR_NOT_FOUND','Hồ sơ chưa có ảnh.');

export async function employeeAvatar(db:DB,storage:Store,id:string) {
  const row=await db.selectFrom('employees').select(['avatar_id','avatar_type']).where('id','=',id).executeTakeFirst();
  if(!row?.avatar_id||!row.avatar_type) throw missing();
  try {
    const object=await storage.getImage(key(row.avatar_id));
    if(!object.Body||!object.ContentLength||object.ContentLength>imageLimit) throw unavailable();
    const bytes=Buffer.from(await object.Body.transformToByteArray());
    if(validateImage(bytes)!==row.avatar_type) throw unavailable();
    return {bytes,type:row.avatar_type};
  }catch { throw unavailable(); }
}

export async function changeEmployeeAvatar(db:DB,storage:Store,actor:string,id:string,version:number,image?:{bytes:unknown;type:string|undefined}) {
  const next=image?randomUUID():null;
  const type=image?validateImage(image.bytes):null;
  if(image&&image.type!==type) throw new Problem(422,'IMAGE_TYPE','Nội dung ảnh không khớp định dạng.');
  if(image&&next&&type) {
    await db.transaction().execute(trx=>lockEmployee(trx,id,version));
    await verifyDecodableImage(image.bytes as Buffer,type);
    try { await storage.putImage(key(next),image.bytes as Buffer,type); } catch { throw unavailable(); }
  }
  let old:string|null;
  try {
    old=await db.transaction().execute(async trx=>{
      const current=await lockEmployee(trx,id,version);
      if(!next&&!current.avatar_id) return null;
      await trx.updateTable('employees').set({avatar_id:next,avatar_type:type,version:version+1,updated_at:new Date()})
        .where('id','=',id).execute();
      await employeeAudit(trx,actor,id,'avatar',{before:{hasAvatar:!!current.avatar_id},after:{hasAvatar:!!next}});
      return current.avatar_id;
    });
  } catch(error) {
    // Do not delete a possibly committed object after a transport error; private orphans are safer than broken references.
    if(next&&error instanceof Problem) await storage.removeImage(key(next)).catch(()=>undefined);
    throw error;
  }
  if(old) await storage.removeImage(key(old)).catch(()=>undefined);
  return readEmployee(db,id);
}
