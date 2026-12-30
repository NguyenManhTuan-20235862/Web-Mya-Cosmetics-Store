import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {MoneyInput} from '../../app/MoneyInput.js';
import {formatVnd,useCashbookRequest} from '../cashbook/cashbook-request.js';
import {DeliveryOrder} from '../delivery/DeliveryOrder.js';
import {suggestions} from '../orders/PosPayment.js';
import {when,type Booking} from './BookingDetail.js';
import {prorate} from './BookingFulfillment.js';
import {cashDifference} from './BookingTender.js';

const plain=(value:bigint)=>value.toLocaleString('vi-VN');
type Mode='counter'|'delivery';
/** Tab lập hóa đơn từ phiếu đặt. Giá giữ theo phiếu; lấy ít hơn số đã đặt thì phần còn lại kết thúc. */
export function PosBookingProcess({booking,warehouses,admin,canCollect,canReadContact,locked,lock,onCompleted,onClose}:{
  booking:Booking;warehouses:{id:string;name:string}[];admin:boolean;canCollect:boolean;canReadContact:boolean;locked:boolean;lock:(value:boolean)=>void;onCompleted:()=>void;onClose:()=>void}) {
  const cache=useQueryClient(),request=useCashbookRequest();
  const counter=admin&&!!booking.canConvert,delivery=!!booking.canConvertDelivery;
  const [mode,setMode]=useState<Mode>(delivery&&(!counter||!!booking.originShipping||!!booking.customer?.shippingAddress)?'delivery':'counter');
  const [quantities,setQuantities]=useState(()=>booking.lines.map(line=>line.quantity));
  const [reason,setReason]=useState(''),[warehouse,setWarehouse]=useState(''),[cash,setCash]=useState(''),[done,setDone]=useState<{code:string;text:string}>();
  const warehouseId=booking.originShipping?.warehouseId||warehouse||warehouses[0]?.id||'';
  const deposits=useQuery({queryKey:['booking-deposit',booking.id],enabled:admin,queryFn:async()=>{
    const r=await api.GET('/api/v1/bookings/{id}/deposits',{params:{path:{id:booking.id}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được tiền cọc.');
    return r.data;
  }});
  // Nhân viên không đọc được phiếu thu cọc nên dùng tổng cọc còn lại đi kèm phiếu đặt.
  const deposit=admin?deposits.data?.version===booking.version?deposits.data.availableVnd:undefined:booking.availableDepositVnd;
  // Đơn web và phiếu cũ thiếu mã dòng thì phải lấy đủ.
  const splittable=!booking.originShipping&&booking.lines.every(line=>!!line.id);
  const rows=booking.lines.map((line,index)=>({line,index,quantity:quantities[index]!}));
  const taken=rows.filter(row=>row.quantity>0),partial=rows.some(row=>row.quantity<row.line.quantity);
  const goods=rows.reduce((sum,row)=>sum+prorate(row.line,row.quantity),0n),gross=rows.reduce((sum,row)=>sum+BigInt(row.line.unitPriceVnd)*BigInt(row.quantity),0n);
  const held=deposit==null?undefined:BigInt(deposit),applied=held===undefined?0n:held<goods?held:goods,due=goods-applied;
  const demand=new Map<string,number>();
  for(const {line,quantity} of rows)demand.set(line.productId,(demand.get(line.productId)??0)+quantity*(line.quantityBase/line.quantity));
  const valid=taken.length>0&&(!partial||!!reason.trim())&&!!warehouseId;
  const tender=cashDifference(due,cash);
  function complete(code:string,text:string) {
    lock(false);onCompleted();setDone({code,text});
    for(const key of ['bookings','booking-deposit','invoices','pos-items','cashbook'])void cache.invalidateQueries({queryKey:[key]});
  }
  const sale=useMutation({mutationFn:async()=>{
    const body={warehouseId,receivedCashVnd:String(due),expectedVersion:booking.version,...(partial&&{lineQuantities:taken.map(({line,quantity})=>({bookingLineId:line.id!,quantity})),finishReason:reason.trim()})};
    const r=await api.POST('/api/v1/bookings/{id}/confirm-local-pos',{params:{path:{id:booking.id}},body:{...body,requestId:request.issue({bookingId:booking.id,...body})}});
    if(!r.data)throw new Error(r.error?.detail??'Không ghi được hóa đơn. Hãy gửi lại trước khi thao tác khác.');
    return r.data;
  },onMutate:()=>lock(true),onSettled:()=>lock(false),
  onSuccess:data=>{request.finish();complete(data.code,'Đã lập '+data.code+' từ '+booking.code+(tender&&tender.change>0n?' · Tiền thừa: '+formatVnd(String(tender.change)):''));}});
  const busy=locked||sale.isPending;
  const change=(index:number,value:number)=>{const max=booking.lines[index]!.quantity;if(Number.isInteger(value)&&value>=0&&value<=max){setQuantities(quantities.map((old,i)=>i===index?value:old));sale.reset();}};
  if(done)return <div className="pos-done" role="status"><ListToolbarIcon name="check"/><h2>{done.text}</h2>
    {held!==undefined&&held>goods&&<p>Còn cọc chưa hoàn: {formatVnd(String(held-goods))}. {admin?'Hoàn tiền trong tab Đặt cọc của phiếu.':'Chờ Admin hoàn tiền.'}</p>}
    <div className="work-inline"><Link className="button" to={'/orders/invoices?code='+encodeURIComponent(done.code)}>Xem hóa đơn</Link><button type="button" className="button secondary" onClick={onClose}>Đóng tab</button></div></div>;
  return <div className="pos-body" data-mode={mode==='delivery'?'delivery':'quick'} data-view="checkout">
    <fieldset className="pos-sale" disabled={busy}><legend className="sr-only">Hàng trong phiếu {booking.code}</legend>
      <div className="pos-lines">
        <div className="pos-list"><ul>{rows.map(({line,index,quantity})=>{
          const net=prorate(line,quantity),off=BigInt(line.unitPriceVnd)*BigInt(quantity)-net,over=line.onHand!=null&&(demand.get(line.productId)??0)>line.onHand;
          return <li key={line.id??line.productId+index} className="pos-line" data-fixed="" data-over={over||undefined} aria-label={'Dòng '+(index+1)+' · '+line.sku}>
            <span className="pos-line-order" aria-hidden="true">{index+1}</span><span className="pos-line-sku">{line.sku}</span>
            <div className="pos-line-name"><strong>{line.name}</strong><span className="work-hint">{line.unit}{line.onHand!=null&&' · Tồn '+line.onHand.toLocaleString('vi-VN')}</span>
              {line.note&&<span className="work-hint pos-line-notes">{line.note}</span>}
              {line.active===false&&<span className="pos-alert">Ngừng kinh doanh</span>}
              {over&&<span role="alert" className="pos-alert">Số lượng lấy vượt tồn kho.</span>}</div>
            <div className="pos-quantity">
              <button type="button" aria-label={'Bớt 1 '+line.sku} disabled={!splittable||quantity<=0} onClick={()=>change(index,quantity-1)}>−</button>
              <label><span className="sr-only">Số lượng lấy</span><input type="number" min="0" max={line.quantity} readOnly={!splittable} value={quantity} onChange={e=>change(index,e.target.valueAsNumber)}/></label>
              <span className="pos-ordered" title="Số lượng đã đặt">/{line.quantity}</span>
              <button type="button" aria-label={'Thêm 1 '+line.sku} disabled={!splittable||quantity>=line.quantity} onClick={()=>change(index,quantity+1)}>+</button>
            </div>
            <span className="pos-line-price"><span>{plain(BigInt(line.unitPriceVnd))}</span>{off>0n&&<small className="pos-line-off">−{plain(off)}</small>}</span>
            <span className="pos-line-sum">{plain(net)}</span></li>;})}</ul></div>
        <div className="pos-foot"><p className="pos-order-note"><ListToolbarIcon name="note"/>{booking.note||'Phiếu không có ghi chú'}</p></div>
      </div>
    </fieldset>
    <aside className="pos-pay" aria-label="Xử lý phiếu đặt">
      <div className="pos-head">
        <div className="pos-meta"><ListToolbarIcon name="bag"/><strong>{booking.code}</strong><span className="work-hint">Đặt lúc {when(booking.bookedAt??booking.createdAt)}</span></div>
        <div className="pos-chosen"><ListToolbarIcon name="user"/><strong>{booking.customer===null?'Khách lẻ':booking.customer?.name??'Khách được ẩn'}</strong>{booking.customer&&<span className="work-hint">{booking.customer.code}</span>}</div>
        {warehouses.length>1&&<label className="pos-source"><span>Kho</span><select value={warehouseId} disabled={busy||!!booking.originShipping} onChange={e=>{setWarehouse(e.target.value);sale.reset();}}>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
      </div>
      <div className="pos-checkout">
        <div className="pos-summary">
          <p className="pos-row"><span>Tổng tiền hàng <span className="pos-count" title="Tổng số lượng">{rows.reduce((sum,row)=>sum+row.quantity,0).toLocaleString('vi-VN')}</span></span><span>{plain(gross)}</span></p>
          {gross>goods&&<p className="pos-row"><span>Giảm giá</span><span>−{plain(gross-goods)}</span></p>}
          {held===undefined?<p role={deposits.isError?'alert':'status'} className="work-hint">{deposits.isError?deposits.error.message:deposits.isPending&&admin?'Đang tải tiền cọc…':'Phiếu vừa thay đổi. Đóng tab và chọn lại phiếu.'}</p>
            :<p className="pos-row"><span>Khách đã trả</span><span>{plain(applied)}</span></p>}
          {held!==undefined&&held>goods&&<p className="work-hint">Còn cọc chưa hoàn: {formatVnd(String(held-goods))}</p>}
          <p className="pos-row pos-due"><span>Khách cần trả</span> <strong>{formatVnd(String(due))}</strong></p>
        </div>
        {partial&&<div className="pos-finish"><p><strong>Kết thúc đơn đặt hàng</strong></p><p>Khách chưa lấy hết hàng đã đặt. Phần còn lại sẽ kết thúc, không lập được hóa đơn thứ hai.</p>
          <label className="field">Lý do<textarea value={reason} required maxLength={500} rows={2} disabled={busy} onChange={e=>setReason(e.target.value)}/></label></div>}
        {held!==undefined&&(mode==='delivery'?<DeliveryOrder staff={!admin} canCollect={canCollect} goods={goods} deposit={applied} validPricing={valid} initialExpectedAt={booking.expectedAt?new Date(Date.parse(booking.expectedAt)+7*3600000).toISOString().slice(0,16):''} locked={locked} lock={lock}
          originShipping={booking.originShipping??undefined} customer={booking.customer??undefined} bookingAddress={booking.customer?.shippingAddress} canReadContact={canReadContact}
          cart={{warehouseId,...(booking.customer?.id&&{customerId:booking.customer.id}),bookingId:booking.id,expectedBookingVersion:booking.version,...(partial&&{finishReason:reason.trim()}),
            lines:taken.map(({line,quantity})=>({...(line.id&&{bookingLineId:line.id}),productId:line.productId,unitId:line.unitId,quantity,expectedFactor:line.quantityBase/line.quantity,expectedUnitPriceVnd:line.unitPriceVnd}))}}
          complete={r=>complete(r.invoiceCode,'Đã lập '+r.invoiceCode+' · Vận đơn '+r.code)}/>
        :<section className="pos-payment" aria-label="Thanh toán">
          <label className="pos-row">Tiền mặt khách đưa<MoneyInput value={cash} disabled={busy} placeholder={plain(due)} onValueChange={value=>{setCash(value);sale.reset();}}/></label>
          {due>0n&&<div className="pos-tender"><div className="pos-chips" role="group" aria-label="Gợi ý số tiền">{suggestions(due).map(value=><button key={String(value)} type="button" disabled={busy} onClick={()=>setCash(String(value))}>{formatVnd(String(value))}</button>)}</div></div>}
          {tender&&<p role="status" className="pos-row pos-change">{tender.shortfall>0n?<>Còn thiếu <strong>{formatVnd(String(tender.shortfall))}</strong></>:<>Tiền thừa trả khách <strong>{formatVnd(String(tender.change))}</strong></>}</p>}
          <div className="pos-submit">
            {sale.error&&<p role="alert" className="pos-alert">{sale.error.message}</p>}
            <button type="button" className="button" disabled={busy||!valid||tender?.shortfall!==0n} onClick={()=>sale.mutate()}>{sale.isPending?'Đang ghi nhận…':'Tạo hóa đơn'}</button>
          </div></section>)}
      </div>
    </aside>
    <div className="pos-modes" role="group" aria-label="Cách giao">
      {counter&&<button type="button" aria-pressed={mode==='counter'} disabled={busy} onClick={()=>setMode('counter')}><ListToolbarIcon name="bolt"/> Bán tại quầy</button>}
      {delivery&&<button type="button" aria-pressed={mode==='delivery'} disabled={busy} onClick={()=>setMode('delivery')}><ListToolbarIcon name="truck"/> Bán giao hàng</button>}
    </div>
  </div>;
}
