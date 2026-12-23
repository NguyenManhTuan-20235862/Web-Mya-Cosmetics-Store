import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '@mya/api-client';

type Warehouse = { id: string; name: string };

export function BookingCashTest({ bookingId, version, code, amount, appliedDeposit = 0n, warehouses, disabled, onSuccess }: {
  bookingId: string; version: number; code: string; amount: bigint; appliedDeposit?: bigint; warehouses: Warehouse[]; disabled: boolean;
  onSuccess: (code: string) => Promise<void>;
}) {
  const [expectedVersion] = useState(version);
  const [expanded, setExpanded] = useState(false);
  const [warehouseId, setWarehouseId] = useState(warehouses.length === 1 ? warehouses[0]!.id : '');
  const [cash, setCash] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const sale = useMutation({
    mutationFn: async () => {
      const { data, error } = await api.POST('/api/v1/bookings/{id}/confirm-local-pos', {
        params: { path: { id: bookingId } }, body: { warehouseId, requestId: key, receivedCashVnd: cash, expectedVersion },
      });
      if (!data) throw new Error(error?.detail ?? 'Không ghi được hóa đơn thử. Hãy gửi lại trước khi thao tác khác.');
      return data;
    },
    onSuccess: async data => { setExpanded(false); await onSuccess(data.code); },
  });
  const valid = cash === amount.toString() && cash.length <= 18 && warehouses.some(w => w.id === warehouseId);
  if (!expanded) {
    return <button type="button" className="button secondary booking-submit" disabled={disabled} onClick={() => setExpanded(true)}>Lập hóa đơn thử</button>;
  }
  return <form className="work-form booking-process" aria-label={'Hóa đơn thử ' + code} onSubmit={event => {
    event.preventDefault();
    if (valid && !disabled && !sale.isPending) sale.mutate();
  }}>
    <p>Bán thử toàn bộ phiếu tại quầy, không giao hàng. Chỉ trừ tồn thử khi xác nhận.</p>
    <p>Tổng theo giá đã lưu: {(amount + appliedDeposit).toLocaleString('vi-VN')} ₫</p>
    {appliedDeposit > 0n && <p>Cấn cọc {appliedDeposit.toLocaleString('vi-VN')} ₫. Thu thêm {amount.toLocaleString('vi-VN')} ₫.</p>}
    <div className="work-fields">
    <label className="field">Kho bán thử
      <select required value={warehouseId} disabled={disabled || sale.isPending} onChange={event => {
        setWarehouseId(event.target.value); setKey(crypto.randomUUID()); sale.reset();
      }}>
        <option value="">Chọn kho</option>
        {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
    </label>
    <label className="field">Tiền mặt xác nhận (₫)
      <input required inputMode="numeric" maxLength={18} value={cash} disabled={disabled || sale.isPending}
        onChange={event => { setCash(event.target.value.trim()); setKey(crypto.randomUUID()); sale.reset(); }} />
    </label>
    </div>
    {cash !== '' && cash !== amount.toString() && <p>Nhập đúng số tiền còn phải thu, không dùng dấu phân cách.</p>}
    {sale.error && <p role="alert">{sale.error.message}</p>}
    <div className="work-inline">
    <button type="submit" className="button" disabled={!valid || disabled || sale.isPending}>Xác nhận hóa đơn thử</button>
    <button type="button" className="button secondary" disabled={sale.isPending} onClick={() => setExpanded(false)}>Quay lại</button>
    </div>
  </form>;
}
