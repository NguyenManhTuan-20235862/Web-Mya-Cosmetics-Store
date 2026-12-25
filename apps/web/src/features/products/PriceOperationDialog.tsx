import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { api, type components } from '@mya/api-client';
import { formatVnd } from '../../shared/vnd-format.js';
import { initialDraft, manualFormula, PriceFormulaFields } from './PriceFormula.js';

export type PriceOperationTarget = components['schemas']['PriceOperationTarget'];
export type PriceAction = 'add' | 'formula';
type Input = components['schemas']['PriceOperation'];
type Preview = components['schemas']['PriceOperationPreview'];

export function PriceOperationDialog({ list, action, target, close, done }: {
  list: components['schemas']['SalePriceList']; action: PriceAction; target: PriceOperationTarget;
  close: () => void; done: (count: number) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [preview, setPreview] = useState<{ result: Preview; operation: Input } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const formula = manualFormula(draft);
  const operation: Input | null = action === 'add' ? { action, target } : formula ? { action, target, formula } : null;
  const title = action === 'add' ? 'Thêm hàng vào bảng giá' : 'Đặt giá theo công thức';
  async function requestPreview() {
    if (!operation || pending) return;
    setPending(true); setError(''); setPreview(null);
    try {
      const { data, error } = await api.POST('/api/v1/price-lists/{id}/operations/preview', {
        params: { path: { id: list.id } }, body: operation,
      });
      if (!data) throw Error(error?.detail ?? 'Không xem trước được giá.');
      setPreview({ result: data, operation });
    } catch (e) { setError(e instanceof Error ? e.message : 'Không xem trước được giá.'); }
    finally { setPending(false); }
  }
  async function apply() {
    if (!preview || pending) return;
    setPending(true); setError('');
    try {
      const { data, error } = await api.POST('/api/v1/price-lists/{id}/operations/apply', {
        params: { path: { id: list.id } }, body: { operation: preview.operation, token: preview.result.token },
      });
      if (!data) throw Error(error?.detail ?? 'Không lưu được giá.');
      await done(data.changed);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không xác nhận được kết quả. Hãy xem trước lại.');
      setPreview(null);
    } finally { setPending(false); }
  }
  return <Dialog.Root open onOpenChange={open => { if (!open && !pending) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content price-operation">
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Description>Bảng {list.name}. {target.kind === 'all' ? 'Toàn bộ kết quả bộ lọc đang kinh doanh, kể cả trang khác.' : 'Chỉ hàng hóa và đơn vị đã chọn.'}</Dialog.Description>
        {action === 'add' ? <p>{list.formula ? 'Dùng công thức đã lưu của bảng; không ghi đè giá thành viên có sẵn.' :
          'Dùng giá chung; không ghi đè giá thành viên có sẵn.'}</p> : <fieldset className="form-fields" disabled={pending}>
          <PriceFormulaFields draft={draft} change={next => { setDraft(next); setPreview(null); setError(''); }} />
        </fieldset>}
        <div className="actions">
          <button type="button" className="button secondary" disabled={!operation || pending} onClick={() => void requestPreview()}>Xem trước giá</button>
        </div>
        {preview && <div className="form-fields">
          <p role="status">{preview.result.count} dòng sẽ được xử lý. Không cập nhật dòng nào cho đến khi xác nhận.</p>
          <div className="table-scroll" role="region" aria-label="Giá xem trước" tabIndex={0}>
            <table className="data-table"><thead><tr><th scope="col">SKU / đơn vị</th><th scope="col" className="numeric">Giá trước</th><th scope="col" className="numeric">Giá sau</th></tr></thead>
              <tbody>{preview.result.rows.map(row => <tr key={row.productId + '/' + row.unitId}>
                <th scope="row">{row.sku} · {row.unitName}</th><td className="numeric">{row.beforePriceVnd === null ? 'Chưa thuộc bảng' : formatVnd(row.beforePriceVnd, '')}</td>
                <td className="numeric">{formatVnd(row.afterPriceVnd, '')}</td></tr>)}</tbody></table>
          </div>
          {preview.result.count > preview.result.rows.length && <p>Hiển thị {preview.result.rows.length} dòng đầu. Xác nhận áp dụng cho cả {preview.result.count} dòng.</p>}
        </div>}
        <div className="dialog-foot">
          {error && <p className="status-error" role="alert">{error}</p>}
          <button type="button" className="button secondary" disabled={pending} onClick={close}>Bỏ qua</button>
          <button type="button" className="button" disabled={!preview || pending} onClick={() => void apply()}>{pending ? 'Đang xử lý…' : 'Xác nhận áp dụng'}</button>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
