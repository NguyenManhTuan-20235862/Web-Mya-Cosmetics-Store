import {DiscountControl,discountTotals,noDiscount,type DiscountRule} from '../orders/SalesDiscountControl.js';
import { useState } from 'react';
import { formatVnd } from '../cashbook/cashbook-request.js';
import { useMutation } from '@tanstack/react-query';
import {BookingStockHint} from './BookingStockHint.js';
import { BookingCustomerPicker,type BookingSelection } from './BookingCustomer.js';
import { api, type components } from '@mya/api-client';

type Booking = components['schemas']['BookingListItem'];

class BookingVersionConflict extends Error {}
/** Máy chủ đã từ chối nên chắc chắn chưa lưu gì; người dùng được sửa tiếp. */
class BookingEditRejected extends Error {}

export function BookingEditor({ booking, onDone, onClose, onReload, reloading,accountId,canReadContact,canCreateCustomer }: {
  booking: Booking & { version: number }; onDone: () => Promise<void>; onClose: () => void;
  onReload: () => Promise<void>; reloading: boolean;accountId:string;canReadContact:boolean;canCreateCustomer:boolean;
}) {
  const changed=(a:DiscountRule,b:DiscountRule)=>a.kind!==b.kind||a.value!==b.value;
  const [selection,setSelection]=useState<BookingSelection|undefined>(()=>booking.customer?{customer:booking.customer,...(booking.customer.shippingAddress&&{shippingAddressId:booking.customer.shippingAddress.id})}:undefined);
  const customerChanged=!!booking.canChangeCustomer&&((selection?.customer.id??null)!==(booking.customer?.id??null)||selection?.shippingAddressId!==booking.customer?.shippingAddress?.id);
  const [note, setNote] = useState(booking.note);
  const [expectedAt,setExpectedAt]=useState(booking.expectedAt?new Date(Date.parse(booking.expectedAt)+7*3600_000).toISOString().slice(0,16):'');
  const initialExpected=booking.expectedAt?new Date(Date.parse(booking.expectedAt)+7*3600_000).toISOString().slice(0,16):'';
  const captured=!!booking.capturedPricing;
  const key=(line:Booking['lines'][number])=>line.id??line.productId;
  const [requestId] = useState(() => crypto.randomUUID());
  const [version] = useState(booking.version);
  const [documentDiscount,setDocumentDiscount]=useState<DiscountRule>(booking.documentDiscount??noDiscount);
  const [lines, setLines] = useState(() => booking.lines.map(line => ({ ...line, input: String(line.quantity),discount:line.discount??noDiscount })));
  const save = useMutation({
    mutationFn: async () => {
      const result = await api.PATCH('/api/v1/bookings/{id}', { params: { path: { id: booking.id } },
        body: { requestId, expectedVersion: version, note,...(expectedAt!==initialExpected&&{expectedAt:expectedAt?expectedAt+':00+07:00':null}), ...(customerChanged&&{customerId:selection?.customer.id??null,...(selection?.shippingAddressId&&{shippingAddressId:selection.shippingAddressId})}), ...(changed(documentDiscount,booking.documentDiscount??noDiscount)&&{documentDiscount}), lines: lines.map(line => ({ productId: line.productId,...(line.id&&{lineId:line.id}), quantity: Number(line.input),...(changed(line.discount,booking.lines.find(row=>key(row)===key(line))?.discount??noDiscount)&&{discount:line.discount}) })) } });
      if (result.error?.code === 'BOOKING_VERSION_CONFLICT') throw new BookingVersionConflict(result.error.detail);
      if (result.error && result.response.status >= 400 && result.response.status < 500) throw new BookingEditRejected(result.error.detail ?? 'Không lưu được thay đổi. Kiểm tra lại rồi lưu.');
      if (!result.data) throw new Error(result.error?.detail ?? 'Không xác nhận được kết quả. Gửi lại cùng nội dung trước khi chỉnh thêm.');
      return result.data;
    },
    onSuccess: onDone,
  });
  const conflict = save.error instanceof BookingVersionConflict;
  const uncertain = save.isError && !(save.error instanceof BookingEditRejected);
  const totals=discountTotals(lines.map(line=>({...line,quantity:Number(line.input)})),documentDiscount);
  const valid = (captured||!!totals) && lines.length > 0 && lines.every(line => /^\d+$/u.test(line.input) && Number(line.input) > 0 && Number(line.input) <= 1_000_000);
  return <>
    {booking.canChangeCustomer?<section aria-label="Đổi khách trên phiếu đặt" className="work-form">
      <p className="work-hint">Đổi khách sẽ bỏ địa chỉ giao cũ. Chọn lại địa chỉ của khách mới nếu cần.</p>
      <BookingCustomerPicker accountId={accountId} canReadContact={canReadContact} canCreateCustomer={canCreateCustomer}
        selection={selection} onChange={setSelection} busy={save.isPending||uncertain}/>
    </section>:<p className="work-hint">{booking.customerChangeReason??'Không thể đổi khách của phiếu này.'}</p>}
    <form className="work-form" aria-label={'Sửa phiếu ' + booking.code} onSubmit={event => {
    event.preventDefault(); if (valid && !save.isPending && !conflict) save.mutate();
  }}>
    <p className="work-hint">{captured?'Phiếu đã gộp giữ nguyên số lượng, giá và giảm giá. Chỉ sửa thông tin không tài chính.':'Sửa số lượng, giảm giá và ghi chú, giữ đơn giá trên phiếu. Không giữ hay trừ tồn.'}</p>
    <fieldset disabled={save.isPending || uncertain}><legend>Dòng hàng trên phiếu</legend>
      <div className="work-inset" tabIndex={0} role="region" aria-label="Dòng hàng đang sửa"><table className="work-table booking-lines" data-cards="">
        <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Đơn giá</th>
          <th scope="col" className="numeric">Số lượng</th><th scope="col">Giảm giá</th></tr></thead>
        <tbody>{lines.map((line,index) => <tr key={key(line)}>
          <td className="work-code" data-label="Mã hàng">{line.sku}</td><td className="work-text work-wide work-line-name">{line.name}{booking.status==='OPEN'&&booking.lines.find(row=>key(row)===key(line))?.active===false&&<small> · Ngừng kinh doanh</small>}<div><BookingStockHint onHand={line.onHand} quantity={lines.filter(r=>r.productId===line.productId).every(r=>/^\d+$/u.test(r.input))?String(lines.filter(r=>r.productId===line.productId).reduce((n,r)=>n+BigInt(r.input)*BigInt(r.unitFactor??r.quantityBase/r.quantity),0n)):line.input} factor={1} baseUnit={line.baseUnitName}/></div></td><td data-label="Đơn vị">{line.unit}</td>
          <td className="numeric" data-label="Đơn giá">{formatVnd(line.unitPriceVnd)}</td>
          <td className="numeric" data-label="Số lượng"><input className="work-cell-input" type="number" min={1} max={1_000_000} required disabled={captured} value={line.input} aria-label={'Số lượng sửa ' + line.sku+(lines.filter(r=>r.productId===line.productId).length>1?' dòng '+(index+1):'')}
            onChange={event => setLines(previous => previous.map(row => key(row) === key(line) ? { ...row, input: event.target.value } : row))} /></td>
          <td className="work-wide" data-label="Giảm giá"><DiscountControl disabled={captured} text="" label={'Giảm giá dòng sửa ' + line.sku+(lines.filter(r=>r.productId===line.productId).length>1?' dòng '+(index+1):'')} rule={line.discount}
            onChange={discount => setLines(previous => previous.map(row => key(row) === key(line) ? { ...row, discount } : row))} /></td>
        </tr>)}</tbody>
      </table></div>
      <DiscountControl disabled={captured} label="Giảm giá toàn phiếu" rule={documentDiscount} onChange={setDocumentDiscount}/>
      <div className="work-fields"><label className="field">Dự kiến giao<input type="datetime-local" value={expectedAt} onChange={e=>setExpectedAt(e.target.value)}/></label>
      <label className="field work-wide">Ghi chú<textarea value={note} maxLength={500} onChange={event => setNote(event.target.value)} /></label></div>
    </fieldset>
    {save.error && <p role="alert">{save.error.message}{conflict && ' Tải lại sẽ bỏ các thay đổi chưa lưu.'}</p>}
    <div className="work-detail-actions">
      {conflict
        ? <button type="button" className="button" disabled={reloading} onClick={onReload}>{reloading ? 'Đang tải…' : 'Tải lại phiếu'}</button>
        : <button className="button" disabled={!valid || save.isPending}>{uncertain ? 'Gửi lại cùng nội dung' : 'Lưu thay đổi'}</button>}
      <button type="button" className="button secondary" onClick={onClose} disabled={save.isPending}>Đóng chỉnh sửa</button>
    </div>
  </form>
  </>;
}
