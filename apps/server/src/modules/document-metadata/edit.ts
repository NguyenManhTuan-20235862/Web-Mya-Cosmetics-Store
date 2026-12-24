import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import {parse,Problem} from '../../platform/problem.js';
import type {Schema} from '../../platform/db.js';
import {provinceCodeInput,wardCodeInput,wardBelongsTo} from '../administrative-areas/catalog.js';
import {resolveSeller} from '../document-seller/seller.js';
import {bumpMetadata,saveMetadata,type MetadataDirectory} from '../document-metadata-store/store.js';

const uuid=z.uuid().toLowerCase();
const text=(max:number)=>z.string().trim().min(1).max(max).refine(value=>!/[\p{Cc}\p{Cs}]/u.test(value));
const note=text(500).nullable();
const metadataKinds=['POS_INVOICE','DELIVERY_INVOICE','POS_RETURN','DELIVERY_RETURN','SHIPMENT','CASHBOOK'] as const;
export const metadataKind=z.enum(metadataKinds);
type Kind=z.infer<typeof metadataKind>;
const recipientInput=z.strictObject({name:text(120),phone:z.string().trim().regex(/^\+?[0-9]{7,15}$/u),address:text(400),provinceCode:provinceCodeInput.nullable(),wardCode:wardCodeInput.nullable()})
  .refine(v=>v.provinceCode===null?v.wardCode===null:v.wardCode!==null&&wardBelongsTo(v.wardCode,v.provinceCode),'Khu vực người nhận không hợp lệ');
export const metadataInput=z.strictObject({expectedVersion:z.int().min(0).max(2147483646),note:note.optional(),sellerId:uuid.optional(),
  expectedShipmentVersion:z.int().min(1).max(2147483646).optional(),recipient:recipientInput.optional(),expectedAt:z.iso.datetime({offset:true}).nullable().optional()})
  .refine(v=>v.note!==undefined||v.sellerId!==undefined||v.recipient!==undefined||v.expectedAt!==undefined,'Chọn trường cần sửa');
type Input=z.infer<typeof metadataInput>;
type DB=Transaction<Schema>;
type Recipient=z.infer<typeof recipientInput>;
type Shipment={id:string;invoiceId:string;version:number;state:string;pickedUpAt:Date|null;recipient:Recipient;expectedAt:Date|null};
type Seller={sellerId:string|null;sellerName:string|null};
const missing=()=>new Problem(404,'SALES_DOCUMENT_NOT_FOUND','Không tìm thấy chứng từ.');
const changed=()=>new Problem(409,'SALES_METADATA_CHANGED','Chứng từ đã thay đổi. Hãy tải lại.');
const blocked=()=>new Problem(409,'SALES_METADATA_BLOCKED','Chứng từ không còn được sửa trường này.');
const invalid=()=>new Problem(422,'INVALID_INPUT','Trường này không áp dụng cho loại chứng từ.');
const directory=(kind:Kind):MetadataDirectory=>kind==='POS_INVOICE'||kind==='DELIVERY_INVOICE'?'INVOICE':kind==='POS_RETURN'||kind==='DELIVERY_RETURN'?'RETURN':kind;
const sourceTables={POS_INVOICE:'sales_pos_invoices',DELIVERY_INVOICE:'delivery_invoices',POS_RETURN:'sales_pos_returns',DELIVERY_RETURN:'delivery_sales_returns',SHIPMENT:'shipments',CASHBOOK:'cashbook_cash_entries'} as const;

