import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';

import { MoneyInput } from '../../app/MoneyInput.js';
import { SupplierEditor } from '../suppliers/SupplierEditor.js';
import { supplierKeys, supplierResult, type Supplier } from '../suppliers/supplier-directory.js';

type CreateReceipt = components['schemas']['CreateReceipt'];
type Line = components['schemas']['CreateReceiptLine'];
type UiLine = Omit<Line,'unitId'> & { key: string; unitId?: string | undefined };

function ReceiptUnit({ productId, index, unitId, onChange }: { productId: string; index: number; unitId?: string | undefined; onChange: (id: string | undefined) => void }) {
  const options = useQuery({ queryKey: ['products','receiving-units',productId], enabled: Boolean(productId), retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/products/{id}/receiving-units', { params: { path: { id: productId } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được đơn vị nhập.');
      return data;
    },
  });
  if (!productId) return null;
  if (options.isError) return <button type="button" className="button secondary" onClick={() => void options.refetch()}>Tải lại đơn vị nhập</button>;
  if (options.isPending) return <p>Đang tải đơn vị nhập…</p>;
  const base = options.data.find(unit => unit.factor === 1);
  if (!base && !options.data.length) return null;
  return <label className="field">Đơn vị nhập {index}<select aria-label={'Đơn vị nhập ' + index} value={unitId ?? ''}
    onChange={event => onChange(event.target.value || undefined)}>
    <option value="">{base?.name ?? 'Đơn vị cơ bản'}</option>
    {unitId && !options.data.some(unit => unit.unitId === unitId) && <option value={unitId}>Đơn vị đã ngừng dùng</option>}
    {options.data.filter(unit => unit.factor > 1).map(unit => <option key={unit.unitId} value={unit.unitId}>
      {unit.name} · {unit.factor} {base?.name ?? 'đơn vị cơ bản'}
    </option>)}
  </select></label>;
}

function newLine(): UiLine {
  return { key: crypto.randomUUID(), productId: '', quantity: 1, unitPriceMinor: '0' };
}

