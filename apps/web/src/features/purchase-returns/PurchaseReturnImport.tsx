import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { sourceBalance, type SourceDetail } from './purchase-return.js';
import { readPurchaseReturnXlsx, validatePurchaseReturnImport, type PurchaseReturnImportLine } from './purchase-return-xlsx.js';

export function PurchaseReturnImport({ source, occupied, onApply }: {
  source: SourceDetail; occupied: boolean; onApply: (lines: PurchaseReturnImportLine[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const eligible = source.lines.map(line => ({ id: line.id, remainingQuantity: sourceBalance(line) }));
  const download = useMutation({
    mutationFn: async () => {
      const { data, error } = await api.GET('/api/v1/purchase-return-sources/{id}/template', {
        params: { path: { id: source.id } }, parseAs: 'blob',
      });
      if (!(data instanceof Blob)) throw new Error(error?.detail ?? 'Không tải được mẫu Excel.');
      const objectUrl = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = objectUrl; link.download = 'TraHangNhap_Mau.xlsx';
      document.body.append(link);
      link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
    },
  });
  const parseSheet = useMutation({
    mutationFn: async (chosen: File) => {
      const parsed = await readPurchaseReturnXlsx(chosen);
      return parsed.errors.length ? parsed : { ...parsed, errors: validatePurchaseReturnImport(parsed.lines, eligible) };
    },
  });
  const ready = parseSheet.data && !parseSheet.data.errors.length && !!parseSheet.data.lines.length;
  const busy = parseSheet.isPending || download.isPending;
  const byId = new Map(source.lines.map(line => [line.id, line]));
  return <Dialog.Root open={open} onOpenChange={next => {
    if (busy) return;
    if (next) { setFile(undefined); parseSheet.reset(); download.reset(); }
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button type="button" className="button secondary list-toolbar-icon-button" aria-label="Nhập dòng từ Excel"
      title={occupied ? 'Chỉ nhập Excel được khi phiếu chưa có dòng nào' : 'Nhập dòng từ Excel'} disabled={occupied || !eligible.some(line => line.remainingQuantity > 0)}><ListToolbarIcon name="import" /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content receipt-modal">
      <Dialog.Title>Nhập dòng từ Excel</Dialog.Title>
      <Dialog.Description>Tải mẫu của phiếu {source.code}, điền số lượng trả và ghi chú. Không đổi ID dòng gốc; để số lượng trống nếu không trả dòng đó.</Dialog.Description>
      <div className="dialog-form form-fields">
        <button type="button" className="button secondary" disabled={busy} onClick={() => download.mutate()}>
          {download.isPending ? 'Đang tạo mẫu…' : 'Tải mẫu Excel'}
        </button>
        {download.error && <p role="alert" className="status-error">{download.error.message}</p>}
        <div className="field"><span>Tệp Excel (.xlsx)</span><div className="file-row">
          <label className="button secondary file-button">Chọn tệp<input type="file" className="sr-only" aria-label="Tệp Excel (.xlsx)" accept=".xlsx" disabled={busy}
            onChange={event => { setFile(event.target.files?.item(0) ?? undefined); parseSheet.reset(); }} /></label>
          <span>{file?.name ?? 'Chưa chọn tệp'}</span></div></div>
        <button type="button" className="button secondary" disabled={!file || busy} onClick={() => { if (file) parseSheet.mutate(file); }}>
          {parseSheet.isPending ? 'Đang kiểm tra…' : 'Kiểm tra tệp'}
        </button>
      </div>
      {parseSheet.error && <p role="alert" className="status-error">{parseSheet.error.message}</p>}
      {parseSheet.data?.errors.length ? <div className="status-error" role="alert"><p>Không áp dụng dữ liệu vì tệp có lỗi.</p>
        <ul>{parseSheet.data.errors.map((message, index) => <li key={index}>{message}</li>)}</ul>
      </div> : null}
      {ready && <div className="table-scroll" tabIndex={0} role="region" aria-label="Xem trước dòng nhập từ Excel">
        <table className="data-table"><thead><tr><th scope="col">Dòng hàng gốc</th><th scope="col">Lượng trả</th><th scope="col">Ghi chú</th></tr></thead>
          <tbody>{parseSheet.data?.lines.map(line => {
            const match = byId.get(line.receiptLineId);
            return <tr key={line.receiptLineId}><td>{match?.sku} · {match?.name} · {match?.unitName}</td><td>{line.quantity}</td><td>{line.note || '—'}</td></tr>;
          })}</tbody>
        </table>
      </div>}
      <div className="dialog-foot">
        <Dialog.Close asChild><button type="button" className="button secondary" disabled={busy}>Bỏ qua</button></Dialog.Close>
        <button type="button" className="button" disabled={!ready || busy || occupied} onClick={() => {
          if (parseSheet.data && ready && !occupied) { onApply(parseSheet.data.lines); setOpen(false); }
        }}>Áp vào bản nháp</button>
      </div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
