import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';

type CreateReceipt = components['schemas']['CreateReceipt'];
type Line = components['schemas']['CreateReceiptLine'];
type UiLine = Line & { key: string };

function newLine(): UiLine {
  return { key: crypto.randomUUID(), productId: '', quantity: 1, unitPriceMinor: '0' };
}

export function ReceiptDraftForm() {
  const cache = useQueryClient();
  const [supplier, setSupplier] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<UiLine[]>(() => [newLine()]);
  const products = useQuery({
    queryKey: ['products', ''],
    queryFn: async () => {
      const { data, error } = await api.GET('/api/v1/products');
      if (!data) throw new Error(error?.detail ?? 'Không tải được hàng hóa');
      return data;
    },
  });
  const draft = useMutation({
    mutationFn: async (body: CreateReceipt) => {
      const { data, error } = await api.POST('/api/v1/purchase-receipts', { body });
      if (!data) throw new Error(error?.detail ?? 'Không lưu được phiếu nháp');
      return data;
    },
    onSuccess: async () => {
      setSupplier('');
      setNote('');
      setLines([newLine()]);
      await cache.invalidateQueries({ queryKey: ['receipts'] });
    },
  });

  function changeLine(key: string, value: Partial<Line>) {
    setLines(current => current.map(line => line.key === key ? { ...line, ...value } : line));
  }

  return (
    <form className="card" aria-busy={draft.isPending} onSubmit={event => {
      event.preventDefault();
      if (!draft.isPending && products.data?.length) {
        draft.mutate({
          supplier,
          note,
          lines: lines.map(({ productId, quantity, unitPriceMinor }) => ({ productId, quantity, unitPriceMinor })),
        });
      }
    }}>
      <h2>Lập phiếu nhập</h2>
      <fieldset className="form-fields" disabled={draft.isPending}>
        <div className="form-row">
          <label className="field">Nhà cung cấp<input required maxLength={200} value={supplier} onChange={e => setSupplier(e.target.value)} /></label>
          <label className="field">Ghi chú<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>
        </div>
        {products.error && <p className="status-error" role="alert">{products.error.message}</p>}
        {lines.map((line, index) => (
          <div key={line.key} className="form-row line">
            <label className="field">
              Hàng hóa {index + 1}
              <select required value={line.productId} onChange={e => changeLine(line.key, { productId: e.target.value })}>
                <option value="">Chọn SKU</option>
                {products.data?.map(product => <option key={product.id} value={product.id}>{product.sku} · {product.name}</option>)}
              </select>
            </label>
            <label className="field">
              Số lượng {index + 1}
              <input type="number" min={1} max={1000000} step={1} required value={line.quantity || ''}
                onChange={e => changeLine(line.key, { quantity: Number(e.target.value) })} />
            </label>
            <label className="field">
              Đơn giá {index + 1} (₫)
              <input inputMode="numeric" pattern="[0-9]{1,12}" required value={line.unitPriceMinor}
                onChange={e => changeLine(line.key, { unitPriceMinor: e.target.value })} />
            </label>
            {lines.length > 1 && (
              <button type="button" className="button secondary"
                onClick={() => setLines(current => current.filter(item => item.key !== line.key))}>Bỏ dòng {index + 1}</button>
            )}
          </div>
        ))}
        <div className="actions">
          <button type="button" className="button secondary" disabled={lines.length >= 100}
            onClick={() => setLines(current => [...current, newLine()])}>Thêm dòng</button>
          <button type="submit" className="button" disabled={!products.data?.length}>
            {draft.isPending ? 'Đang lưu…' : 'Lưu tạm'}
          </button>
        </div>
      </fieldset>
      {draft.error && <p className="status-error" role="alert">{draft.error.message}</p>}
    </form>
  );
}