export function ReceiptDraftForm({ accountId, canSelectSupplier, canCreateSupplier }: {
  accountId: string; canSelectSupplier: boolean; canCreateSupplier: boolean;
}) {
  const cache = useQueryClient();
  const [supplier, setSupplier] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier>();
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [choosingSupplier, setChoosingSupplier] = useState(false);
  const [lookup, setLookup] = useState('');
  const [lookupPage, setLookupPage] = useState(1);
  const supplierInput = useRef<HTMLInputElement>(null);
  const supplierAdd = useRef<HTMLButtonElement>(null);
  const keys = supplierKeys(accountId, canCreateSupplier);
  const options = useQuery({
    queryKey: ['receiving-suppliers', accountId, canCreateSupplier, lookup, lookupPage],
    enabled: canSelectSupplier && choosingSupplier,
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/suppliers', {
      params: { query: { q: lookup.trim(), page: lookupPage, pageSize: 20 } }, signal,
    }), 'Không tải được danh sách nhà cung cấp.'),
  });
  function acceptSupplier(record: Supplier) {
    setSelectedSupplier(record); setSupplier(record.name); setChoosingSupplier(false);
    requestAnimationFrame(() => supplierInput.current?.focus());
  }

  const [note, setNote] = useState('');
  const [lines, setLines] = useState<UiLine[]>(() => [newLine()]);
  const products = useQuery({
    queryKey: ['products', 'receiving-picker'],
    queryFn: async () => {
      const { data, error } = await api.GET('/api/v1/products', { params: { query: { usage: 'receiving' } } });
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
      setSelectedSupplier(undefined); setChoosingSupplier(false);
      setNote('');
      setLines([newLine()]);
      await cache.invalidateQueries({ queryKey: ['receipts'] });
    },
  });

  function changeLine(key: string, value: Partial<UiLine>) {
    setLines(current => current.map(line => line.key === key ? { ...line, ...value } : line));
  }

  return (
    <><form className="card" aria-busy={draft.isPending} onSubmit={event => {
      event.preventDefault();
      if (!draft.isPending && !addingSupplier && products.data?.length) {
        draft.mutate({
          ...(canSelectSupplier && selectedSupplier ? { supplierId: selectedSupplier.id } : { supplier }),
          note,
          lines: lines.map(({ productId, quantity, unitPriceMinor, unitId }) => ({ productId, quantity, unitPriceMinor, ...(unitId ? { unitId } : {}) })),
        });
      }
    }}>
      <h2>Lập phiếu nhập</h2>
      <fieldset className="form-fields" disabled={draft.isPending}>
        <div className="form-row">
          <div>
            <label className="field">Nhà cung cấp<input ref={supplierInput} required maxLength={200} value={supplier}
              onChange={event => { setSupplier(event.target.value); setSelectedSupplier(undefined); }} /></label>
            {canSelectSupplier && selectedSupplier && <p role="status">Đã chọn từ danh bạ{selectedSupplier.code ? ': ' + selectedSupplier.code : '.'}</p>}
            {(canSelectSupplier || canCreateSupplier) && <div className="actions">
              {canSelectSupplier && <button type="button" className="button secondary" aria-expanded={choosingSupplier}
                onClick={() => { setLookup(''); setLookupPage(1); setChoosingSupplier(open => !open); }}>
                {choosingSupplier ? 'Đóng danh bạ' : 'Chọn từ danh bạ'}
              </button>}
              {canCreateSupplier && <button ref={supplierAdd} type="button" className="button secondary"
                onClick={() => setAddingSupplier(true)}>Thêm nhà cung cấp</button>}
            </div>}
            {canSelectSupplier && choosingSupplier && <section className="card" aria-label="Chọn nhà cung cấp">
              <label className="field">Tìm trong danh bạ<input type="search" value={lookup} maxLength={100}
                onChange={event => { setLookup(event.target.value); setLookupPage(1); }}
                onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} /></label>
              {options.isPending && <p role="status">Đang tải danh bạ…</p>}
              {options.isError && <div>
                <p role="alert" className="status-error">{options.error.message}</p>
                <button type="button" className="button secondary" onClick={() => void options.refetch()}>Tải lại danh bạ</button>
              </div>}
              {options.data?.items.length === 0 && <p>Không tìm thấy nhà cung cấp phù hợp.</p>}
              <div className="actions">
                {!options.isError && options.data?.items.map(record => <button key={record.id} type="button"
                  className="button secondary" onClick={() => acceptSupplier(record)}>{record.name}{record.code ? ' · ' + record.code : ''}</button>)}
              </div>
              <div className="actions">
                {lookupPage > 1 && <button className="button secondary" type="button" onClick={() => setLookupPage(page => page - 1)}>Trang trước</button>}
                {(options.data?.total ?? 0) > lookupPage * 20 && lookupPage < 10000 && <button className="button secondary"
                  type="button" onClick={() => setLookupPage(page => page + 1)}>Trang sau</button>}
              </div>
            </section>}
          </div>
          <label className="field">Ghi chú<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>
        </div>
        {products.error && <p className="status-error" role="alert">{products.error.message}</p>}
        {lines.map((line, index) => {
          const stopped=products.data?.find(product=>product.id===line.productId)?.active===false;
          return (
          <div key={line.key} className="form-row line">
            <label className="field">
              Hàng hóa {index + 1}
              <select required value={line.productId} onChange={e => changeLine(line.key, { productId: e.target.value, unitId: undefined })}>
                <option value="">Chọn SKU</option>
                {products.data?.map(product => <option key={product.id} value={product.id}>{product.sku} · {product.name}{product.active===false?' · Ngừng kinh doanh':''}</option>)}
              </select>
            </label>
            {stopped && <p role="status">SKU đã ngừng kinh doanh nhưng vẫn được nhập hàng.</p>}
            <ReceiptUnit productId={line.productId} unitId={line.unitId} index={index + 1} onChange={unitId => changeLine(line.key, { unitId })} />
            <label className="field">
              Số lượng {index + 1}
              <input type="number" min={1} max={1000000} step={1} required value={line.quantity || ''}
                onChange={e => changeLine(line.key, { quantity: Number(e.target.value) })} />
            </label>
            <label className="field">
              Đơn giá {index + 1} (₫)
              <MoneyInput maxDigits={12} required value={line.unitPriceMinor}
                onValueChange={unitPriceMinor => changeLine(line.key, { unitPriceMinor })} />
            </label>
            {lines.length > 1 && (
              <button type="button" className="button secondary"
                onClick={() => setLines(current => current.filter(item => item.key !== line.key))}>Bỏ dòng {index + 1}</button>
            )}
          </div>
          );
        })}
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
    {addingSupplier && canCreateSupplier && <SupplierEditor keys={keys} onClose={() => {
      setAddingSupplier(false); requestAnimationFrame(() => supplierAdd.current?.focus());
    }} onSaved={record => {
      setAddingSupplier(false); acceptSupplier(record);
      void cache.invalidateQueries({ queryKey: keys.lists });
      void cache.invalidateQueries({ queryKey: ['receiving-suppliers', accountId] });
      void cache.invalidateQueries({ queryKey: ['product-supplier-picker'] });
    }} />}
    </>
  );
}
