import {useBookingFulfillment,type FulfillmentLine} from './BookingFulfillment.js';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { useCashbookRequest } from '../cashbook/cashbook-request.js';
import { BookingTender,cashDifference } from './BookingTender.js';

type Warehouse = { id: string; name: string };

export function BookingCashTest({ bookingId, version, code, amount:fullDue, appliedDeposit:fullDeposit = 0n, lines=[], warehouses, disabled, onSuccess }: {
  bookingId: string; version: number; code: string; amount: bigint; appliedDeposit?: bigint; lines?:FulfillmentLine[]; warehouses: Warehouse[]; disabled: boolean;
  onSuccess: (code: string) => Promise<void>;
}) {
  const [expectedVersion] = useState(version);
  const [expanded, setExpanded] = useState(false);
  const [warehouseId, setWarehouseId] = useState(warehouses.length === 1 ? warehouses[0]!.id : '');
  const [cash, setCash] = useState('');
  const request=useCashbookRequest();
  const fulfill=useBookingFulfillment(lines);
  const total=lines.length?fulfill.goods:fullDue+fullDeposit,appliedDeposit=fullDeposit>total?total:fullDeposit,amount=total-appliedDeposit;
  const sale = useMutation({
    mutationFn: async () => {
      const body={warehouseId,receivedCashVnd:String(amount),expectedVersion,...(fulfill.partial&&{lineQuantities:fulfill.selected.map(r=>({bookingLineId:r.line.id!,quantity:r.quantity})),finishReason:fulfill.reason})};
      const { data, error } = await api.POST('/api/v1/bookings/{id}/confirm-local-pos', {
        params: { path: { id: bookingId } }, body: { ...body,requestId:request.issue({bookingId,...body}) },
      });
      if (!data) throw new Error(error?.detail ?? 'Không ghi được hóa đơn. Hãy gửi lại trước khi thao tác khác.');
      return data;
    },
    onSuccess: async data => { request.finish();setCash('');setExpanded(false); await onSuccess(data.code); },
  });
  const valid = (!lines.length||fulfill.valid)&&cashDifference(amount,cash)?.shortfall===0n && warehouses.some(w => w.id === warehouseId);
  if (!expanded) {
    return <button type="button" className="button secondary booking-submit" disabled={disabled} onClick={() => setExpanded(true)}>Lập hóa đơn</button>;
  }
  return <form className="work-form booking-process" aria-label={'Hóa đơn ' + code} onSubmit={event => {
    event.preventDefault();
    if (valid && !disabled && !sale.isPending) sale.mutate();
  }}>
    <p>Bán phiếu tại quầy, không giao hàng. Chỉ trừ tồn khi xác nhận.</p>
    {fulfill.fields(disabled||sale.isPending)}
    {fullDeposit>appliedDeposit&&<p>Chờ Admin hoàn {(fullDeposit-appliedDeposit).toLocaleString('vi-VN')} ₫; không tạo phiếu thu mới.</p>}
    <p>Tổng theo giá đã lưu: {(amount + appliedDeposit).toLocaleString('vi-VN')} ₫</p>
    {appliedDeposit > 0n && <p>Cấn cọc {appliedDeposit.toLocaleString('vi-VN')} ₫. Thu thêm {amount.toLocaleString('vi-VN')} ₫.</p>}
    <div className="work-fields">
    <label className="field">Kho bán
      <select required value={warehouseId} disabled={disabled || sale.isPending} onChange={event => {
        setWarehouseId(event.target.value); sale.reset();
      }}>
        <option value="">Chọn kho</option>
        {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
    </label>
    <BookingTender due={amount} given={cash} disabled={disabled||sale.isPending} onChange={value=>{setCash(value);sale.reset();}}/>
    </div>
    {sale.error && <p role="alert">{sale.error.message}</p>}
    <div className="work-inline">
    <button type="submit" className="button" disabled={!valid || disabled || sale.isPending}>Xác nhận hóa đơn</button>
    <button type="button" className="button secondary" disabled={sale.isPending} onClick={() => {setCash('');setExpanded(false);sale.reset();}}>Quay lại</button>
    </div>
  </form>;
}
