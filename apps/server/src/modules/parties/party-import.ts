import {createHash,randomUUID} from 'node:crypto';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {renderTableExport} from '../common-export/table-export.js';
import {createCustomerInput} from './customer-profile.js';
import {supplierCreate} from './suppliers.js';
import {canonicalCustomerPhone,canonicalPhoneSql} from './customer-identity.js';
import {readCustomerPolicy} from './customer-policy.js';
import {hasProvince,wardBelongsTo} from '../administrative-areas/catalog.js';

export type PartyImportKind='customers'|'suppliers';
export const partyImportHeaders={
 customers:['Mã khách hàng','Tên khách hàng','Điện thoại chính','Điện thoại phụ','Email','Giới tính','Ngày sinh','Địa chỉ','Mã tỉnh/thành','Mã phường/xã','Facebook','Ghi chú'],
 suppliers:['Mã nhà cung cấp','Tên nhà cung cấp','Điện thoại','Email','Địa chỉ','Mã tỉnh/thành','Mã phường/xã','Nhóm nhà cung cấp','Tên công ty','Mã số thuế','Số giấy tờ','Ghi chú'],
} as const;
export const partyImportSheet={customers:'Khách hàng',suppliers:'Nhà cung cấp'} as const;
const ignoredDebt=['Công nợ','Nợ hiện tại','Công nợ hiện tại'];
const rawRow=z.strictObject({row:z.int().min(2).max(1001),cells:z.array(z.string().max(4000)).max(15)});
const body={headers:z.array(z.string().max(100)).min(1).max(15),rows:z.array(rawRow).min(1).max(1000)};
export const partyImportInput=z.strictObject(body);
export const partyImportCommitInput=z.strictObject({...body,requestId:z.uuid().toLowerCase(),fingerprint:z.string().regex(/^[a-f0-9]{64}$/u),confirmed:z.literal(true)});
type Input=z.infer<typeof partyImportInput>;
type Customer=z.infer<typeof createCustomerInput>;
type Supplier=z.infer<typeof supplierCreate>;
type ErrorRow={row:number;column:string;message:string};
type Party={row:number;code:string;name:string;phone:string|null;customer?:Customer;supplier?:Supplier};
type Check={items:Party[];errors:ErrorRow[];fingerprint:string;ignoredDebtColumns:string[]};
const codeRule=/^[A-Z0-9][A-Z0-9._-]{0,49}$/u;
const supplierCodeRule=/^NCC[0-9]{6,62}$/u;
const fingerprint=(input:Input)=>createHash('sha256').update(JSON.stringify({headers:input.headers,rows:input.rows})).digest('hex');
const trim=(s:string|undefined)=>s?.normalize('NFC').trim()??'';
const empty=(s:string)=>s||null;
const lower=(s:string)=>s.toLocaleLowerCase('vi');
const customerColumns:Record<string,number>={name:1,primaryPhone:2,secondaryPhone:3,email:4,gender:5,birthDate:6,profileAddress:7,addressLine:7,provinceCode:8,wardCode:9,facebook:10,notes:11};
const supplierColumns:Record<string,number>={name:1,phone:2,email:3,address:4,provinceCode:5,wardCode:6,groupId:7,companyName:8,taxCode:9,identityNumber:10,notes:11};
const columnText=(kind:PartyImportKind,index:number)=>partyImportHeaders[kind][index]??String.fromCharCode(65+index);
const templateError=(errors:ErrorRow[],kind:PartyImportKind,row:number,index:number,message:string)=>errors.push({row,column:columnText(kind,index),message});
export function partyImportTemplate(kind:PartyImportKind){
 return renderTableExport('xlsx',[...partyImportHeaders[kind]],[],partyImportSheet[kind],{textColumns:partyImportHeaders[kind].map((_,index)=>index)});
}
/** Excel users type dd/mm/yyyy; anything else is left for the profile rule to reject. */
function birthDate(value:string){
 const m=/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/u.exec(value);
 return m?`${m[3]}-${m[2]!.padStart(2,'0')}-${m[1]!.padStart(2,'0')}`:value;
}
const genders:Record<string,string>={nam:'MALE',nữ:'FEMALE',khác:'OTHER',male:'MALE',female:'FEMALE',other:'OTHER'};
/** Schema defaults are English; say what to type instead. */
const fieldMessages:Record<string,string>={name:'Nhập tên từ 1–150 ký tự.',primaryPhone:'Số điện thoại không hợp lệ.',secondaryPhone:'Số điện thoại không hợp lệ.',phone:'Số điện thoại không hợp lệ.',
 email:'Email không hợp lệ.',gender:'Giới tính chỉ nhận Nam, Nữ hoặc Khác.',birthDate:'Ngày sinh không hợp lệ, nhập dạng 31/12/1990 và không ở tương lai.',addressLine:'Nhập địa chỉ khi đã có tỉnh/thành hoặc phường/xã, tối đa 500 ký tự.',
 address:'Địa chỉ không hợp lệ hoặc quá dài.',provinceCode:'Mã tỉnh/thành không hợp lệ.',wardCode:'Mã phường/xã không hợp lệ.'};
