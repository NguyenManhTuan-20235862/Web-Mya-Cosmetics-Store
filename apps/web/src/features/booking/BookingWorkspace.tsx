import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@mya/api-client';
import { BookingCashTest } from './BookingCashTest.js';
import { BookingCustomerPicker, BookingCustomerSummary, type BookingSelection } from './BookingCustomer.js';
import { listProductCatalogPage } from '../products/product-catalog.js';

type Line = { id: string; sku: string; name: string; quantity: string };
const statuses = { DRAFT: 'Phiếu tạm', OPEN: 'Phiếu đặt mở', CANCELLED: 'Đã hủy', COMPLETED: 'Đã lập hóa đơn' } as const;

export function BookingWorkspace({ accountId, canCreate, canCancel, canViewCustomers, canReadContact }: {
  accountId: string; canCreate: boolean; canCancel: boolean; canViewCustomers: boolean; canReadContact: boolean;
}) {
  const queryClient = useQueryClient();
  const cacheKey = ['bookings', accountId, canViewCustomers, canReadContact];
  const [selection, setSelection] = useState<BookingSelection>();
  const [search, setSearch] = useState('');
  const [targetSearch, setTargetSearch] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [note, setNote] = useState('');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const list = useQuery({ queryKey: cacheKey, gcTime: 0, queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/bookings', { signal });
    if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu đặt.');
    return data;
  } });
  const picker = useQuery({
    queryKey: ['booking-picker', accountId, targetSearch], enabled: canCreate && targetSearch.length > 0,
    queryFn: ({ signal }) => listProductCatalogPage({ q: targetSearch, page: 1, pageSize: 20,
      businessStatus: 'active', directSale: 'yes' }, signal),
  });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: cacheKey }),
    queryClient.invalidateQueries({ queryKey: ['product-catalog'] }), queryClient.invalidateQueries({ queryKey: ['products'] })]);
  const put = useMutation({
    mutationFn: async (operation: { type: 'draft' } | { type: 'open' | 'cancel'; id: string }) => {
      const result = operation.type === 'draft'
        ? await api.POST('/api/v1/bookings', { body: {
          requestId, note, lines: lines.map(line => ({ productId: line.id, quantity: Number(line.quantity) })),
          ...(selection && { customerId: selection.customer.id }),
          ...(selection?.shippingAddressId && { shippingAddressId: selection.shippingAddressId }),
        } })
        : operation.type === 'open'
          ? await api.POST('/api/v1/bookings/{id}/open', { params: { path: { id: operation.id } } })
          : await api.POST('/api/v1/bookings/{id}/cancel', { params: { path: { id: operation.id } }, body: { reason } });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không lưu được phiếu đặt.');
      return result.data;
    },
    onSuccess: async (data, operation) => {
      setMessage(data.code + ': ' + statuses[data.status]);
      if (operation.type === 'draft') { setSelection(undefined); setLines([]); setNote(''); setRequestId(crypto.randomUUID()); }
      if (operation.type === 'cancel') { setCancelId(null); setReason(''); }
      await refresh();
    },
    onError: error => setFailure(error.message),
  });
  const submit = (operation: Parameters<typeof put.mutate>[0]) => {
    setFailure(''); setMessage(''); put.mutate(operation);
  };
  const canSave = lines.length > 0 && lines.every(line => /^\d+$/u.test(line.quantity) &&
    Number(line.quantity) > 0 && Number(line.quantity) <= 1_000_000);
  return (
    <div className="card booking-workspace">
      <h1>Phiếu đặt</h1>
      <p>Phiếu đặt không giữ hay trừ tồn. Lập hoặc mở phiếu đặt không ghi nhận thanh toán.</p>
      {message && <p role="status">{message}</p>}
      {failure && <p role="alert">{failure}</p>}
      {canCreate && <section aria-labelledby="booking-new">
        <h2 id="booking-new">Lập phiếu tạm</h2>
        {canViewCustomers ? <BookingCustomerPicker key={requestId} accountId={accountId} canReadContact={canReadContact}
          selection={selection} onChange={setSelection} busy={put.isPending} /> : <p>Khách lẻ</p>}
        <form onSubmit={event => { event.preventDefault(); setTargetSearch(search.trim()); }} className="form-fields">
          <label className="field">Tìm theo SKU hoặc tên
            <input value={search} onChange={event => setSearch(event.target.value)} maxLength={100} />
          </label>
          <button type="submit" className="button secondary" disabled={!search.trim() || put.isPending}>Tìm hàng</button>
        </form>
        {targetSearch && picker.isPending && <p role="status">Đang tìm hàng…</p>}
        {targetSearch && picker.isError && <p role="alert">Không tải được hàng bán trực tiếp.</p>}
        {picker.data && <ul aria-label="Kết quả tìm hàng">
          {picker.data.items.flatMap(group => group.skus).map(product => <li key={product.id}>
            <button type="button" className="text-link" disabled={put.isPending || lines.some(line => line.id === product.id) || lines.length >= 100}
              onClick={() => setLines(previous => [...previous, { id: product.id, sku: product.sku, name: product.name, quantity: '1' }])}>
              Thêm {product.sku} · {product.name}
            </button>
          </li>)}
        </ul>}
        {picker.data?.totalSkus === 0 && <p>Không có SKU đang kinh doanh và bán trực tiếp.</p>}
        <form className="form-fields" onSubmit={event => { event.preventDefault(); if (canSave) submit({ type: 'draft' }); }}>
          {lines.map(line => <div className="actions" key={line.id}>
            <label className="field">Số lượng {line.sku} (đơn vị cơ bản)
              <input type="number" value={line.quantity} required min={1} max={1_000_000} disabled={put.isPending}
                onChange={event => setLines(previous => previous.map(current => current.id === line.id ? { ...current, quantity: event.target.value } : current))} />
            </label>
            <button type="button" className="button secondary" disabled={put.isPending} aria-label={'Bỏ ' + line.name}
              onClick={() => setLines(previous => previous.filter(current => current.id !== line.id))}>Bỏ</button>
          </div>)}
          <label className="field">Ghi chú
            <textarea value={note} maxLength={500} disabled={put.isPending} onChange={event => setNote(event.target.value)} />
          </label>
          <button type="submit" className="button" disabled={!canSave || put.isPending}>Lưu phiếu tạm</button>
        </form>
      </section>}
      <section aria-labelledby="booking-list">
        <h2 id="booking-list">Phiếu đặt gần đây</h2>
        {list.isPending && <p role="status">Đang tải phiếu đặt…</p>}
        {list.isError && <><p role="alert">{list.error.message}</p>
          <button type="button" className="button secondary" onClick={() => void list.refetch()}>Thử lại</button></>}
        {list.data?.items.length === 0 && <p>Chưa có phiếu đặt.</p>}
        {list.data?.items.map(booking => <article key={booking.id}>
          <h3>{booking.code} · {statuses[booking.status]}</h3>
          <BookingCustomerSummary customer={booking.customer} canViewCustomers={canViewCustomers} canReadContact={canReadContact} />
          {booking.note && <p>{booking.note}</p>}
          <ul>{booking.lines.map(line => <li key={line.productId}>{line.sku} · {line.name} · {line.quantity} {line.unit}</li>)}</ul>
          <div className="actions">
            {canCreate && booking.canOpen &&
              <button type="button" className="button" disabled={put.isPending} onClick={() => submit({ type: 'open', id: booking.id })}>Mở phiếu đặt</button>}
            {canCancel && booking.canCancel && cancelId !== booking.id &&
              <button type="button" className="button secondary" disabled={put.isPending} onClick={() => { setCancelId(booking.id); setReason(''); }}>Hủy phiếu</button>}
          </div>
          {booking.canConvert && !!list.data?.cashWarehouses?.length &&
            <BookingCashTest bookingId={booking.id} code={booking.code} warehouses={list.data.cashWarehouses}
              disabled={put.isPending || cancelId === booking.id}
              amount={booking.lines.reduce((total, line) => total + BigInt(line.quantity) * BigInt(line.unitPriceVnd), 0n)}
              onSuccess={async code => { setFailure(''); setMessage('Đã ghi hóa đơn thử ' + code); await refresh(); }} />}
          {cancelId === booking.id && <form className="form-fields" onSubmit={event => {
            event.preventDefault(); if (reason.trim()) submit({ type: 'cancel', id: booking.id });
          }}>
            <label className="field">Lý do hủy {booking.code}
              <textarea value={reason} required maxLength={500} onChange={event => setReason(event.target.value)} disabled={put.isPending} />
            </label>
            <button type="submit" className="button" disabled={!reason.trim() || put.isPending}>Xác nhận hủy</button>
            <button type="button" className="button secondary" disabled={put.isPending} onClick={() => setCancelId(null)}>Quay lại</button>
          </form>}
        </article>)}
      </section>
      <Link to="/products">Quay về Hàng hóa</Link>
    </div>
  );
}
