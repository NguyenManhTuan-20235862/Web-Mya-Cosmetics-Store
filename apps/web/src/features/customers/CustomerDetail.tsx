import { useId, useState, type KeyboardEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkRetry } from '../../app/WorkSearch.js';
import { useDocumentNote } from '../receiving/ReceiptDirectory.js';
import { CustomerDebt } from './CustomerDebt.js';
import { CustomerLocations } from './CustomerLocations.js';
import { CustomerPhoto } from './CustomerPhoto.js';
import { CustomerSalesHistory } from './CustomerSalesHistory.js';
import { CustomerSalesPeriod } from './CustomerSalesPeriod.js';
import { dateVn } from '../../shared/date-time.js';
import { askConfirm } from '../../app/confirm.js';

export type CustomerProfile = components['schemas']['CustomerDirectoryDetail'];
export type CustomerRights = {
  canReadContact: boolean; canEdit: boolean; canEditAddress: boolean; canDeactivate: boolean; canReactivate: boolean;
  debtEnabled?: boolean; salesPeriodEnabled?: boolean; canFindInvoice?: boolean; canViewReturns?: boolean;
};
const date = dateVn;
const formatDate = (value: string) => date.format(new Date(value));
const genderNames = { FEMALE: 'Nữ', MALE: 'Nam', OTHER: 'Khác' };

export function customerResult<T>(value: { data?: T | undefined; response: Response }, fallback: string): T {
  if (value.response.status === 403) {
    window.dispatchEvent(new Event('mya:permission-denied'));
    throw new Error('Bạn chưa được cấp quyền xem hồ sơ khách hàng.');
  }
  if (value.response.status === 404) throw new Error('Không tìm thấy khách hàng.');
  if (value.data === undefined) throw new Error(fallback);
  return value.data;
}

