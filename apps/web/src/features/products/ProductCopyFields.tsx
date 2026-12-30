import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { MoneyInput } from '../../app/MoneyInput.js';
import { CategoryField } from './ProductInfoFields.js';
import { UnitSelect } from '../units/UnitSelect.js';
import type { ProductCatalog, ProductCopyDraft, ProductCopyInput, ProductCopySource } from './product-catalog.js';

type CopyProps = {
  catalog: ProductCatalog;
  source: ProductCopySource;
  canManageUnits: boolean;
  canSeeSalePrice: boolean;
  canEditPrice: boolean;
  pending: boolean;
  saveError: Error | null;
  onSubmit: (input: ProductCopyInput, keepOpen: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
};

export function ProductCopyFields(props: CopyProps) {
  const { catalog, source } = props;
  const query = useQuery({
    queryKey: ['product-copy-source', source.kind, source.id],
    queryFn: ({ signal }) => {
      if (!catalog.readCopy) throw new Error('Không thể tải hàng hóa nguồn.');
      return catalog.readCopy(source, signal);
    },
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  if (query.data?.rows.length) return <ProductCopyForm {...props} draft={query.data} />;
  return (
    <div className="form-fields dialog-form">
      {query.isPending && <p role="status">Đang tải hàng hóa nguồn…</p>}
      {query.isError && (
        <div>
          <p className="status-error" role="alert">{query.error.message}</p>
          <button type="button" className="button secondary" onClick={() => void query.refetch()}>Thử tải lại</button>
        </div>
      )}
      {query.data && <p role="status">Không có hàng hóa để sao chép.</p>}
      <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
    </div>
  );
}

function ProductCopyForm({ catalog, source, canManageUnits, canEditPrice, canSeeSalePrice, pending, saveError, onSubmit, onDirtyChange, draft }: CopyProps & { draft: ProductCopyDraft }) {
  const [name, setName] = useState(draft.name);
  const [categoryId, setCategoryId] = useState(draft.categoryId ?? '');
  const [rows, setRows] = useState(() => draft.rows.map(row => ({
    id: row.id,
    sourceSku: row.sku,
    name: row.name,
    values: row.values,
    included: true,
    sku: '',
    barcode: '',
    baseUnitId: row.baseUnitId ?? '',
    salePrice: !canSeeSalePrice || row.salePriceVnd == null ? '' : String(row.salePriceVnd),
  })));
  const baseline = useRef(JSON.stringify({ name: draft.name, rows: draft.rows.map(row => ({
    id: row.id, sourceSku: row.sku, name: row.name, values: row.values, included: true, sku: '', barcode: '',
    baseUnitId: row.baseUnitId ?? '', salePrice: !canSeeSalePrice || row.salePriceVnd == null ? '' : String(row.salePriceVnd),
  })) }));
  const group = source.kind === 'group';
  const selected = rows.filter(row => row.included);
  const canSave = Boolean(categoryId) && selected.length > 0 && selected.every(row => row.baseUnitId);
  useEffect(() => {
    onDirtyChange(categoryId !== (draft.categoryId ?? '') || JSON.stringify({ name, rows }) !== baseline.current);
  }, [categoryId, draft.categoryId, name, rows, onDirtyChange]);

  function updateRow(id: string, change: Partial<(typeof rows)[number]>) {
    setRows(current => current.map(row => row.id === id ? { ...row, ...change } : row));
  }

  function submit(keepOpen: boolean) {
    if (pending || !canSave) return;
    onSubmit({
      name, categoryId,
      rows: selected.map(row => ({
        sourceId: row.id,
        sku: row.sku,
        baseUnitId: row.baseUnitId,
        ...(group ? { name: row.name } : {}),
        ...(canEditPrice && row.salePrice !== '' ? { salePriceVnd: Number(row.salePrice) } : {}),
        ...(row.barcode.trim() ? { barcode: row.barcode } : {}),
        values: row.values.map(({ attributeId, value }) => ({ attributeId, value })),
      })),
    }, keepOpen);
  }

  return (
    <form onSubmit={event => {
      event.preventDefault();
      submit(event.nativeEvent instanceof SubmitEvent && (event.nativeEvent.submitter as HTMLButtonElement | null)?.value === 'continue');
    }} aria-busy={pending}>
      <fieldset className="form-fields dialog-form" disabled={pending}>
        <label className="field">Tên hàng
          <input required maxLength={200} value={name} onChange={event => setName(event.target.value)} />
        </label>
        <CategoryField value={categoryId} onChange={setCategoryId} />
        {group && <p role="status">Sẽ sao chép {selected.length} / {rows.length} SKU.</p>}
        {rows.map(row => {
          const label = group ? ' ' + row.sourceSku : '';
          return (
            <div className="product-copy-row" key={row.id}>
              {group && (
                <label className="product-copy-choice">
                  <input type="checkbox" checked={row.included}
                    onChange={event => updateRow(row.id, { included: event.target.checked })} />
                  Lưu biến thể {row.sourceSku}
                </label>
              )}
              <fieldset className="product-copy-fields" disabled={!row.included}>
                {group && <legend className="sr-only">Biến thể {row.sourceSku}</legend>}
                {group && <label className="field">Tên SKU{label}
                  <input required maxLength={200} value={row.name} onChange={event => updateRow(row.id, { name: event.target.value })} />
                </label>}
                {row.values.map((attribute, index) => (
                  <label className="field" key={attribute.attributeId}>{attribute.name}
                    <input required maxLength={100} value={attribute.value} onChange={event => {
                      const value = event.target.value;
                      updateRow(row.id, { values: row.values.map((field, position) => position === index ? { ...field, value } : field) });
                    }} />
                  </label>
                ))}
                <label className="field">Mã SKU mới{label}
                  <input placeholder="Tự cấp nếu để trống" maxLength={64} value={row.sku} onChange={event => updateRow(row.id, { sku: event.target.value })} />
                </label>
                <label className="field">Mã vạch mới{label}
                  <input maxLength={64} value={row.barcode} onChange={event => updateRow(row.id, { barcode: event.target.value })} />
                </label>
                <UnitSelect loadUnits={catalog.units} value={row.baseUnitId} canManage={canManageUnits}
                  onChange={baseUnitId => updateRow(row.id, { baseUnitId })} />
                {canEditPrice && <label className="field">Giá bán (₫){label}
                  <MoneyInput required={group} maxDigits={12} value={row.salePrice}
                    onValueChange={salePrice => updateRow(row.id, { salePrice })} />
                </label>}
                <p>Tồn đầu 0</p>
              </fieldset>
            </div>
          );
        })}
        <div className="dialog-foot">
          {saveError && <p role="alert" className="status-error">{saveError.message}</p>}
          <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
          <button type="submit" name="save" className="button" disabled={!canSave || pending}>{pending ? 'Đang lưu…' : 'Lưu hàng hóa'}</button>
          <button type="submit" name="save" value="continue" className="button secondary" disabled={!canSave || pending}>{pending ? 'Đang lưu…' : 'Lưu & Tạo thêm'}</button>
        </div>
      </fieldset>
    </form>
  );
}
