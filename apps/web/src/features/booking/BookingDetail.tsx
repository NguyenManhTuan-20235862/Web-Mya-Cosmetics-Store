import { useId, useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { formatVnd } from '../cashbook/cashbook-request.js';
import { PrintSnapshotLinks } from '../common-files/PrintSnapshotLinks.js';
import { CustomerSourceLink } from '../orders/document-links.js';
import { SalesLines } from '../orders/SalesLines.js';
import { SellerEdit } from '../orders/SellerSelect.js';
import { TableExport } from '../products/ProductCatalogExport.js';
import { BookingDelivery } from './BookingDelivery.js';
import { BookingDepositPanel } from './BookingDepositPanel.js';
import { BookingEditor } from './BookingEditor.js';
import { BookingLifecycle } from './BookingLifecycle.js';
import { dateTimeVn } from '../../shared/date-time.js';

export type Booking = components['schemas']['BookingListItem'];
export const statuses = { DRAFT: 'Phiếu tạm', OPEN: 'Phiếu đặt mở', CANCELLED: 'Đã hủy', COMPLETED: 'Đã lập hóa đơn', MERGED: 'Đã gộp', FINISHED: 'Đã kết thúc' } as const;
export const tones = { DRAFT: undefined, OPEN: 'info', CANCELLED: 'error', COMPLETED: 'success', MERGED: undefined, FINISHED: undefined } as const;
export type BookingRights = { accountId: string; canCreate: boolean; canCancel: boolean; canViewCustomers: boolean; canReadContact: boolean; canCreateCustomer: boolean;
  /** Được vào trang Bán hàng để lập và xử lý phiếu. */ canSell: boolean; canSnapshotPrint: boolean; canViewProducts: boolean; canViewInactive: boolean; canSettings: boolean; canExport: boolean; staff: boolean; canCollect: boolean };
const stamp = dateTimeVn;
export const when = (value: string | null | undefined) => value ? stamp.format(new Date(value)) : '—';
const localTime = (value: string | null | undefined) => value ? new Date(Date.parse(value) + 7 * 3600_000).toISOString().slice(0, 16) : '';

export function amounts(booking: Booking) {
  let gross = 0n, net = 0n;
  for (const line of booking.lines) {
    const value = BigInt(line.quantity) * BigInt(line.unitPriceVnd);
    gross += value; net += line.netVnd === undefined ? value : BigInt(line.netVnd);
  }
  return { gross, net };
}
const Info = ({ title, children }: { title: string; children: ReactNode }) => <div><dt>{title}</dt><dd>{children}</dd></div>;

export function BookingDetail({ booking, can, warehouses, reloading, onReload, onChanged, onCopy, copying }: {
  booking: Booking; can: BookingRights; warehouses: { id: string; name: string }[]; reloading: boolean; onReload: () => Promise<boolean>;
  onChanged: (message?: string) => Promise<unknown>; onCopy: () => void; copying: boolean;
}) {
  const [tab, setTab] = useState<'info' | 'deposit'>('info'), [editing, setEditing] = useState(false), [revision, setRevision] = useState(0);
  const { gross, net } = amounts(booking);
  const deposit = !can.staff && booking.status !== 'DRAFT' && !!booking.version;
  const address = can.canReadContact ? booking.customer?.shippingAddress : undefined;
  const name = booking.customer === null ? 'Khách lẻ' : can.canViewCustomers && booking.customer ? booking.customer.name : 'Khách được ẩn';
  return <article className="work-detail work-doc" aria-label={'Chi tiết phiếu đặt ' + booking.code}>
    <div className="work-tabs invoice-tabs">
      <button type="button" aria-pressed={tab === 'info'} onClick={() => setTab('info')}>Thông tin</button>
      {deposit && <button type="button" aria-pressed={tab === 'deposit'} onClick={() => setTab('deposit')}>Đặt cọc</button>}
    </div>
    {/* Ẩn chứ không bỏ, để nội dung đang sửa còn nguyên khi xem tab khác. */}
    <div className="work-detail work-doc invoice-info" hidden={tab !== 'info'}>
      <div className="work-detail-head"><h3><CustomerSourceLink id={booking.customer?.id} allowed={can.canViewCustomers} label={name} /></h3>
        <span>{booking.code}</span><span className="work-badge" data-tone={tones[booking.status]}>{statuses[booking.status]}</span></div>
      <dl className="work-doc-facts">
        {booking.creator && <Info title="Người tạo:">{booking.creator}</Info>}
        <SellerEdit key={booking.id + booking.sellerId} kind="booking" id={booking.id} current={booking} allowed={can.canSettings && ['DRAFT', 'OPEN'].includes(booking.status)} />
        <Info title="Ngày đặt:">{when(booking.bookedAt ?? booking.createdAt)}</Info>
        {!!booking.bookedAt && when(booking.bookedAt) !== when(booking.createdAt) && <Info title="Ngày lập:">{when(booking.createdAt)}</Info>}
      </dl>
      <dl className="work-doc-facts">
        {can.canViewCustomers && booking.customer && <Info title="Mã KH:">{booking.customer.code}</Info>}
        {can.canReadContact && booking.customer?.primaryPhone && <Info title="Điện thoại:">{booking.customer.primaryPhone}</Info>}
        <Info title="Bảng giá:">{booking.priceListName ?? 'Bảng giá chung'}</Info>
        {!booking.canEdit && <Info title="Dự kiến giao:">{booking.expectedAt ? when(booking.expectedAt) : 'Chưa chọn'}</Info>}
        {booking.originOrderCode && <Info title="Mã đơn web:">{booking.originOrderCode}</Info>}
        {booking.finishReason && <Info title="Lý do kết thúc:">{booking.finishReason}</Info>}
        {booking.mergedIntoId && <Info title="Phiếu gộp:"><Link className="text-link" to={'/orders/bookings?id=' + booking.mergedIntoId}>Mở phiếu gộp</Link></Info>}
      </dl>
      {address && <dl className="work-doc-facts"><Info title="Giao đến:">{address.recipient} · {address.phone} · {address.addressLine}, {address.ward}, {address.province}</Info></dl>}
      {editing && booking.canEdit && booking.version ? <BookingEditor key={booking.id + ':' + revision} accountId={can.accountId} canReadContact={can.canReadContact} canCreateCustomer={can.canCreateCustomer}
        reloading={reloading} onReload={async () => { if (await onReload()) setRevision(previous => previous + 1); }} booking={{ ...booking, version: booking.version }}
        onClose={() => { setEditing(false); void onChanged(); }} onDone={async () => { setEditing(false); await onChanged('Đã lưu ' + booking.code); }} />
        : <BookingEnd key={booking.id + ':' + booking.version} booking={booking} can={can} gross={gross} net={net} warehouses={warehouses} onChanged={onChanged}
          onEdit={() => setEditing(true)} onDeposit={() => setTab('deposit')} onCopy={onCopy} copying={copying} />}
    </div>
    {deposit && tab === 'deposit' && <BookingDepositPanel key={booking.id + ':' + booking.version} id={booking.id} version={booking.version} gross={net} disabled={false}
      allowActions={!!(booking.canConvert || booking.canConvertDelivery || booking.hasPendingDeposit)} onChanged={() => onChanged()} />}
  </article>;
}

function BookingEnd({ booking, can, gross, net, warehouses, onChanged, onEdit, onDeposit, onCopy, copying }: {
  booking: Booking; can: BookingRights; gross: bigint; net: bigint; warehouses: { id: string; name: string }[];
  onChanged: (message?: string) => Promise<unknown>; onEdit: () => void; onDeposit: () => void; onCopy: () => void; copying: boolean;
}) {
  const form = useId(), start = localTime(booking.expectedAt);
  const [note, setNote] = useState(booking.note), [expectedAt, setExpectedAt] = useState(start);
  const [cancelling, setCancelling] = useState(false), [reason, setReason] = useState('');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const editable = !!booking.canEdit && !!booking.version, changed = note !== booking.note || expectedAt !== start;
  const act = useMutation({
    mutationFn: async (kind: 'save' | 'open' | 'cancel') => {
      const path = { id: booking.id };
      // Chỉ đổi ghi chú và giờ giao; số lượng gửi lại y nguyên vì máy chủ cần đủ dòng.
      const result = kind === 'save' ? await api.PATCH('/api/v1/bookings/{id}', { params: { path }, body: { requestId, expectedVersion: booking.version, note,
        ...(expectedAt !== start && { expectedAt: expectedAt ? expectedAt + ':00+07:00' : null }),
        lines: booking.lines.map(line => ({ productId: line.productId, ...(line.id && { lineId: line.id }), quantity: line.quantity })) } })
        : kind === 'open' ? await api.POST('/api/v1/bookings/{id}/open', { params: { path } })
          : await api.POST('/api/v1/bookings/{id}/cancel', { params: { path }, body: { reason } });
      if (!result.data) {
        if (result.response.status >= 400 && result.response.status < 500) setRequestId(crypto.randomUUID());
        throw new Error(result.error?.detail ?? 'Không lưu được phiếu đặt.');
      }
      return result.data;
    },
    onSuccess: (data, kind) => onChanged(kind === 'save' ? 'Đã lưu ' + data.code : data.code + ': ' + statuses[data.status]),
  });
  const busy = act.isPending, process = booking.canConvert || booking.canConvertDelivery;
  return <>
    <SalesLines discounts showStopped={booking.status === 'OPEN'} canViewProducts={can.canViewProducts} includeInactive={can.canViewInactive}
      lines={booking.lines.map(line => ({ ...line, id: line.id ?? line.productId, unitName: line.unit, ...(line.active === false && !can.canViewInactive && { currentSku: null }) }))} />
    <div className="work-doc-summary">
      <form id={form} className="work-doc-note" onSubmit={event => { event.preventDefault(); if (editable && changed && !busy) act.mutate('save'); }}>
        <textarea aria-label="Ghi chú phiếu đặt" placeholder={editable ? 'Ghi chú' : 'Chưa có ghi chú'} maxLength={500} readOnly={!editable} disabled={busy} value={note} onChange={event => setNote(event.target.value)} />
        {editable && <label className="booking-expected">Dự kiến giao <input type="datetime-local" value={expectedAt} disabled={busy} onChange={event => setExpectedAt(event.target.value)} /></label>}
      </form>
      <dl className="work-totals" aria-label="Tổng phiếu đặt">
        <Info title={'Tổng tiền hàng (' + booking.lines.reduce((sum, line) => sum + line.quantity, 0).toLocaleString('vi-VN') + ')'}>{formatVnd(String(gross))}</Info>
        <Info title="Giảm giá">{formatVnd(String(gross - net))}</Info>
        <Info title="Tổng cộng"><strong>{formatVnd(String(net))}</strong></Info>
        {booking.paidVnd !== undefined && <Info title="Khách đã trả">{formatVnd(booking.paidVnd)}</Info>}
        {booking.hasPendingDeposit && <Info title="Còn cọc chưa hoàn">{!can.staff && booking.availableDepositVnd != null ? formatVnd(booking.availableDepositVnd) : 'Chờ Admin hoàn tiền'}</Info>}
      </dl>
    </div>
    {act.error && <p role="alert" className="status-error">{act.error.message}</p>}
    {booking.customerChangeReason && !booking.canChangeCustomer && !booking.canEdit && booking.status === 'OPEN' && <p className="work-hint">{booking.customerChangeReason}</p>}
    {can.canSnapshotPrint && booking.status !== 'DRAFT' && <PrintSnapshotLinks kind="BOOKING" id={booking.id} revision={booking.version ?? undefined} />}
    {!can.canSell && booking.canConvertDelivery && !!booking.version && <BookingDelivery staff={can.staff} canReadContact={can.canReadContact} canCollect={can.canCollect} booking={{ ...booking, version: booking.version }}
      warehouses={warehouses} onSuccess={async code => { await onChanged('Đã lập ' + code); }} />}
    {cancelling ? <form className="work-form booking-cancel" onSubmit={event => { event.preventDefault(); if (reason.trim() && !busy) act.mutate('cancel'); }}>
      <p>Hủy phiếu sẽ bỏ nhu cầu khách đặt, không đổi tồn kho hay số tiền.</p>
      <label className="field">Lý do hủy {booking.code}<textarea autoFocus value={reason} required maxLength={500} disabled={busy} onChange={event => setReason(event.target.value)} /></label>
      <div className="work-inline"><button type="submit" className="button work-danger" disabled={!reason.trim() || busy}>Xác nhận hủy</button>
        <button type="button" className="button secondary" disabled={busy} onClick={() => setCancelling(false)}>Quay lại</button></div>
    </form> : <BookingLifecycle booking={booking} admin={can.canSettings} onChanged={() => onChanged()} start={<>
      {can.canCancel && booking.canCancel && (!booking.hasDeposit || !can.staff) && <button type="button" className="button secondary" disabled={busy}
        title={booking.hasDeposit ? 'Phiếu có cọc: chọn hoàn hoặc giữ cọc khi hủy' : undefined} onClick={() => booking.hasDeposit ? onDeposit() : setCancelling(true)}><ListToolbarIcon name="trash" /> Hủy</button>}
      {can.canCreate && (can.canSell ? <Link className="button secondary" to={'/orders/pos?mode=booking&copy=' + booking.id}><ListToolbarIcon name="copy" /> Sao chép</Link>
        : <button type="button" className="button secondary" disabled={busy || copying} onClick={onCopy}><ListToolbarIcon name="copy" /> Sao chép</button>)}
      {can.canExport && <TableExport title={'Xuất phiếu đặt ' + booking.code} description="Xuất riêng phiếu đặt này." prefix="DatHang" success="Đã tạo tệp phiếu đặt."
        request={format => api.POST('/api/v1/bookings/export', { parseAs: 'blob', body: { format, scope: 'selected', ids: [booking.id], filters: {} } })} />}
    </>}>
      {can.canCreate && booking.canOpen && <button type="button" className="button" disabled={busy || changed} title={changed ? 'Lưu thay đổi trước' : undefined} onClick={() => act.mutate('open')}><ListToolbarIcon name="check" /> Mở phiếu đặt</button>}
      {can.canSell && process && <Link className="button" to={'/orders/pos?booking=' + booking.id}><ListToolbarIcon name="bag" /> Xử lý đơn hàng</Link>}
      {editable && <button type="submit" form={form} className="button secondary" title="Lưu ghi chú và giờ giao" disabled={!changed || busy}><ListToolbarIcon name="save" /> Lưu</button>}
      {editable && <button type="button" className="button secondary" disabled={busy} onClick={onEdit}><ListToolbarIcon name="pencil" /> Chỉnh sửa</button>}
    </BookingLifecycle>}
  </>;
}
