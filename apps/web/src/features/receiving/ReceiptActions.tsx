import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@mya/api-client';
import { useSubmitOnce } from '../attributes/catalog-form.js';
import { supplierResult } from '../suppliers/supplier-directory.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { TableExport } from '../products/ProductCatalogExport.js';
import { isUncertain, receiptApi, receiptMoney, type ReceiptColumn, type ReceiptFilters, type ReceiptRow } from './receipt-workspace.js';

export const receiptColumns: Record<ReceiptColumn, string> = {
  code: 'Mã nhập hàng', completedAt: 'Thời gian nhập', createdAt: 'Thời gian tạo', supplierCode: 'Mã NCC',
  supplier: 'Nhà cung cấp', receiverName: 'Người nhập', createdByName: 'Người tạo', itemCount: 'Số mặt hàng',
  totalMinor: 'Cần trả NCC', note: 'Ghi chú', status: 'Trạng thái',
};
const defaultColumns: ReceiptColumn[] = ['code', 'completedAt', 'supplierCode', 'supplier', 'totalMinor', 'status'];
export const receiptDefaultColumns = (admin: boolean) => defaultColumns.filter(key => admin || key !== 'totalMinor');

export function ReceiptColumnsControl({ columns, admin, onSaved }: {
  columns: ReceiptColumn[]; admin: boolean; onSaved: (value: { columns: ReceiptColumn[] }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ReceiptColumn[]>([]);
  const selectOnce = useSubmitOnce();
  const mutation = useMutation({
    mutationFn: receiptApi.saveColumns,
    onSuccess: value => { onSaved(value); setOpen(false); },
  });
  const available = (Object.keys(receiptColumns) as ReceiptColumn[]).filter(key => admin || key !== 'totalMinor');
  return <Dialog.Root open={open} onOpenChange={next => {
    if (mutation.isPending) return;
    if (next) { mutation.reset(); setDraft([...columns]); }
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button type="button" className="button secondary list-toolbar-icon-button"
      aria-label="Cấu hình cột" title="Cấu hình cột"><ListToolbarIcon name="columns" /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal">
      <Dialog.Title>Cấu hình cột phiếu nhập</Dialog.Title>
      <Dialog.Description>Thứ tự cột được lưu cho tài khoản của bạn.</Dialog.Description>
      <form onSubmit={event => {
        event.preventDefault(); if (draft.length && !mutation.isPending) selectOnce(() => mutation.mutateAsync(draft));
      }}>
        <fieldset className="receipt-column-checks dialog-form" disabled={mutation.isPending}>
          <legend>Cột hiển thị</legend>
          {available.map(key => <label key={key}>
            <input type="checkbox" checked={draft.includes(key)} onChange={event =>
              setDraft(current => event.target.checked ? [...current, key] : current.filter(column => column !== key))} /> {receiptColumns[key]}
          </label>)}
        </fieldset>
        <ol className="receipt-column-order" aria-label="Thứ tự cột">
          {draft.map((key, index) => <li key={key}><span>{receiptColumns[key]}</span>
            <div className="receipt-actions">{([-1, 1] as const).map(offset => <button key={offset} type="button"
              className="button secondary" disabled={mutation.isPending || index + offset < 0 || index + offset >= draft.length}
              aria-label={(offset < 0 ? 'Đưa lên: ' : 'Đưa xuống: ') + receiptColumns[key]} onClick={() => {
                const copy = [...draft];
                [copy[index], copy[index + offset]] = [copy[index + offset]!, copy[index]!];
                setDraft(copy);
              }}>{offset < 0 ? 'Lên' : 'Xuống'}</button>)}</div>
          </li>)}
        </ol>
        {mutation.error && <p role="alert" className="status-error">{mutation.error.message}</p>}
        <div className="actions">
          <Dialog.Close asChild><button className="button secondary" type="button" disabled={mutation.isPending}>Hủy</button></Dialog.Close>
          <button type="button" className="button secondary" disabled={mutation.isPending} onClick={() => selectOnce(() => mutation.mutateAsync([]))}>Khôi phục mặc định</button>
          <button className="button" type="submit" disabled={mutation.isPending || !draft.length}>{mutation.isPending ? 'Đang lưu…' : 'Lưu cột'}</button>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

export function ReceiptExport({ ids, filters, disabled }: { ids: string[]; filters: ReceiptFilters; disabled: boolean }) {
  return <TableExport title="Xuất danh sách phiếu nhập" prefix="PhieuNhap_DanhSach" disabled={disabled}
    description={ids.length ? 'Xuất đúng ' + ids.length + ' phiếu đã chọn.' : 'Xuất toàn bộ phiếu theo bộ lọc hiện tại.'}
    success="Đã tạo tệp danh sách phiếu nhập." request={format => receiptApi.exportFile(format, ids, filters)} />;
}

export function ReceiptChangeDialog({ row, kind, onSaved }: { row: ReceiptRow; kind: 'cancel' | 'note'; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const once = useSubmitOnce();
  const mutation = useMutation({
    mutationFn: () => kind === 'cancel' ? receiptApi.cancel(row.id, row.version, value.trim()) : receiptApi.note(row.id, row.version, value),
    onSuccess: () => { setOpen(false); onSaved(); },
  });
  return <Dialog.Root open={open} onOpenChange={next => {
    if (mutation.isPending) return;
    if (next) { setValue(kind === 'note' ? row.note : ''); mutation.reset(); }
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button type="button" className={'button secondary' + (kind === 'cancel' ? ' work-danger' : '')}>{kind === 'cancel' ? 'Hủy phiếu tạm' : 'Sửa ghi chú'}</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal">
      <Dialog.Title>{kind === 'cancel' ? 'Hủy phiếu tạm ' : 'Sửa ghi chú '}{row.code}</Dialog.Title>
      <Dialog.Description>{kind === 'cancel' ? 'Phiếu vẫn lưu trong lịch sử. Hủy phiếu tạm không làm thay đổi tồn hay tiền.' : 'Chỉ ghi chú được sửa; dòng hàng, số tiền và bản phiếu cũ được giữ nguyên.'}</Dialog.Description>
      <form className="dialog-form" onSubmit={event => {
        event.preventDefault();
        if (!mutation.isPending && (kind === 'note' || value.trim())) once(() => mutation.mutateAsync());
      }}>
        <label className="field">{kind === 'cancel' ? 'Lý do hủy' : 'Ghi chú'}
          <textarea maxLength={500} rows={4} required={kind === 'cancel'} disabled={mutation.isPending}
            value={value} onChange={event => setValue(event.target.value)} />
        </label>
        {mutation.error && <p role="alert" className="status-error">{mutation.error.message}</p>}
        <div className="actions">
          <Dialog.Close asChild><button className="button secondary" type="button" disabled={mutation.isPending}>Bỏ qua</button></Dialog.Close>
          <button className="button" type="submit" disabled={mutation.isPending || (kind === 'cancel' && !value.trim())}>
            {kind === 'cancel' ? 'Xác nhận hủy phiếu' : 'Lưu ghi chú'}
          </button>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

function PostingForm({ row, onDone, onBusy }: { row: ReceiptRow; onDone: () => void; onBusy: (busy: boolean) => void }) {
  const [paid, setPaid] = useState('0');
  const [cashAccountId, setCashAccount] = useState('');
  const [retry, setRetry] = useState<{ expectedVersion: number; operationId: string; paidVnd?: string; cashAccountId?: string }>();
  const [validation, setValidation] = useState('');
  const submitOnce = useSubmitOnce();
  const preview = useQuery({
    queryKey: ['receipt-post-preview', row.id, row.version], gcTime: 0, retry: false, refetchOnWindowFocus: false,
    queryFn: () => receiptApi.preview(row.id, row.version),
  });
  const post = useMutation({
    mutationFn: async (body: NonNullable<typeof retry>) => {
      try { return await receiptApi.post(row.id, body); }
      catch (error) { setRetry(isUncertain(error) ? body : undefined); throw error; }
    },
    onMutate: () => onBusy(true),
    onSuccess: onDone,
    onSettled: () => onBusy(false),
  });
  const data = preview.data;
  if (preview.error) return <p className="status-error" role="alert">{preview.error.message}</p>;
  if (!data) return <p role="status">Đang kiểm tra phiếu và tính tổng…</p>;

  const accounts = data.cashAccounts ?? [];
  const validPaid = /^[0-9]{1,18}$/u.test(paid) && BigInt(paid) <= BigInt(data.payableVnd);
  const due = validPaid ? (BigInt(data.payableVnd) - BigInt(paid)).toString() : null;
  return <form className="dialog-form" onSubmit={event => {
    event.preventDefault();
    if (post.isPending) return;
    if (retry) { submitOnce(() => post.mutateAsync(retry)); return; }
    if (!validPaid || (BigInt(paid) > 0n && !cashAccountId)) { setValidation('Kiểm tra số tiền trả và chọn quỹ thanh toán.'); return; }
    setValidation('');
    const body = { expectedVersion: data.version, operationId: crypto.randomUUID(), paidVnd: paid,
      ...(BigInt(paid) > 0n ? { cashAccountId } : {}) };
    submitOnce(() => post.mutateAsync(body));
  }}>
    <dl className="receipt-metadata">
      <div><dt>Tiền hàng</dt><dd>{receiptMoney(data.merchandiseVnd)}</dd></div>
      <div><dt>Giảm toàn phiếu</dt><dd>{receiptMoney(data.discountVnd)}</dd></div>
      <div><dt>Cần trả NCC</dt><dd>{receiptMoney(data.payableVnd)}</dd></div>
      <div><dt>Nợ tăng thêm</dt><dd>{receiptMoney(due)}</dd></div>
    </dl>
    <fieldset className="form-fields" disabled={post.isPending || !!retry}>
      <label className="field">Tiền trả ngay (₫)<input inputMode="numeric" value={paid} readOnly={!accounts.length}
        onChange={event => { setPaid(event.target.value); setValidation(''); }} /></label>
      {accounts.length > 0 && <label className="field">Quỹ thanh toán
        <select value={cashAccountId} onChange={event => setCashAccount(event.target.value)}>
          <option value="">Chọn nếu trả ngay</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
        </select>
      </label>}
    </fieldset>
    {!accounts.length && <p>Phiếu này chưa có quỹ được phép dùng. Chỉ có thể hoàn thành với tiền trả ngay bằng 0.</p>}
    {validation && <p className="status-error" role="alert">{validation}</p>}
    {post.error && <p className="status-error" role="alert">{retry ? 'Chưa nhận được kết quả. Kiểm tra lại đúng yêu cầu này để tránh ghi trùng.' : post.error.message}</p>}
    <div className="actions">
      <Dialog.Close asChild><button className="button secondary" type="button" disabled={post.isPending}>Quay lại</button></Dialog.Close>
      <button className="button" type="submit" disabled={post.isPending}>
        {post.isPending ? 'Đang xác nhận…' : retry ? 'Kiểm tra lại' : 'Xác nhận nhập kho'}
      </button>
    </div>
  </form>;
}

export function ReceiptComplete({ row, onDone }: { row: ReceiptRow; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const once = useSubmitOnce();
  const complete = useMutation({
    mutationFn: async () => supplierResult(await api.POST('/api/v1/purchase-receipts/{id}/complete',
      { params: { path: { id: row.id } } }), 'Không hoàn thành được phiếu cũ.'),
    onSuccess: () => { setOpen(false); onDone(); },
  });
  return <Dialog.Root open={open} onOpenChange={next => { if (!busy && !complete.isPending) { setOpen(next); if (next) complete.reset(); } }}>
    <Dialog.Trigger asChild><button type="button" className="button">Hoàn thành</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal">
      <Dialog.Title>Hoàn thành phiếu {row.code}</Dialog.Title>
      <Dialog.Description>{row.workspace ? 'Kiểm tra số tiền trước khi ghi kho và sổ công nợ.'
        : 'Phiếu theo luồng cũ. Xác nhận để ghi tăng tồn theo dữ liệu trên phiếu.'}</Dialog.Description>
      {row.workspace ? <PostingForm row={row} onBusy={setBusy} onDone={() => { setOpen(false); onDone(); }} /> :
        <div className="actions">
          {complete.error && <p className="status-error" role="alert">{complete.error.message}</p>}
          <Dialog.Close asChild><button type="button" className="button secondary" disabled={complete.isPending}>Quay lại</button></Dialog.Close>
          <button className="button" type="button" disabled={complete.isPending} onClick={() => once(() => complete.mutateAsync())}>Xác nhận nhập kho</button>
        </div>}
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
