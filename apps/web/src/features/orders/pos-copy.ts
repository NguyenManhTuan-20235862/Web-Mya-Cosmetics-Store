import {api,type paths} from '@mya/api-client';
import {fetchCopyDraft} from './copy-draft.js';

type Item=paths['/api/v1/pos/items']['get']['responses'][200]['content']['application/json']['items'][number];
export type PosSeed={warehouseId:string;customer?:{id:string;code:string;name:string};lines:(Item&{quantity:number})[];notice:string};
export type PosCopySource={kind:'POS_INVOICE'|'DELIVERY_INVOICE'|'BOOKING';id:string};

export function posCopySource(query:URLSearchParams,counterOnly:boolean):PosCopySource|undefined {
  const id=query.get('copy');
  if(!id)return undefined;
  if(query.get('mode')==='booking')return {kind:'BOOKING',id};
  return {kind:!counterOnly&&query.get('mode')==='delivery'?'DELIVERY_INVOICE':'POS_INVOICE',id};
}
type Origin={code:string;warehouseId?:string;customer?:PosSeed['customer']};
async function readOrigin({kind,id}:PosCopySource,signal:AbortSignal):Promise<Origin> {
  if(kind==='BOOKING'){
    const r=await api.GET('/api/v1/bookings',{signal,params:{query:{id}}}),booking=r.data?.items[0];
    if(!booking)throw new Error(r.error?.detail??'Không tìm thấy phiếu đặt cần sao chép.');
    return {code:booking.code,...(booking.customer&&{customer:{id:booking.customer.id,code:booking.customer.code,name:booking.customer.name}})};
  }
  const {data}=await api.GET('/api/v1/invoices/{id}',{signal,params:{path:{id}}});
  if(!data)throw new Error('Không đọc được hóa đơn cần sao chép.');
  return {code:data.code,warehouseId:data.warehouseId,...(data.customerId&&{customer:{id:data.customerId,code:data.customerCode??'',name:data.customerName??''}})};
}
/** Giỏ mới từ hóa đơn hoặc phiếu đặt cũ: chỉ khách và hàng, giá lấy lại theo Bảng giá chung hiện tại. */
export async function loadPosCopy(source:PosCopySource,signal:AbortSignal):Promise<PosSeed> {
  const [draft,origin,options]=await Promise.all([fetchCopyDraft(source.kind,source.id,signal),
    readOrigin(source,signal),api.GET('/api/v1/pos/options',{signal})]);
  if(draft.kind==='RETURN')throw new Error('Không đọc được chứng từ cần sao chép.');
  const warehouses=options.data?.warehouses??[];
  const warehouseId=(warehouses.find(w=>w.id===origin.warehouseId)??warehouses[0])?.id;
  if(!warehouseId)throw new Error('Chưa có kho đang hoạt động.');
  const productId=[...new Set(draft.lines.map(l=>l.productId))],found:Item[]=[];
  for(let page=1;;page++){
    const r=await api.GET('/api/v1/pos/items',{signal,params:{query:{warehouseId,productId,page,pageSize:100}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được hàng của chứng từ.');
    found.push(...r.data.items);
    if(!r.data.items.length||found.length>=r.data.total)break;
  }
  const lines=new Map<string,Item&{quantity:number}>();
  let skipped=0;
  for(const l of draft.lines){
    const item=found.find(x=>x.productId===l.productId&&x.unitId===l.unitId),key=l.productId+'/'+l.unitId;
    if(!item||item.unitPriceVnd===null){skipped++;continue;}
    lines.set(key,{...item,quantity:(lines.get(key)?.quantity??0)+l.quantity});
  }
  if(!lines.size)throw new Error('Hàng trong chứng từ này chưa có giá bán hiện tại.');
  return {warehouseId,lines:[...lines.values()],...(origin.customer&&{customer:origin.customer}),
    notice:'Đã chép khách và hàng từ '+origin.code+', giá theo Bảng giá chung hiện tại.'+(skipped?' Bỏ qua '+skipped+' dòng chưa có giá bán.':'')};
}