// Lock immutable sources before reading status and metadata. Delivery paths always
// lock the shipment first, then the invoice, matching seller/settlement lock order.
async function source(trx:DB,kind:Kind,id:string,lock:boolean){
  let shipment:Shipment|undefined,seller:Seller|undefined,originalNote:string|null=null,sellerAllowed=false;
  if(kind==='SHIPMENT'||kind==='DELIVERY_INVOICE'){
    const {rows:[s]}=await sql<Shipment>`select id, invoice_id as "invoiceId",version,state,picked_up_at as "pickedUpAt",expected_at as "expectedAt",
      jsonb_build_object('name',recipient,'phone',phone,'address',address,'provinceCode',recipient_province_code,'wardCode',recipient_ward_code) as recipient
      from shipments where ${kind==='SHIPMENT'?sql`id=${id}`:sql`invoice_id=${id}`} ${lock?sql`for update`:sql``}`.execute(trx);
    if(!s)throw missing();shipment=s;
    const {rows:[i]}=await sql<Seller&{status:string}>`select seller_id as "sellerId",seller_name as "sellerName",status from delivery_invoices where id=${s.invoiceId} ${lock?sql`for update`:sql``}`.execute(trx);
    if(!i)throw missing();seller={sellerId:i.sellerId,sellerName:i.sellerName};
    sellerAllowed=i.status==='PROCESSING'&&!s.pickedUpAt&&['PENDING','PICKING','PICKUP_RETRY'].includes(s.state);
  }else if(kind==='POS_INVOICE'){
    const {rows:[i]}=await sql<Seller>`select seller_id as "sellerId",seller_name as "sellerName" from sales_pos_invoices where id=${id} ${lock?sql`for update`:sql``}`.execute(trx);
    if(!i)throw missing();seller=i;
    // Separate statement after the invoice lock sees any committed concurrent return.
    sellerAllowed=(await sql`select 1 from sales_pos_returns where invoice_id=${id} limit 1`.execute(trx)).rows.length===0;
  }else{
    const {rows:[r]}=await sql<{note:string|null}>`select ${kind==='CASHBOOK'?sql`note`:sql`null::text`} as note from ${sql.table(sourceTables[kind])} where id=${id} ${lock?sql`for update`:sql``}`.execute(trx);
    if(!r)throw missing();originalNote=r.note;
  }
  // Distinct sources normally have generated UUIDs. Fail closed on a collision
  // rather than exposing metadata attached to the other table.
  const peer=kind==='POS_INVOICE'?'delivery_invoices':kind==='DELIVERY_INVOICE'?'sales_pos_invoices':kind==='POS_RETURN'?'delivery_sales_returns':kind==='DELIVERY_RETURN'?'sales_pos_returns':null;
  if(peer&&(await sql`select 1 from ${sql.table(peer)} where id=${id}`.execute(trx)).rows.length)throw changed();
  const m=await trx.selectFrom('sales_document_metadata').select(['note','version']).where('directory','=',directory(kind)).where('document_id','=',id).executeTakeFirst();
  const metadata={id,kind,version:m?.version??0,note:m?m.note:originalNote,...(seller??{}),
    ...(shipment?{shipmentVersion:shipment.version,recipient:shipment.recipient,expectedAt:shipment.expectedAt?.toISOString()??null}:{}),
    canEditSeller:sellerAllowed,canEditRecipient:!!shipment&&sellerAllowed};
  return {metadata,shipment,seller,sellerAllowed};
}
export async function readMetadata(db:Kysely<Schema>,kind:Kind,id:string){
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>(await source(trx,kind,id,false)).metadata);
}
export async function patchMetadata(db:Kysely<Schema>,actor:string,kind:Kind,id:string,raw:unknown){
  const input:Input=parse(metadataInput,raw);
  return db.transaction().execute(async trx=>{
    const {metadata:before,shipment,seller,sellerAllowed}=await source(trx,kind,id,true);
    if(input.expectedVersion!==before.version)throw changed();
    const shipmentChange=input.recipient!==undefined||input.expectedAt!==undefined;
    if(input.sellerId!==undefined&&!seller||shipmentChange&&!shipment)throw invalid();
    if((input.sellerId!==undefined||shipmentChange)&&!sellerAllowed)throw blocked();
    if(shipment&&(shipmentChange||input.sellerId!==undefined)){
      if(input.expectedShipmentVersion===undefined)throw invalid();
      if(input.expectedShipmentVersion!==shipment.version)throw changed();
    }else if(input.expectedShipmentVersion!==undefined)throw invalid();
    let sellerChanged=false;
    if(input.sellerId!==undefined&&input.sellerId!==seller?.sellerId){
      const next=await resolveSeller(trx,actor,input.sellerId);
      await sql`update ${sql.table(shipment?'delivery_invoices':'sales_pos_invoices')} set seller_employee_id=${next.employeeId},seller_user_id=${next.userId},seller_name=${next.name} where id=${shipment?.invoiceId??id}`.execute(trx);
      sellerChanged=true;
    }
    const nextRecipient=input.recipient??shipment?.recipient;
    const nextExpected=input.expectedAt===undefined?shipment?.expectedAt:input.expectedAt===null?null:new Date(input.expectedAt);
    if(shipment&&(shipmentChange||sellerChanged)){
      await sql`update shipments set recipient=${nextRecipient!.name},phone=${nextRecipient!.phone},address=${nextRecipient!.address},recipient_province_code=${nextRecipient!.provinceCode},recipient_ward_code=${nextRecipient!.wardCode},expected_at=${nextExpected??null},version=version+1 where id=${shipment.id}`.execute(trx);
      // Recipient/seller are visible on both source types; invalidate both version tokens.
      await bumpMetadata(trx,kind==='SHIPMENT'?'INVOICE':'SHIPMENT',kind==='SHIPMENT'?shipment.invoiceId:shipment.id);
    }
    const nextNote=input.note===undefined?before.note:input.note;
    if(nextNote!==before.note||sellerChanged||shipmentChange){
      await saveMetadata(trx,directory(kind),id,nextNote);
      const {metadata:after}=await source(trx,kind,id,false);
      await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:kind.toLowerCase()+'.metadata_updated',details:JSON.stringify({before,after})}).execute();
      return after;
    }
    return before;
  });
}
