import {useBookingFulfillment} from './BookingFulfillment.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {DeliveryOrder} from '../delivery/DeliveryOrder.js';
export type OriginShipping={warehouseId:string;shippingVnd:string;recipient:string;phone:string;address:string};
type Booking=paths['/api/v1/bookings']['get']['responses'][200]['content']['application/json']['items'][number];
/** Staff không đọc được phiếu thu cọc nên chỉ dùng tổng cọc còn lại đi kèm phiếu đặt. */
export function BookingDelivery({booking,warehouses,onSuccess,staff=false,canCollect=true,canReadContact=false}:{canReadContact?:boolean;staff?:boolean;canCollect?:boolean;booking:Booking&{version:number;originShipping?:OriginShipping|null|undefined};warehouses:{id:string;name:string}[];onSuccess:(code:string)=>Promise<void>}) {
  const cache=useQueryClient(),[warehouse,setWarehouse]=useState(''),[locked,lock]=useState(false);
  const picked=booking.originShipping?.warehouseId||warehouse||warehouses[0]?.id||'';
  const deposits=useQuery({queryKey:['booking-deposit',booking.id],enabled:!staff,queryFn:async()=>{
    const r=await api.GET('/api/v1/bookings/{id}/deposits',{params:{path:{id:booking.id}}});
    if(!r.data)throw Error(r.error?.detail??'Không tải tiền cọc.');return r.data;
  }});
  const deposit=staff?booking.availableDepositVnd:deposits.data?.version===booking.version?deposits.data.availableVnd:undefined;
  const fulfillment=useBookingFulfillment(booking.lines,!!booking.originShipping);const goods=fulfillment.goods,held=deposit==null?undefined:BigInt(deposit),applied=held===undefined?0n:held<goods?held:goods;
  const stopped=booking.status==='OPEN'?booking.lines.filter(line=>line.active===false):[];
  return <details className="work-fold booking-process"><summary className="button secondary">Lập hóa đơn giao hàng từ phiếu đặt</summary>
    {stopped.length>0&&<ul aria-label="Hàng ngừng kinh doanh trong phiếu đặt">{stopped.map(line=><li key={line.id??line.productId}>{line.sku} · {line.name}<small> · Ngừng kinh doanh</small></li>)}</ul>}
    <label className="field booking-warehouse">Kho giao hàng<select value={picked} disabled={locked||!!booking.originShipping} onChange={e=>setWarehouse(e.target.value)}>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
    {fulfillment.fields(locked)}
    {held!==undefined&&held>goods&&<p role="status">Còn cọc chưa hoàn: {staff?'Chờ Admin hoàn tiền.':formatVnd(String(held-goods))}</p>}
    {held!==undefined?<DeliveryOrder staff={staff} canCollect={canCollect} goods={goods} deposit={applied} validPricing={fulfillment.valid} initialExpectedAt={booking.expectedAt?new Date(Date.parse(booking.expectedAt)+7*3600000).toISOString().slice(0,16):''} locked={locked} lock={lock}
      originShipping={booking.originShipping??undefined} customer={booking.customer??undefined} bookingAddress={booking.customer?.shippingAddress} canReadContact={canReadContact} cart={{warehouseId:picked,...(booking.customer?.id&&{customerId:booking.customer.id}),bookingId:booking.id,expectedBookingVersion:booking.version,
        ...(fulfillment.partial&&{finishReason:fulfillment.reason}),lines:fulfillment.selected.map(({line:l,quantity})=>({...(l.id&&{bookingLineId:l.id}),productId:l.productId,unitId:l.unitId,quantity,expectedFactor:l.quantityBase/l.quantity,expectedUnitPriceVnd:l.unitPriceVnd}))}}
      complete={r=>{void cache.invalidateQueries({queryKey:['booking-deposit',booking.id]});void onSuccess(r.invoiceCode+' / '+r.code);}}/>:<p role="status">Đang tải hoặc cần tải lại phiên bản tiền cọc.</p>}
  </details>;
}
