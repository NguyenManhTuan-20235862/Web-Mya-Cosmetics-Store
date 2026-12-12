import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ProductNotes, productNotesKey } from './ProductNotes.js';
import {
  isStockThreshold, stockThresholdDefaults, stockThresholdError, type CatalogProduct, type ProductCatalog,
  type ProductNotesInput, type ProductUpdateInput,
} from './product-catalog.js';

const maxPriceVnd = 999_999_999_999;

function editableValues(product: CatalogProduct) {
  return {
    sku: product.sku, name: product.name, barcode: product.barcode, salePrice: product.salePrice,
    minStock: product.minStock ?? stockThresholdDefaults.minStock,
    maxStock: product.maxStock ?? stockThresholdDefaults.maxStock,
  };
}

type ProductEditDialogProps = {
  product: CatalogProduct;
  onRemoved?: (() => void) | undefined;
} & (
  { save: NonNullable<ProductCatalog['update']>; notes?: never }
  | { save?: never; notes: { load: NonNullable<ProductCatalog['readNotes']>; save: NonNullable<ProductCatalog['saveNotes']> } }
);

export function ProductEditDialog({ product, save, notes, onRemoved }: ProductEditDialogProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [original, setOriginal] = useState(() => editableValues(product));
  const [sku, setSku] = useState(product.sku);
  const [name, setName] = useState(product.name);
  const [barcode, setBarcode] = useState(product.barcode ?? '');
  const [salePrice, setSalePrice] = useState(product.salePrice === undefined ? '' : String(product.salePrice));
  const [minStock, setMinStock] = useState(String(original.minStock));
  const [maxStock, setMaxStock] = useState(String(original.maxStock));
  const [validationError, setValidationError] = useState('');
  const cache = useQueryClient();
  async function finish() {
    setOpen(false);
    await cache.invalidateQueries({ queryKey: ['products'] });
    if (!trigger.current?.isConnected) onRemoved?.();
  }

  const update = useMutation({
    mutationFn: (input: ProductUpdateInput) => {
      if (!save) throw new Error('Không thể lưu thông tin hàng hóa.');
      return save(product.id, input);
    },
    onSuccess: finish,
  });
  const saveNotes = useMutation({
    mutationFn: (input: ProductNotesInput) => {
      if (!notes) throw new Error('Không thể lưu mô tả và ghi chú.');
      return notes.save(product.id, input);
    },
    onSuccess: async value => {
      cache.setQueryData(productNotesKey(product.id), value);
      await finish();
    },
  });
  const nextSku = sku.trim().toUpperCase();
  const nextName = name.trim();
  const nextBarcode = barcode.trim();
  const nextPrice = salePrice.trim();
  const nextMinStock = Number(minStock);
  const nextMaxStock = Number(maxStock);
  const validMinStock = isStockThreshold(minStock);
  const validMaxStock = isStockThreshold(maxStock);
  const minStockChanged = !validMinStock || nextMinStock !== original.minStock;
  const maxStockChanged = !validMaxStock || nextMaxStock !== original.maxStock;
  const priceChanged = nextPrice
    ? !/^\d+$/u.test(nextPrice) || Number(nextPrice) !== original.salePrice
    : original.salePrice !== undefined;
  const dirty = nextSku !== original.sku || nextName !== original.name.trim() ||
    nextBarcode !== (original.barcode ?? '').trim() || priceChanged || minStockChanged || maxStockChanged;

  function changeOpen(next: boolean) {
    if (update.isPending || saveNotes.isPending) return;
    setOpen(next);
    if (notes) {
      if (!next) saveNotes.reset();
      return;
    }
    if (next) {
      setValidationError('');
      const snapshot = editableValues(product);
      setOriginal(snapshot);
      setSku(snapshot.sku);
      setName(snapshot.name);
      setBarcode(snapshot.barcode ?? '');
      setSalePrice(snapshot.salePrice === undefined ? '' : String(snapshot.salePrice));
      setMinStock(String(snapshot.minStock));
      setMaxStock(String(snapshot.maxStock));
    } else update.reset();
  }

  function submit() {
    if (!dirty || update.isPending) return;
    if (!/^[A-Z0-9][A-Z0-9._-]{0,63}$/u.test(nextSku)) {
      update.reset();
      setValidationError('Mã SKU chỉ gồm chữ in hoa, số, dấu chấm, gạch dưới hoặc gạch ngang.');
      return;
    }
    if (nextName.length < 1 || nextName.length > 200) {
      update.reset();
      setValidationError('Tên hàng cần có từ 1 đến 200 ký tự.');
      return;
    }
    if (nextBarcode.length > 64) {
      update.reset();
      setValidationError('Mã vạch không được vượt quá 64 ký tự.');
      return;
    }
    if (nextPrice && (!/^\d+$/u.test(nextPrice) || Number(nextPrice) > maxPriceVnd)) {
      update.reset();
      setValidationError('Giá bán phải là số nguyên không âm, tối đa 999.999.999.999 ₫.');
      return;
    }
    if (!nextPrice && priceChanged) {
      update.reset();
      setValidationError('Vui lòng nhập giá bán.');
      return;
    }
    if (!validMinStock || !validMaxStock || nextMinStock > nextMaxStock) {
      update.reset();
      setValidationError(stockThresholdError);
      return;
    }
    setValidationError('');
    const input: ProductUpdateInput = {
      ...(nextSku !== original.sku ? { sku: nextSku } : {}),
      ...(nextName !== original.name.trim() ? { name: nextName } : {}),
      ...(nextBarcode !== (original.barcode ?? '').trim() ? { barcode: nextBarcode || null } : {}),
      ...(priceChanged ? { salePriceVnd: Number(nextPrice) } : {}),
      ...(minStockChanged ? { minStock: nextMinStock } : {}),
      ...(maxStockChanged ? { maxStock: nextMaxStock } : {}),
    };
    if (!Object.keys(input).length) return;
    update.mutate(input);
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild><button ref={trigger} type="button" className="button secondary">
        {notes ? 'Sửa mô tả, ghi chú' : 'Sửa'}
      </button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Sửa hàng hóa</Dialog.Title>
          <Dialog.Description className={notes ? 'dialog-description' : 'sr-only'}>
            {notes ? 'Mô tả, ghi chú' : 'Cập nhật thông tin hàng hóa.'}
          </Dialog.Description>
          {notes ? (
            <ProductNotes productId={product.id} load={notes.load} edit={{
              saving: saveNotes.isPending, saveError: saveNotes.error, onSave: saveNotes.mutate,
            }} />
          ) : <form onSubmit={event => { event.preventDefault(); submit(); }} aria-busy={update.isPending} noValidate>
            <fieldset className="form-fields dialog-form" disabled={update.isPending}>
              <label className="field">Mã SKU<input maxLength={64} value={sku} onChange={event => {
                setSku(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              <label className="field">Tên hàng<input maxLength={200} value={name} onChange={event => {
                setName(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              <label className="field">Mã vạch<input maxLength={64} value={barcode} onChange={event => {
                setBarcode(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              <label className="field">Giá bán (₫)<input inputMode="numeric" maxLength={12} value={salePrice} onChange={event => {
                setSalePrice(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              <label className="field">Định mức tồn ít nhất<input aria-label="Định mức tồn ít nhất" inputMode="numeric" value={minStock} onChange={event => {
                setMinStock(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              <label className="field">Định mức tồn nhiều nhất<input aria-label="Định mức tồn nhiều nhất" inputMode="numeric" value={maxStock} onChange={event => {
                setMaxStock(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              <div className="actions">
                <button type="submit" className="button" disabled={!dirty}>{update.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
                <Dialog.Close asChild><button type="button" className="button secondary">Hủy</button></Dialog.Close>
              </div>
            </fieldset>
            {(validationError || update.error) && <p className="status-error" role="alert">{validationError || update.error?.message}</p>}
          </form>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
