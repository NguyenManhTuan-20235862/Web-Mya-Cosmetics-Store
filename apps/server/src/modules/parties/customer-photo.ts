import {randomUUID} from 'node:crypto';
import type {Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import type {Storage} from '../../platform/storage.js';
import {Problem} from '../../platform/problem.js';
import {imageLimit,validateImage} from '../../platform/image-validation.js';
import {verifyDecodableImage} from '../../platform/image-decode.js';
import {auditCustomer,lockCustomer} from './customer-profile.js';

type DB=Kysely<Schema>;
type Store=Pick<Storage,'putImage'|'getImage'|'removeImage'>;
export const customerPhotoRoute='/api/v1/customers/:id/photo';
const key=(id:string)=>'customer-photos/'+id;
const unavailable=()=>new Problem(503,'CUSTOMER_PHOTO_UNAVAILABLE','Không truy cập được kho ảnh khách hàng.');
const missing=()=>new Problem(404,'CUSTOMER_PHOTO_NOT_FOUND','Hồ sơ chưa có ảnh.');

export async function customerPhoto(db:DB,storage:Store,id:string){
  const row=await db.selectFrom('customers').select(['photo_id','photo_type']).where('id','=',id).executeTakeFirst();
  if(!row?.photo_id||!row.photo_type)throw missing();
  try{
    const object=await storage.getImage(key(row.photo_id));
    if(!object.Body||!object.ContentLength||object.ContentLength>imageLimit)throw unavailable();
    const bytes=Buffer.from(await object.Body.transformToByteArray());
    if(validateImage(bytes)!==row.photo_type)throw unavailable();
    return {bytes,type:row.photo_type};
  }catch{throw unavailable();}
}

export async function changeCustomerPhoto(db:DB,storage:Store,actorId:string,id:string,expectedVersion:number,image?:{bytes:unknown;type:string|undefined}){
  const next=image?randomUUID():null;
  const type=image?validateImage(image.bytes):null;
  if(image&&image.type!==type)throw new Problem(422,'IMAGE_TYPE','Nội dung ảnh không khớp định dạng.');
  if(image&&next&&type){
    await db.transaction().execute(trx=>lockCustomer(trx,id,expectedVersion));
    await verifyDecodableImage(image.bytes as Buffer,type);
    try{await storage.putImage(key(next),image.bytes as Buffer,type);}catch{throw unavailable();}
  }
  let result:{old:string|null;version:number};
  try{
    result=await db.transaction().execute(async trx=>{
      const current=await lockCustomer(trx,id,expectedVersion);
      const row=await trx.selectFrom('customers').select('photo_id').where('id','=',id).executeTakeFirstOrThrow();
      if(!next&&!row.photo_id)return {old:null,version:current.version};
      await trx.updateTable('customers').set({photo_id:next,photo_type:type,version:current.version+1}).where('id','=',id).execute();
      await auditCustomer(trx,actorId,'customer.photo',id,{before:{hasPhoto:!!row.photo_id},after:{hasPhoto:!!next}});
      return {old:row.photo_id,version:current.version+1};
    });
  }catch(error){
    // As with employee avatars, never delete a possibly committed reference after a transport failure.
    if(next&&error instanceof Problem)await storage.removeImage(key(next)).catch(()=>undefined);
    throw error;
  }
  if(result.old)await storage.removeImage(key(result.old)).catch(()=>undefined);
  return {hasPhoto:!!next,version:result.version};
}
