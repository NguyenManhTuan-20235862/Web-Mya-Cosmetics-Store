import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSubmitOnce } from '../attributes/catalog-form.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { TableExport } from '../products/ProductCatalogExport.js';
import { receiptMoney } from '../receiving/receipt-workspace.js';
import { formatReturnDate, isUncertainReturn, purchaseReturns, type ReturnColumn, type ReturnDetail, type ReturnFilters, type ReturnRow } from './purchase-return.js';

export const returnColumnLabels: Record<ReturnColumn, string> = {
  code: 'Mã trả hàng nhập', receiptCode: 'Mã nhập hàng', completedAt: 'Ngày trả', createdAt: 'Ngày tạo',
  supplier: 'Nhà cung cấp', supplierCode: 'Mã NCC', createdByName: 'Người tạo', returnedByName: 'Người trả', note: 'Ghi chú',
  quantityTotal: 'Tổng số lượng', itemCount: 'Số mặt hàng', status: 'Trạng thái', totalMinor: 'Giá trị trả hàng',
};
export const defaultReturnColumns: ReturnColumn[] = ['code', 'completedAt', 'supplier', 'status'];

export function ReturnColumnEditor({ columns, admin, onSaved }: { columns: ReturnColumn[]; admin: boolean; onSaved: (data: { columns: ReturnColumn[] }) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ReturnColumn[]>([]);
  const once = useSubmitOnce();
  const save = useMutation({ mutationFn: purchaseReturns.saveColumns, onSuccess: data => { onSaved(data); setOpen(false); } });
  const allowed = (Object.keys(returnColumnLabels) as ReturnColumn[]).filter(key => key !== 'totalMinor' || admin);
  return <Dialog.Root open={open} onOpenChange={next => {
    if (save.isPending) return;
    if (next) { save.reset(); setDraft([...columns]); }
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button type="button" className="button secondary list-toolbar-icon-button"
      aria-label="Cấu hình cột" title="Cấu hình cột"><ListToolbarIcon name="columns" /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal">
      <Dialog.Title>Cấu hình cột phiếu trả</Dialog.Title>
      <Dialog.Description>Chọn cột và thứ tự hiển thị cho tài khoản của bạn.</Dialog.Description>
      <form onSubmit={event => { event.preventDefault(); if (draft.length && !save.isPending) once(() => save.mutateAsync(draft)); }}>
        <fieldset className="receipt-column-checks dialog-form" disabled={save.isPending}>
          <legend>Cột hiển thị</legend>
          {allowed.map(key => <label key={key}><input type="checkbox" checked={draft.includes(key)} onChange={event =>
            setDraft(current => event.target.checked ? [...current, key] : current.filter(column => column !== key))} /> {returnColumnLabels[key]}</label>)}
        </fieldset>
        <ol className="receipt-column-order" aria-label="Thứ tự cột">
          {draft.map((key, index) => <li key={key}><span>{returnColumnLabels[key]}</span>
            <div className="receipt-actions">{([-1, 1] as const).map(offset => <button key={offset} type="button"
              className="button secondary" disabled={save.isPending || index + offset < 0 || index + offset >= draft.length}
              aria-label={(offset < 0 ? 'Đưa lên: ' : 'Đưa xuống: ') + returnColumnLabels[key]} onClick={() => {
                const next = [...draft];
                [next[index], next[index + offset]] = [next[index + offset]!, next[index]!];
                setDraft(next);
              }}>{offset < 0 ? 'Lên' : 'Xuống'}</button>)}</div>
          </li>)}
        </ol>
        {save.error && <p role="alert" className="status-error">{save.error.message}</p>}
        <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
          <button type="button" className="button secondary" disabled={save.isPending} onClick={() => once(() => save.mutateAsync([]))}>Khôi phục mặc định</button>
          <button type="submit" className="button" disabled={save.isPending || !draft.length}>Lưu cột</button>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

export function ReturnExport({ ids, filters, disabled }: { ids: string[]; filters: ReturnFilters; disabled: boolean }) {
  return <TableExport title="Xuất danh sách trả hàng nhập" prefix="TraHangNhap_DanhSach" disabled={disabled}
    description={ids.length ? 'Xuất đúng ' + ids.length + ' phiếu đã chọn.' : 'Xuất toàn bộ phiếu phù hợp bộ lọc theo cột đang bật.'}
    success="Đã tạo tệp trả hàng nhập." request={format => purchaseReturns.exportFile(format, ids, filters)} />;
}

export function ReturnNoteOrCancel({ row, mode, onDone }: { row: ReturnRow; mode: 'note' | 'cancel'; onDone: () => void }) {
  const cancel = mode === 'cancel';
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const once = useSubmitOnce();
  const mutation = useMutation({
    mutationFn: () => cancel ? purchaseReturns.cancel(row.id, row.version, value.trim()) : purchaseReturns.note(row.id, row.version, value.trim()),
    onSuccess: () => { setOpen(false); onDone(); },
  });
  return <Dialog.Root open={open} onOpenChange={next => {
    if (mutation.isPending) return;
    if (next) { mutation.reset(); setValue(cancel ? '' : row.note); }
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button className={'button secondary' + (cancel ? ' work-danger' : '')} type="button">{cancel ? 'Hủy phiếu tạm' : 'Sửa ghi chú'}</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal">
      <Dialog.Title>{cancel ? 'Hủy phiếu tạm ' : 'Sửa ghi chú '}{row.code}</Dialog.Title>
      <Dialog.Description>{cancel ? 'Phiếu vẫn được lưu trong lịch sử. Hủy nháp không thay đổi kho hay công nợ.'
        : 'Chỉ cập nhật ghi chú, không sửa dòng hàng hoặc dữ liệu đã ghi sổ.'}</Dialog.Description>
      <form className="dialog-form" onSubmit={event => {
        event.preventDefault();
        if (!mutation.isPending && (!cancel || value.trim())) once(() => mutation.mutateAsync());
      }}>
        <label className="field">{cancel ? 'Lý do hủy' : 'Ghi chú'}<textarea required={cancel} value={value} maxLength={500} rows={4}
          disabled={mutation.isPending} onChange={event => setValue(event.target.value)} /></label>
        {mutation.error && <p className="status-error" role="alert">{mutation.error.message}</p>}
        <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary" disabled={mutation.isPending}>Bỏ qua</button></Dialog.Close>
          <button className={'button' + (cancel ? ' danger' : '')} type="submit" disabled={mutation.isPending || cancel && !value.trim()}>{cancel ? 'Xác nhận hủy' : 'Lưu ghi chú'}</button>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

export function CompleteReturn({ row, onDone }: { row: ReturnRow; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [retryId, setRetryId] = useState<string>();
  const once = useSubmitOnce();
  const preview = useQuery({
    queryKey: ['purchase-return-preview', row.id, row.version], enabled: open && !retryId, gcTime: 0,
    retry: false, refetchOnWindowFocus: false, queryFn: () => purchaseReturns.preview(row.id, row.version),
  });
  const mutation = useMutation({
    mutationFn: async (operationId: string) => {
      try { return await purchaseReturns.post(row.id, row.version, operationId); }
      catch (error) { setRetryId(isUncertainReturn(error) ? operationId : undefined); throw error; }
    },
    onSuccess: () => { setRetryId(undefined); setOpen(false); onDone(); },
  });
  return <Dialog.Root open={open} onOpenChange={next => {
    if (mutation.isPending) return;
    if (next && !retryId) mutation.reset();
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button type="button" className="button">Hoàn thành</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal">
      <Dialog.Title>Hoàn thành {row.code}</Dialog.Title>
      <Dialog.Description>Ghi xuất kho theo phiếu {row.receiptCode} và ghi giảm công nợ. Không tự lập phiếu thu.</Dialog.Description>
      {preview.isPending && !retryId && <p role="status">Đang kiểm tra lượng và tính giá trị trả…</p>}
      {preview.error && <div><p className="status-error" role="alert">{preview.error.message}</p>
        <button type="button" className="button secondary" onClick={() => void preview.refetch()}>Kiểm tra lại</button></div>}
      {preview.data && <dl className="receipt-metadata">
        <div><dt>Nhà cung cấp</dt><dd>{row.supplier}</dd></div>
        <div><dt>Số dòng trả</dt><dd>{preview.data.lines.length}</dd></div>
        <div><dt>Giá trị trả</dt><dd>{receiptMoney(preview.data.totalMinor)}</dd></div>
        {preview.data.debtDeltaMinor != null && <div><dt>Biến động công nợ</dt><dd>{receiptMoney(preview.data.debtDeltaMinor)}</dd></div>}
      </dl>}
      {mutation.error && <p role="alert" className="status-error">{retryId
        ? 'Chưa nhận được kết quả. Kiểm tra lại đúng yêu cầu để không xuất kho hai lần.' : mutation.error.message}</p>}
      <div className="dialog-foot">
        <Dialog.Close asChild><button className="button secondary" type="button" disabled={mutation.isPending}>Bỏ qua</button></Dialog.Close>
        <button className="button" type="button" disabled={mutation.isPending || !retryId && (!preview.data || preview.isFetching || preview.isError)}
          onClick={() => once(() => mutation.mutateAsync(retryId ?? crypto.randomUUID()))}>
          {mutation.isPending ? 'Đang ghi nhận…' : retryId ? 'Kiểm tra lại yêu cầu' : 'Xác nhận trả hàng'}
        </button>
      </div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

export function PrintReturn({ row, admin }: { row: ReturnDetail; admin: boolean }) {
  return <Dialog.Root>
    <Dialog.Trigger asChild><button className="button secondary" type="button">In phiếu trả</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal dialog-wide">
      <Dialog.Title>In phiếu {row.code}</Dialog.Title>
      <Dialog.Description>Xem trước bản in phiếu đã hoàn thành. In không ghi lại giao dịch.</Dialog.Description>
      <article className="purchase-return-print">
        <h2>Phiếu trả hàng nhập {row.code}</h2>
        <p>Phiếu nhập gốc: {row.receiptCode} · {formatReturnDate(row.completedAt)}</p>
        <p>Nhà cung cấp: {row.supplier}</p>
        <table className="data-table"><thead><tr>
          <th scope="col">Mã SKU</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th><th scope="col" className="numeric">Số lượng</th>
          {admin && <th scope="col" className="numeric">Giá trị trả</th>}
        </tr></thead><tbody>{row.lines.map(line => <tr key={line.id}>
          <td>{line.sku}</td><td>{line.name}</td><td>{line.unitName || '—'}</td><td className="numeric">{line.quantity}</td>
          {admin && <td className="numeric">{receiptMoney(line.netMinor)}</td>}
        </tr>)}</tbody></table>
        {admin && <p>Tổng giá trị trả: <strong>{receiptMoney(row.totalMinor)}</strong></p>}
        {row.note && <p>Ghi chú: {row.note}</p>}
      </article>
      <div className="dialog-foot">
        <Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        <button type="button" className="button" onClick={() => window.print()}>In</button>
      </div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
