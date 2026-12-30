import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { readReceiptXlsx, type ReceiptImportItem } from './receipt-xlsx.js';

type Existing = { productId: string; unitId: string | null; sku: string };
export type ReceiptImportChoice = 'skip' | 'overwrite';
export const sameReceiptImportUnit = (existing: Existing, row: ReceiptImportItem) =>
  existing.productId === row.productId && (existing.unitId === row.unitId || (existing.unitId === null && row.isBase));

export function ReceiptImport({ lines, disabled, onApply, empty = false }: {
  lines: readonly Existing[]; disabled: boolean;
  /** Phiếu chưa có dòng nào: hiện nút chọn tệp ngay giữa bảng, chọn xong thì kiểm tra luôn. */
  empty?: boolean;
  onApply: (items: ReceiptImportItem[], choices: Record<number, ReceiptImportChoice>) => string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const [choices, setChoices] = useState<Record<number, ReceiptImportChoice>>({});
  const [applyError, setApplyError] = useState('');
  const download = useMutation({ mutationFn: async () => {
    const { data, response } = await api.GET('/api/v1/receipt-import-template', { parseAs: 'blob' });
    if (!response.ok || !(data instanceof Blob)) throw new Error('Không tải được mẫu Excel.');
    const href = URL.createObjectURL(data);
    const anchor = document.createElement('a');
    anchor.href = href; anchor.download = 'NhapHang_Mau.xlsx';
    document.body.append(anchor); anchor.click(); anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  } });
  const preview = useMutation({ mutationFn: async (chosen: File) => {
    const parsed = await readReceiptXlsx(chosen);
    if (parsed.errors.length) return { items: [], errors: parsed.errors };
    const { data, error } = await api.POST('/api/v1/receipt-import/preview', { body: { lines: parsed.lines } });
    if (!data) throw new Error(error?.detail ?? 'Không kiểm tra được tệp.');
    return data;
  } });
  const busy = preview.isPending || download.isPending;
  const ready = Boolean(preview.data?.items.length && !preview.data.errors.length);
  const reset = () => { preview.reset(); setChoices({}); setApplyError(''); };
  return <Dialog.Root open={open} onOpenChange={next => {
    if (busy) return;
    if (next) { setFile(undefined); reset(); download.reset(); }
    setOpen(next);
  }}>
    {empty ? <div className="receipt-entry-empty"><p><strong>Thêm sản phẩm từ file Excel</strong></p>
      <p>Tải về file mẫu: <button type="button" className="text-link" disabled={disabled || busy} onClick={() => download.mutate()}>{download.isPending ? 'Đang tạo mẫu…' : 'Excel file'}</button></p>
      <label className="button file-button"><ListToolbarIcon name="import" /> Chọn file dữ liệu<input type="file" className="sr-only" accept=".xlsx" disabled={disabled || busy}
        onChange={event => { const chosen = event.target.files?.item(0); event.target.value = ''; if (chosen) { setFile(chosen); reset(); setOpen(true); preview.mutate(chosen); } }} /></label>
      {download.error && !open && <p role="alert" className="status-error">{download.error.message}</p>}</div>
      : <Dialog.Trigger asChild><button type="button" className="button secondary list-toolbar-icon-button" aria-label="Nhập dòng từ Excel" title="Nhập dòng từ Excel" disabled={disabled}><ListToolbarIcon name="import" /></button></Dialog.Trigger>}
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal">
      <Dialog.Title>Nhập dòng từ Excel</Dialog.Title>
      <Dialog.Description>Dùng mẫu Store, tối đa 100 dòng. Để mã dưới dạng văn bản. Mã SKU là đơn vị cơ bản;
        với đơn vị quy đổi dùng mã SKU:ID đơn vị hiển thị trong kết quả tìm hàng. Giá trống khác giá 0.
        Loại giảm giá dùng VND hoặc %. Chỉ áp dụng vào phiếu nháp, không ghi tồn.</Dialog.Description>
      <div className="dialog-form form-fields">
        <button type="button" className="button secondary" disabled={busy} onClick={() => download.mutate()}>
          {download.isPending ? 'Đang tạo mẫu…' : 'Tải mẫu Excel'}
        </button>
        {download.error && <p role="alert" className="status-error">{download.error.message}</p>}
        <div className="field"><span>Tệp Excel (.xlsx)</span><div className="file-row">
          <label className="button secondary file-button">Chọn tệp<input type="file" className="sr-only" aria-label="Tệp Excel (.xlsx)" accept=".xlsx" disabled={busy}
            onChange={event => { setFile(event.target.files?.item(0) ?? undefined); reset(); }} /></label>
          <span>{file?.name ?? 'Chưa chọn tệp'}</span></div></div>
        <button type="button" className="button secondary" disabled={!file || busy}
          onClick={() => { if (file) { reset(); preview.mutate(file); } }}>
          {preview.isPending ? 'Đang kiểm tra…' : 'Kiểm tra tệp'}
        </button>
      </div>
      {preview.error && <p role="alert" className="status-error">{preview.error.message}</p>}
      {!!preview.data?.errors.length && <div className="status-error" role="alert">
        <p>Không áp dụng dữ liệu vì tệp có lỗi.</p><ul>{preview.data.errors.map((message, index) => <li key={index}>{message}</li>)}</ul>
      </div>}
      {ready && <div className="table-scroll" tabIndex={0} role="region" aria-label="Xem trước dòng nhập từ Excel">
        <table className="data-table"><thead><tr><th scope="col">Dòng hàng</th><th scope="col">Số lượng</th>
          <th scope="col">Đơn giá</th><th scope="col">Giảm dòng</th><th scope="col">Ghi chú</th><th scope="col">Thao tác</th></tr></thead>
          <tbody>{preview.data?.items.map(item => {
            const duplicate = lines.some(line => sameReceiptImportUnit(line, item));
            return <tr key={item.row}>
              <td>{item.row}. {item.sku} · {item.name} · {item.unitName ?? 'Đơn vị cơ bản'}{!item.active && <small> · Ngừng kinh doanh</small>}</td>
              <td>{item.quantity}</td><td>{item.unitPriceMinor ?? 'Chưa nhập'}</td>
              <td>{item.discountValue} {item.discountType === 'PERCENT' ? '%' : 'VND'}</td><td>{item.note || '—'}</td>
              <td>{duplicate ? <select aria-label={'Xử lý dòng ' + item.row + ' đã có'} value={choices[item.row] ?? 'skip'}
                onChange={event => { setApplyError(''); setChoices(current => ({
                  ...current, [item.row]: event.target.value === 'overwrite' ? 'overwrite' : 'skip',
                })); }}>
                <option value="skip">Bỏ qua dòng đã có</option><option value="overwrite">Ghi đè dòng đã có</option>
              </select> : 'Thêm dòng'}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
      {applyError && <p role="alert" className="status-error">{applyError}</p>}
      <div className="dialog-foot">
        <Dialog.Close asChild><button type="button" className="button secondary" disabled={busy}>Bỏ qua</button></Dialog.Close>
        <button type="button" className="button" disabled={!ready || busy || disabled} onClick={() => {
          if (!preview.data || !ready || disabled) return;
          const error = onApply(preview.data.items, choices);
          if (error) setApplyError(error); else setOpen(false);
        }}>Áp vào bản nháp</button>
      </div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
