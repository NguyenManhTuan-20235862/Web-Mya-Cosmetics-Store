import {createHash} from 'node:crypto';
import {Problem} from '../../platform/problem.js';
import type {ReportProjection} from './snapshots.js';

// Stable ID for aggregate dimensions, never use names as identity.
export const reportRowId=(key:string)=>{const h=createHash('sha256').update(key).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-8${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
export const addKnown=(a:bigint|null,b:bigint|null)=>a===null||b===null?null:a+b;
export const known=(a:string|null)=>a===null?null:BigInt(a);
export const knownText=(a:bigint|null)=>a===null?null:String(a);
export const moneyColumn=(label:string)=>({label,money:true});
export const numericColumn=(label:string)=>({label,money:false,numeric:true});
export type GroupFact={partyId:string|null;partyCode:string|null;partyName:string|null;productId:string;sku:string;name:string;unitId:string|null;unit:string|null;quantity:string|null;amount:string|null;at:Date;returned:boolean};

export function projectPartyGoods(facts:readonly GroupFact[],kind:'CUSTOMER'|'EMPLOYEE'|'SUPPLIER'|'BOOKING'):ReportProjection{
 const booking=kind==='BOOKING',supplier=kind==='SUPPLIER',party=kind==='CUSTOMER'?'Khách hàng':kind==='EMPLOYEE'?'Người bán':'Nhà cung cấp';
 type Group={key:string;code:string;label:string;partyCode:string;partyName:string;unitId:string;unit:string;at:Date;input:bigint;output:bigint;value:bigint|null;returned:bigint|null};
 const grouped=new Map<string,Group>();
 for(const f of facts){
   const unitId=f.unitId??'unknown:'+f.productId;
   const key=JSON.stringify([booking?null:f.partyId,f.productId,unitId]);
   const g=grouped.get(key)??{key,code:f.sku,label:f.name,partyCode:f.partyCode??'',partyName:f.partyName??(kind==='CUSTOMER'?'Khách lẻ':'Chưa xác định'),unitId,unit:f.unit??'Chưa ghi nhận',at:f.at,input:0n,output:0n,value:0n,returned:0n};
   if(f.quantity===null)throw new Problem(409,'REPORT_SOURCE_UNVERIFIED','Không xác minh được số lượng nguồn.');
   if(f.at>g.at){g.at=f.at;g.code=f.sku;g.label=f.name;g.unit=f.unit??'Chưa ghi nhận';}
   const qty=BigInt(f.quantity),amount=known(f.amount);
   if(f.returned){g.output+=qty;g.returned=addKnown(g.returned,amount);}else{g.input+=qty;g.value=addKnown(g.value,amount);}
   grouped.set(key,g);
 }
 const net=(g:Group)=>addKnown(g.value,g.returned===null?null:-g.returned);
 const stable=(a:Group,b:Group)=>a.code.localeCompare(b.code,'vi')||a.key.localeCompare(b.key);
 let value:bigint|null=0n,returns:bigint|null=0n;
 const units=new Map<string,Group[]>();
 for(const g of grouped.values()){
   value=addKnown(value,g.value);returns=addKnown(returns,g.returned);
   if(!g.unitId.startsWith('unknown:')){const arr=units.get(g.unitId)??[];arr.push(g);units.set(g.unitId,arr);}
 }
 const stats=[{label:'Số dòng phân biệt',value:String(grouped.size)},{label:booking?'Giá trị đặt (VND)':supplier?'Giá trị nhập (VND)':'Doanh thu (VND)',value:knownText(value)??'N/A'},...(!booking?[{label:'Giá trị trả (VND)',value:knownText(returns)??'N/A'}]:[])];
 const quantityTop:NonNullable<ReportProjection['quantityTop']>[number][]=[];
 for(const entries of units.values()){
   const unit=entries[0]!.unit;
   stats.push({label:(booking?'SL đặt':supplier?'SL nhập ròng':'SL bán ròng')+' · '+unit,value:String(entries.reduce((s,g)=>s+g.input-g.output,0n))});
   quantityTop.push(...entries.sort((a,b)=>a.input-a.output>b.input-b.output?-1:a.input-a.output<b.input-b.output?1:stable(a,b)).slice(0,10).map(g=>({label:[...(booking?[]:[g.partyCode,g.partyName]),g.code,g.label].filter(Boolean).join(' · '),unit,quantity:String(g.input-g.output),unitKey:g.unitId})));
 }
 return {money:true,amountLabel:booking?'Giá trị đặt (VND)':supplier?'Nhập thuần (VND)':'Doanh thu thuần (VND)',quantityTop,stats,
 notes:[booking?'Một dòng đã lưu; loại phiếu hủy, giá trị trước giảm toàn phiếu và cọc. Ngày dự kiến giao lấy từ phiếu đặt, nếu chưa có thì dùng vận đơn đã liên kết; không có ngày thì không khớp lọc khoảng.':supplier?'Theo ngày phiếu nhập/trả hoàn thành, không phụ thuộc thanh toán NCC.':'Theo ngày ghi nhận bán/trả; không tính phí giao.', 'Không cộng hoặc xếp hạng chéo số lượng khác đơn vị bán. N/A là thiếu dữ liệu nguồn.'],
 columns:[...(!booking?[{label:party,money:false}]:[]),{label:'Đơn vị',money:false},numericColumn(booking?'SL đặt':supplier?'SL nhập':'SL bán'),...(!booking?[moneyColumn(supplier?'Giá trị nhập (VND)':'Doanh thu (VND)'),numericColumn('SL trả'),moneyColumn('Giá trị trả (VND)'),numericColumn('SL ròng')]:[])],
 rows:[...grouped.values()].sort((a,b)=>{const x=net(a),y=net(b);return x===null?y===null?stable(a,b):1:y===null?-1:x>y?-1:x<y?1:stable(a,b);}).map(g=>({id:reportRowId(g.key),code:g.code,label:g.label,unit:g.unit,at:g.at.toISOString(),amountVnd:knownText(net(g)),topLabel:[...(booking?[]:[g.partyCode,g.partyName]),g.code,g.label].filter(Boolean).join(' · '),values:[...(!booking?[[g.partyCode,g.partyName].filter(Boolean).join(' · ')]:[]),g.unit,String(g.input),...(!booking?[knownText(g.value),String(g.output),knownText(g.returned),String(g.input-g.output)]:[])]}))};
}