function fieldErrors(errors:ErrorRow[],kind:PartyImportKind,row:number,columns:Record<string,number>,issues:readonly {path:PropertyKey[]}[]){
 const seen=new Set<string>();
 for(const issue of issues){
  const field=String(issue.path.length>1?issue.path[1]:issue.path[0]);
  if(seen.has(field))continue;
  seen.add(field);templateError(errors,kind,row,columns[field]??1,fieldMessages[field]??'Nội dung không hợp lệ hoặc quá dài.');
 }
}
function headerErrors(kind:PartyImportKind,input:Input,errors:ErrorRow[]){
 const base=partyImportHeaders[kind],extras=input.headers.slice(base.length).map(trim);
 for(const [i,name] of base.entries())if(trim(input.headers[i])!==name)templateError(errors,kind,1,i,'Tiêu đề không đúng mẫu.');
 const seen=new Set<string>();
 for(const [i,name] of extras.entries()){
  if(kind!=='suppliers'||!ignoredDebt.includes(name)||seen.has(name))templateError(errors,kind,1,base.length+i,'Cột không thuộc mẫu hoặc bị trùng.');
  seen.add(name);
 }
 return kind==='suppliers'?extras.filter(name=>ignoredDebt.includes(name)):[];
}
function rowErrors(kind:PartyImportKind,input:Input,groups:Map<string,string>,required:string[],errors:ErrorRow[]){
 const items:Party[]=[];
 const usedRows=new Set<number>(),codes=new Set<string>(),phones=new Set<string>(),names=new Set<string>();
 const columns=kind==='customers'?customerColumns:supplierColumns;
 for(const row of input.rows){
  if(usedRows.has(row.row)){templateError(errors,kind,row.row,0,'Số dòng bị trùng.');continue;}
  usedRows.add(row.row);
  if(row.cells.length!==input.headers.length){templateError(errors,kind,row.row,Math.min(row.cells.length,input.headers.length),'Số cột không khớp tiêu đề.');continue;}
  const c=row.cells.map(trim);
  if(c.every(value=>!value))continue;
  const code=c[0]!.toUpperCase(),before=errors.length;
  if(code&&!(kind==='customers'?codeRule:supplierCodeRule).test(code))templateError(errors,kind,row.row,0,kind==='customers'?'Mã phải là văn bản từ 1–50 ký tự A-Z, 0-9, dấu chấm, gạch ngang hoặc gạch dưới.':'Mã nhà cung cấp phải bắt đầu bằng NCC và có 6–62 chữ số.');
  if(code&&codes.has(code))templateError(errors,kind,row.row,0,'Mã bị trùng trong tệp.');
  if(code)codes.add(code);
  const requestId=randomUUID();
  let item:Party|undefined;
  if(kind==='customers'){
   const gender=genders[lower(c[5]!)]??c[5];
   const address=c[7]||c[8]||c[9]?{addressLine:c[7],provinceCode:c[8],wardCode:c[9]}:undefined;
   const parsed=createCustomerInput.safeParse({requestId,name:c[1],primaryPhone:empty(c[2]!),secondaryPhone:empty(c[3]!),email:empty(c[4]!),
    gender:empty(gender!),birthDate:empty(birthDate(c[6]!)),profileAddress:address,facebook:empty(c[10]!),notes:empty(c[11]!),allowSharedPhone:false});
   if(!parsed.success){
    fieldErrors(errors,kind,row.row,columns,parsed.error.issues);
   }else{
    const v=parsed.data;
    if(address&&(!hasProvince(address.provinceCode!)||!wardBelongsTo(address.wardCode!,address.provinceCode!)))templateError(errors,kind,row.row,9,'Phường/xã không thuộc tỉnh/thành đã chọn.');
    for(const field of required)if(!v[field as keyof Customer])templateError(errors,kind,row.row,columns[field]??1,'Thông tin bắt buộc theo thiết lập khách hàng.');
    for(const [index,value] of [[2,v.primaryPhone],[3,v.secondaryPhone]] as const)if(value){
      const phone=canonicalCustomerPhone(value);
      if(phones.has(phone))templateError(errors,kind,row.row,index,'Số điện thoại bị trùng trong tệp.');
      phones.add(phone);
    }
    item={row:row.row,code,name:v.name,phone:v.primaryPhone??v.secondaryPhone??null,customer:v};
   }
  }else{
   const groupId=c[7]?groups.get(lower(c[7])):undefined;
   if(c[7]&&!groupId)templateError(errors,kind,row.row,7,'Không tìm thấy nhóm nhà cung cấp.');
   const parsed=supplierCreate.safeParse({requestId,name:c[1],phone:empty(c[2]!),email:empty(c[3]!),address:empty(c[4]!),provinceCode:empty(c[5]!),wardCode:empty(c[6]!),
    groupId:groupId??null,companyName:empty(c[8]!),taxCode:empty(c[9]!),identityNumber:empty(c[10]!),notes:empty(c[11]!)});
   if(!parsed.success){
    fieldErrors(errors,kind,row.row,columns,parsed.error.issues);
   }else{
    const v=parsed.data;
    if(v.provinceCode&&!hasProvince(v.provinceCode))templateError(errors,kind,row.row,5,'Tỉnh/thành không hợp lệ.');
    if(v.wardCode&&(!v.provinceCode||!wardBelongsTo(v.wardCode,v.provinceCode)))templateError(errors,kind,row.row,6,'Phường/xã không thuộc tỉnh/thành đã chọn.');
    if(v.phone){const phone=canonicalCustomerPhone(v.phone);if(phones.has(phone))templateError(errors,kind,row.row,2,'Số điện thoại bị trùng trong tệp.');phones.add(phone);}
    const key=lower(v.name);if(names.has(key))templateError(errors,kind,row.row,1,'Tên nhà cung cấp bị trùng trong tệp.');names.add(key);
    item={row:row.row,code,name:v.name,phone:v.phone??null,supplier:v};
   }
  }
  if(item&&before===errors.length)items.push(item);
 }
 if(!items.length&&!errors.length)templateError(errors,kind,2,1,'Tệp không có dòng dữ liệu.');
 return items;
}
function partyPhones(item:Party):[number,string][]{
 if(item.customer)return [[2,item.customer.primaryPhone],[3,item.customer.secondaryPhone]].flatMap<[number,string]>(([index,value])=>typeof value==='string'&&value?[[Number(index),canonicalCustomerPhone(value)]]:[]);
 return item.phone?[[2,canonicalCustomerPhone(item.phone)]]:[];
}
async function check(trx:Transaction<Schema>,kind:PartyImportKind,input:Input,commit=false):Promise<Check>{
 const errors:ErrorRow[]=[];
 const ignoredDebtColumns=headerErrors(kind,input,errors);
 const result={items:[] as Party[],errors,fingerprint:fingerprint(input),ignoredDebtColumns};
 if(errors.length)return result;
 const groups=kind==='suppliers'?new Map((await trx.selectFrom('supplier_groups').select(['id','name']).execute()).map(r=>[lower(r.name),r.id])):new Map<string,string>();
 const required=kind==='customers'?(await readCustomerPolicy(trx)).required:[];
 const items=rowErrors(kind,input,groups,required,errors);
 if(!items.length)return result;
 const phones=[...new Set(items.flatMap(p=>partyPhones(p).map(([,phone])=>phone)))].sort();
 if(commit&&!errors.length){
  if(kind==='customers'){
   // Same canonical phone advisory lock as profile creation/update. Sort all
   // locks before taking the code counter to avoid inter-batch deadlocks.
   await sql`select pg_advisory_xact_lock(hashtextextended('customer:phone:'||phone,0::bigint)) from unnest(${phones}::text[]) as p(phone) order by phone`.execute(trx);
  }
  await trx.selectFrom('document_counters').select('last_number').where('prefix','=',kind==='customers'?'KH':'NCC').forUpdate().executeTakeFirstOrThrow();
  if(kind==='suppliers')await sql`lock table suppliers in share row exclusive mode`.execute(trx);
 }
 const codes=items.map(p=>p.code).filter(Boolean).map(lower);
 const existingCodes=kind==='customers'?await trx.selectFrom('customers').select('code').where(sql<string>`lower(code)`,'in',codes.length?codes:['']).execute():
  await trx.selectFrom('suppliers').select('code').where(sql<string>`lower(code)`,'in',codes.length?codes:['']).execute();
 const usedCodes=new Set(existingCodes.flatMap(r=>r.code?[lower(r.code)]:[]));
 const occupiedPhones=new Set<string>();
 if(phones.length){
  if(kind==='customers'){
   const rows=await trx.selectFrom('customers').select(['primary_phone','secondary_phone']).where(eb=>eb.or([
    eb(canonicalPhoneSql('primary_phone'),'in',phones),eb(canonicalPhoneSql('secondary_phone'),'in',phones)])).execute();
   for(const r of rows)for(const phone of [r.primary_phone,r.secondary_phone])if(phone)occupiedPhones.add(canonicalCustomerPhone(phone));
  }else{
   const rows=await trx.selectFrom('suppliers').select('phone').where(canonicalPhoneSql('phone'),'in',phones).execute();
   for(const r of rows)if(r.phone)occupiedPhones.add(canonicalCustomerPhone(r.phone));
  }
 }
 const names=kind==='suppliers'?new Set((await trx.selectFrom('suppliers').select(sql<string>`lower(catalog_name(name))`.as('key')).where(sql<string>`lower(catalog_name(name))`,'in',items.map(p=>lower(p.name))).execute()).map(r=>r.key)):new Set<string>();
 for(const item of items){
  if(item.code&&usedCodes.has(lower(item.code)))templateError(errors,kind,item.row,0,'Mã đã tồn tại.');
  for(const [index,phone] of partyPhones(item))if(occupiedPhones.has(phone))templateError(errors,kind,item.row,index,'Số điện thoại đã tồn tại.');
  if(names.has(lower(item.name)))templateError(errors,kind,item.row,1,'Tên nhà cung cấp đã tồn tại.');
 }
 return {...result,items:errors.length?[]:items};
}
function previewResult(result:Check){
 return {fingerprint:result.fingerprint,errors:result.errors,ignoredDebtColumns:result.ignoredDebtColumns,
  items:result.items.map(({row,code,name,phone})=>({row,code,name,phone}))};
}
export function previewPartyImport(db:Kysely<Schema>,kind:PartyImportKind,input:Input){
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>previewResult(await check(trx,kind,input)));
}
async function allocateCodes(trx:Transaction<Schema>,kind:PartyImportKind,items:Party[]){
 const prefix=kind==='customers'?'KH':'NCC';
 const counter=await trx.selectFrom('document_counters').select('last_number').where('prefix','=',prefix).forUpdate().executeTakeFirstOrThrow();
 let value=BigInt(counter.last_number);
 const start=value,existing=kind==='customers'?await trx.selectFrom('customers').select('code').where(sql<string>`upper(code)`,'like',prefix+'%').execute():
  await trx.selectFrom('suppliers').select('code').where(sql<string>`upper(code)`,'like',prefix+'%').execute();
 const reserved=new Set([...items.map(p=>p.code),...existing.flatMap(r=>r.code?[r.code.toUpperCase()]:[])]);
 for(const item of items)if(!item.code){
  let code:string;
  do{code=prefix+(++value).toString().padStart(6,'0');if(code.length>(kind==='customers'?50:65))throw new Problem(409,'PARTY_IMPORT_COUNTER','Không thể cấp mã hồ sơ.');}while(reserved.has(code));
  item.code=code;reserved.add(code);
 }
 if(value!==start)await trx.updateTable('document_counters').set({last_number:String(value)}).where('prefix','=',prefix).execute();
}
type ImportResult={count:number;ids:string[];errors:ErrorRow[];ignoredDebtColumns:string[]};
export async function commitPartyImport(db:Kysely<Schema>,actor:string,kind:PartyImportKind,input:z.infer<typeof partyImportCommitInput>):Promise<ImportResult>{
 const hash=fingerprint(input);
 if(hash!==input.fingerprint)throw new Problem(409,'PARTY_IMPORT_CHANGED','Dữ liệu đã thay đổi. Hãy kiểm tra lại tệp.');
 return db.transaction().execute(async trx=>{
  await sql`select pg_advisory_xact_lock(hashtextextended(${'party-import:'+actor+':'+kind+':'+input.requestId},0::bigint))`.execute(trx);
  const prior=(await sql<{fingerprint:string;result:ImportResult}>`select fingerprint,result from party_import_operations where actor_id=${actor} and kind=${kind} and request_id=${input.requestId}`.execute(trx)).rows[0];
  if(prior){if(prior.fingerprint!==hash)throw new Problem(409,'PARTY_IMPORT_REQUEST_CONFLICT','Mã yêu cầu đã dùng cho tệp khác.');return prior.result;}
  if(kind==='customers')await trx.selectFrom('customer_profile_policy').select('version').where('singleton','=',true).forShare().executeTakeFirstOrThrow();
  const checked=await check(trx,kind,input,true);
  if(checked.errors.length)return {count:0,ids:[],errors:checked.errors,ignoredDebtColumns:checked.ignoredDebtColumns};
  await allocateCodes(trx,kind,checked.items);
  const rows=checked.items.map(item=>({...item,id:randomUUID()}));
  if(kind==='customers'){
   await trx.insertInto('customers').values(rows.map(r=>{const c=r.customer!;return {id:r.id,code:r.code,name:c.name,created_by:actor,
    primary_phone:c.primaryPhone??null,secondary_phone:c.secondaryPhone??null,email:c.email??null,gender:c.gender??null,birth_date:c.birthDate??null,
    facebook:c.facebook??null,notes:c.notes??null};})).execute();
   const addresses=rows.flatMap(r=>r.customer?.profileAddress?[{customer_id:r.id,purpose:'PROFILE' as const,label:'Địa chỉ hồ sơ',
    address_line:r.customer.profileAddress.addressLine,province_code:r.customer.profileAddress.provinceCode,ward_code:r.customer.profileAddress.wardCode}]:[]);
   if(addresses.length)await trx.insertInto('customer_addresses').values(addresses).execute();
  }else{
   await trx.insertInto('suppliers').values(rows.map(r=>{const s=r.supplier!;return {id:r.id,code:r.code,name:s.name,created_by:actor,group_id:s.groupId??null,
    phone:s.phone??null,email:s.email??null,address:s.address??null,province_code:s.provinceCode??null,ward_code:s.wardCode??null,company_name:s.companyName??null,
    tax_code:s.taxCode??null,identity_number:s.identityNumber??null,notes:s.notes??null};})).execute();
  }
  await trx.insertInto('audit_logs').values(rows.map(r=>({actor_id:actor,action:kind==='customers'?'customer.create':'supplier.create',entity_id:r.id,
   details:JSON.stringify({importRequestId:input.requestId,version:1})}))).execute();
  const result={count:rows.length,ids:rows.map(r=>r.id),errors:[],ignoredDebtColumns:checked.ignoredDebtColumns};
  await sql`insert into party_import_operations(actor_id,kind,request_id,fingerprint,result) values (${actor},${kind},${input.requestId},${hash},${JSON.stringify(result)}::jsonb)`.execute(trx);
  return result;
 });
}