function CustomerInfo({ row, accountId, can, onEdit }: { row: CustomerProfile; accountId: string; can: CustomerRights; onEdit: (customer: CustomerProfile) => void }) {
  const cache = useQueryClient();
  const [issue, setIssue] = useState('');
  const [pending, setPending] = useState(false);
  const refresh = () => cache.invalidateQueries({ queryKey: ['customers', accountId] });
  const editable = can.canEdit && can.canReadContact;
  const note = useDocumentNote({ note: row.notes ?? '', canEditNote: editable }, async text => {
    const answer = await api.PATCH('/api/v1/customers/{id}', { params: { path: { id: row.id } },
      body: { name: row.name, notes: text.trim() || null, allowSharedPhone: false, expectedVersion: row.version } });
    if (answer.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
    if (!answer.data) throw new Error(answer.error?.detail ?? 'Không lưu được ghi chú.');
  }, () => void refresh());
  const canToggle = row.active ? can.canDeactivate : can.canReactivate;
  async function toggleStatus() {
    if (pending || !canToggle) return;
    if (!await askConfirm(row.active ? { title: 'Ngừng hoạt động khách hàng này?', message: 'Hồ sơ và lịch sử được giữ nguyên.', action: 'Ngừng hoạt động', danger: true }
      : { title: 'Kích hoạt lại khách hàng này?', action: 'Kích hoạt lại' })) return;
    setPending(true); setIssue('');
    try {
      const response = await api.PATCH('/api/v1/customers/{id}/status', {
        params: { path: { id: row.id } }, body: { active: !row.active, expectedVersion: row.version },
      });
      if (response.data) await refresh();
      else {
        if (response.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
        setIssue(response.error?.detail ?? 'Không đổi được trạng thái.');
      }
    } catch { setIssue('Mất kết nối. Vui lòng thử lại.'); }
    finally { setPending(false); }
  }
  const fields: [label: string, value: string | null | undefined, wide?: boolean][] = [
    ['Điện thoại', [row.primaryPhone, row.secondaryPhone].filter(Boolean).join(' · ')],
    ['Sinh nhật', row.birthDate ? formatDate(row.birthDate) : null], ['Giới tính', row.gender ? genderNames[row.gender] : null],
    ['Email', row.email], ['Facebook', row.facebook], ['Địa chỉ', row.profileAddress, true],
  ];
  return <div className="supplier-profile customer-profile">
    <div className="customer-head">
      {can.canReadContact && <CustomerPhoto id={row.id} name={row.name} version={row.version} hasPhoto={row.hasPhoto ?? false} canEdit={can.canEdit} updated={() => void refresh()} />}
      <div className="customer-head-text">
        <div className="supplier-title"><h3>{row.name}</h3><span>{row.code}</span>{!row.active && <span className="work-badge">Ngừng hoạt động</span>}</div>
        <dl className="supplier-meta"><div><dt>Người tạo:</dt><dd>{row.creatorName || 'Chưa có'}</dd></div><div><dt>Ngày tạo:</dt><dd>{formatDate(row.createdAt)}</dd></div></dl>
      </div>
    </div>
    {can.canReadContact && <>
      <dl className="supplier-fields customer-fields">{fields.map(([label, value, wide]) =>
        <div key={label} className={wide ? 'work-wide' : undefined}><dt>{label}</dt><dd data-empty={!value || undefined}>{value || 'Chưa có'}</dd></div>)}</dl>
      {editable ? <label className="customer-note"><ListToolbarIcon name="note" />
        <textarea aria-label="Ghi chú khách hàng" placeholder="Chưa có ghi chú" rows={note.value.includes('\n') ? 3 : 1} maxLength={1000} disabled={note.save.isPending}
          value={note.value} onChange={event => note.setValue(event.target.value)} /></label>
        : <p className="supplier-note" data-empty={!row.notes || undefined}><ListToolbarIcon name="note" /><span>{row.notes || 'Chưa có ghi chú'}</span></p>}
    </>}
    {(issue || note.save.error) && <p role="alert" className="status-error">{issue || note.save.error?.message}</p>}
    {(can.canEdit || canToggle) && <div className="supplier-foot">
      {note.changed && <button className="button secondary" type="button" disabled={note.save.isPending} onClick={note.submit}><ListToolbarIcon name="save" /> {note.save.isPending ? 'Đang lưu…' : 'Lưu ghi chú'}</button>}
      {can.canEdit && <button className="button" type="button" onClick={() => onEdit(row)}><ListToolbarIcon name="pencil" /> Chỉnh sửa</button>}
      {canToggle && <button className="button secondary" type="button" disabled={pending} onClick={() => void toggleStatus()}>
        <ListToolbarIcon name={row.active ? 'lock' : 'check'} /> {row.active ? 'Ngừng hoạt động' : 'Kích hoạt lại'}</button>}
    </div>}
  </div>;
}

export function CustomerDetail({ id, accountId, onEdit, ...can }: CustomerRights & { id: string; accountId: string; onEdit: (customer: CustomerProfile) => void }) {
  const base = useId();
  const [tab, setTab] = useState('info');
  const detail = useQuery({
    queryKey: ['customers', accountId, can.canReadContact, 'detail', id], retry: false, gcTime: 0,
    queryFn: async ({ signal }) => customerResult(await api.GET('/api/v1/customers/{id}', { params: { path: { id } }, signal }), 'Không tải được hồ sơ khách hàng.'),
  });
  const history = can.canFindInvoice || can.canViewReturns || can.salesPeriodEnabled;
  const tabs = [['info', 'Thông tin'], ...(can.canReadContact ? [['address', 'Địa chỉ nhận hàng']] : []),
    ...(history ? [['history', 'Lịch sử bán/trả hàng']] : []), ...(can.debtEnabled ? [['debt', 'Nợ cần thu từ khách']] : [])] as [string, string][];
  function move(event: KeyboardEvent, index: number) {
    const next = event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : event.key === 'ArrowRight' ? (index + 1) % tabs.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : undefined;
    if (next === undefined) return;
    event.preventDefault(); setTab(tabs[next]![0]); document.getElementById(base + tabs[next]![0])?.focus();
  }
  const row = detail.data;
  const panel = (key: string) => ({ role: 'tabpanel', id: base + key + '-panel', 'aria-labelledby': base + key, hidden: tab !== key, tabIndex: 0 });
  return <section className="supplier-detail" aria-label="Hồ sơ khách hàng">
    <div role="tablist" className="supplier-tabs" aria-label="Hồ sơ khách hàng">{tabs.map(([key, label], index) =>
      <button key={key} type="button" role="tab" id={base + key} aria-controls={base + key + '-panel'} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1}
        onClick={() => setTab(key)} onKeyDown={event => move(event, index)}>{label}</button>)}</div>
    {/* Ẩn chứ không bỏ, để ghi chú đang gõ còn nguyên khi xem tab khác. */}
    <div {...panel('info')}>
      {detail.isError ? <WorkRetry onRetry={() => void detail.refetch()}>{detail.error.message}</WorkRetry>
        : !row ? <p role="status">Đang tải hồ sơ…</p> : <CustomerInfo key={row.notes ?? ''} row={row} accountId={accountId} can={can} onEdit={onEdit} />}
    </div>
    {can.canReadContact && <div {...panel('address')}>{tab === 'address' && <CustomerLocations id={id} accountId={accountId} canEdit={can.canEditAddress} />}</div>}
    {history && <div {...panel('history')}>{tab === 'history' && <div className="supplier-history">
      {row && <CustomerSalesHistory customer={row} accountId={accountId} canViewInvoices={!!can.canFindInvoice} canViewReturns={!!can.canViewReturns} />}
      {can.salesPeriodEnabled && <CustomerSalesPeriod id={id} accountId={accountId} />}
    </div>}</div>}
    {can.debtEnabled && <div {...panel('debt')}>{tab === 'debt' && <CustomerDebt id={id} accountId={accountId} name={row?.name ?? ''} canViewInvoices={!!can.canFindInvoice} />}</div>}
  </section>;
}
