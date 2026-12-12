import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CatalogProduct, ProductUpdateInput } from './product-catalog.js';

const maxPriceVnd = 999_999_999_999;

export function ProductEditDialog({ product, save, onRemoved }: {
  product: CatalogProduct;
  save: (id: string, input: ProductUpdateInput) => Promise<CatalogProduct>;
  onRemoved?: (() => void) | undefined;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [original, setOriginal] = useState({ sku: product.sku, name: product.name, barcode: product.barcode, salePrice: product.salePrice });
  const [sku, setSku] = useState(product.sku);
  const [name, setName] = useState(product.name);
  const [barcode, setBarcode] = useState(product.barcode ?? '');
  const [salePrice, setSalePrice] = useState(product.salePrice === undefined ? '' : String(product.salePrice));
  const [validationError, setValidationError] = useState('');
  const cache = useQueryClient();
  const update = useMutation({
    mutationFn: (input: ProductUpdateInput) => save(product.id, input),
    onSuccess: async () => {
      setOpen(false);
      await cache.invalidateQueries({ queryKey: ['products'] });
      if (!trigger.current?.isConnected) onRemoved?.();
    },
  });
  const nextSku = sku.trim().toUpperCase();
  const nextName = name.trim();
  const nextBarcode = barcode.trim();
  const nextPrice = salePrice.trim();
  const priceChanged = nextPrice
    ? !/^\d+$/u.test(nextPrice) || Number(nextPrice) !== original.salePrice
    : original.salePrice !== undefined;
  const dirty = nextSku !== original.sku || nextName !== original.name.trim() ||
    nextBarcode !== (original.barcode ?? '').trim() || priceChanged;

  function changeOpen(next: boolean) {
    if (update.isPending) return;
    setOpen(next);
    if (next) {
      setValidationError('');
      const snapshot = { sku: product.sku, name: product.name, barcode: product.barcode, salePrice: product.salePrice };
      setOriginal(snapshot);
      setSku(snapshot.sku);
      setName(snapshot.name);
      setBarcode(snapshot.barcode ?? '');
      setSalePrice(snapshot.salePrice === undefined ? '' : String(snapshot.salePrice));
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
    setValidationError('');
    const input: ProductUpdateInput = {
      ...(nextSku !== original.sku ? { sku: nextSku } : {}),
      ...(nextName !== original.name.trim() ? { name: nextName } : {}),
      ...(nextBarcode !== (original.barcode ?? '').trim() ? { barcode: nextBarcode || null } : {}),
      ...(priceChanged ? { salePriceVnd: Number(nextPrice) } : {}),
    };
    if (!Object.keys(input).length) return;
    update.mutate(input);
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild><button ref={trigger} type="button" className="button secondary">Sửa</button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Sửa hàng hóa</Dialog.Title>
          <Dialog.Description className="sr-only">Cập nhật thông tin hàng hóa.</Dialog.Description>
          <form onSubmit={event => { event.preventDefault(); submit(); }} aria-busy={update.isPending} noValidate>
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
              <div className="actions">
                <button type="submit" className="button" disabled={!dirty}>{update.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
                <Dialog.Close asChild><button type="button" className="button secondary">Hủy</button></Dialog.Close>
              </div>
            </fieldset>
            {(validationError || update.error) && <p className="status-error" role="alert">{validationError || update.error?.message}</p>}
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
