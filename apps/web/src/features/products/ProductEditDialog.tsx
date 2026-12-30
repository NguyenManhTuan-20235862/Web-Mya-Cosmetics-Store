import { useRef, useState } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MoneyInput } from '../../app/MoneyInput.js';
import { infoChanges, infoDraft, ProductInfoFields, ProductLocationFields, ProductWeightField } from './ProductInfoFields.js';
import { ProductSupplierFields, supplierIds, type SupplierChoice } from './ProductSupplierFields.js';
import { ExistingUnitSetup, type UnitDraft } from './UnitSetupEditor.js';
import { PriceListPicker, type SpecialPrice } from './PriceListPicker.js';
import { ExistingProductPhotos } from './ProductPhotos.js';
import { ProductNotes, productNotesKey } from './ProductNotes.js';
import {
  isStockThreshold, stockThresholdDefaults, stockThresholdError, type CatalogProduct, type ProductCatalog,
  type ProductNotesInput, type ProductUpdateInput,
} from './product-catalog.js';

const maxPriceVnd = 999_999_999_999;
const normalizeVariantValue = (value: string) => value.normalize('NFC').trim().replace(/\s+/gu, ' ');

function editableValues(product: CatalogProduct, canSeeSalePrice: boolean) {
  return {
    sku: product.sku, name: product.name, barcode: product.barcode, salePrice: canSeeSalePrice ? product.salePrice : undefined,
    minStock: product.minStock ?? stockThresholdDefaults.minStock,
    maxStock: product.maxStock ?? stockThresholdDefaults.maxStock,
  };
}

type ProductEditDialogProps = {
  canEditPrice?: boolean;
  showInfo?: boolean;
  canSeeSuppliers?: boolean;
  canSeeSalePrice?: boolean;
  product: CatalogProduct;
  onRemoved?: (() => void) | undefined;
} & (
  { save: NonNullable<ProductCatalog['update']>; notes?: never }
  | { save?: never; notes: { load: NonNullable<ProductCatalog['readNotes']>; save: NonNullable<ProductCatalog['saveNotes']> } }
);

export function ProductEditDialog({ product, save, notes, onRemoved, showInfo = false, canSeeSuppliers = false, canEditPrice = false, canSeeSalePrice = false }: ProductEditDialogProps) {
  const [open, setOpen] = useState(false);
  const [imageIds, setImageIds] = useState<string[]>();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [unitDraft, setUnitDraft] = useState<UnitDraft>({});
  const [priceDraft, setPriceDraft] = useState<SpecialPrice[]>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  const [original, setOriginal] = useState(() => editableValues(product, canSeeSalePrice));
  const [originalAttributes, setOriginalAttributes] = useState(product.attributes ?? []);
  const [attributeDraft, setAttributeDraft] = useState<Record<string, string>>({});
  const [originalInfo, setOriginalInfo] = useState(() => infoDraft(product));
  const [info, setInfo] = useState(() => infoDraft(product));
  const [originalSuppliers, setOriginalSuppliers] = useState(product.suppliers ?? []);
  const [suppliers, setSuppliers] = useState<SupplierChoice[]>(product.suppliers ?? []);
  const [sku, setSku] = useState(product.sku);
  const [name, setName] = useState(product.name);
  const [barcode, setBarcode] = useState(product.barcode ?? '');
  const [salePrice, setSalePrice] = useState(!canSeeSalePrice || product.salePrice === undefined ? '' : String(product.salePrice));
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
  const linksChanged = canSeeSuppliers && JSON.stringify(supplierIds(suppliers)) !== JSON.stringify(supplierIds(originalSuppliers));
  const variantValues = originalAttributes.flatMap(attribute => {
    const raw = attributeDraft[attribute.id];
    if (raw === undefined) return [];
    const value = normalizeVariantValue(raw);
    const expectedValue = normalizeVariantValue(attribute.value);
    return value === expectedValue ? [] : [{ attributeId: attribute.id, expectedValue, value }];
  });
  const dirty = variantValues.length > 0 || priceDraft.length > 0 || Boolean(unitDraft.setup || unitDraft.error) || imageIds !== undefined || linksChanged || nextSku !== original.sku || nextName !== original.name.trim() ||
    nextBarcode !== (original.barcode ?? '').trim() || priceChanged || minStockChanged || maxStockChanged ||
    (showInfo && JSON.stringify(info) !== JSON.stringify(originalInfo));

  function changeOpen(next: boolean) {
    if (update.isPending || saveNotes.isPending || photoBusy) return;
    setOpen(next);
    if (notes) {
      if (!next) saveNotes.reset();
      return;
    }
    if (next) {
      setValidationError('');
      const snapshot = editableValues(product, canSeeSalePrice);
      setOriginal(snapshot);
      setOriginalAttributes(product.attributes ?? []);
      setAttributeDraft({});
      setImageIds(undefined);
      setUnitDraft({});
      setPriceDraft([]);
      setOriginalInfo(infoDraft(product));
      setInfo(infoDraft(product));
      setOriginalSuppliers(product.suppliers ?? []);
      setSuppliers(product.suppliers ?? []);
      setSku(snapshot.sku);
      setName(snapshot.name);
      setBarcode(snapshot.barcode ?? '');
      setSalePrice(!canSeeSalePrice || snapshot.salePrice === undefined ? '' : String(snapshot.salePrice));
      setMinStock(String(snapshot.minStock));
      setMaxStock(String(snapshot.maxStock));
    } else update.reset();
  }

  function submit() {
    if (!dirty || update.isPending || photoBusy || unitDraft.error) return;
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
    if (variantValues.some(({ value }) => !value || value.length > 100 || /[\p{Cc}\p{Cs}]/u.test(value))) {
      setValidationError('Giá trị thuộc tính phải từ 1 đến 100 ký tự và không chứa ký tự điều khiển.');
      return;
    }
    setValidationError('');
    const details = showInfo ? infoChanges(info, originalInfo) : {};
    if ('error' in details && details.error) { setValidationError(details.error); return; }
    const input: ProductUpdateInput = {
      ...details,
      ...(variantValues.length ? { variantValues } : {}),
      ...(imageIds === undefined ? {} : { imageIds }),
      ...(unitDraft.setup ? { unitSetup: unitDraft.setup } : {}),
      ...(canSeeSalePrice && canEditPrice && priceDraft.length ? { specialPrices: priceDraft } : {}),
      ...(linksChanged ? { supplierIds: supplierIds(suppliers) } : {}),
      ...(nextSku !== original.sku ? { sku: nextSku } : {}),
      ...(nextName !== original.name.trim() ? { name: nextName } : {}),
      ...(nextBarcode !== (original.barcode ?? '').trim() ? { barcode: nextBarcode || null } : {}),
      ...(canEditPrice && priceChanged ? { salePriceVnd: Number(nextPrice) } : {}),
      ...(minStockChanged ? { minStock: nextMinStock } : {}),
      ...(maxStockChanged ? { maxStock: nextMaxStock } : {}),
    };
    if (!Object.keys(input).length) return;
    update.mutate(input);
  }

  const changeInfo = (value: typeof info) => { setInfo(value); setValidationError(''); update.reset(); };
  const formError = validationError || update.error?.message;
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild><button ref={trigger} type="button" className={notes ? 'button secondary' : 'button'}
        aria-label={notes ? 'Chỉnh sửa mô tả, ghi chú' : undefined}>
        <ListToolbarIcon name="pencil" /> Chỉnh sửa
      </button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content dialog-wide">
          <Dialog.Title>Sửa hàng hóa</Dialog.Title>
          <Dialog.Description className={notes ? 'dialog-description' : 'sr-only'}>
            {notes ? 'Mô tả, ghi chú' : 'Cập nhật thông tin hàng hóa.'}
          </Dialog.Description>
          {notes ? (
            <ProductNotes productId={product.id} load={notes.load} edit={{
              saving: saveNotes.isPending, saveError: saveNotes.error, onSave: saveNotes.mutate,
            }} />
          ) : <form onSubmit={event => { event.preventDefault(); submit(); }} aria-busy={update.isPending} noValidate>
            <fieldset className="form-fields dialog-form product-form" disabled={update.isPending || photoBusy}>
              <label className="field">Mã SKU<input maxLength={64} value={sku} onChange={event => {
                setSku(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              <label className="field">Mã vạch<input maxLength={64} value={barcode} onChange={event => {
                setBarcode(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              <label className="field work-wide">Tên hàng<input maxLength={200} value={name} onChange={event => {
                setName(event.target.value); setValidationError(''); update.reset();
              }} /></label>
              {originalAttributes.length > 0 && <>
                <p className="dialog-description">Thuộc tính chỉ áp dụng cho SKU đang sửa.</p>
                {originalAttributes.map(attribute => (
                  <label className="field" key={attribute.id}>Giá trị: {attribute.name}
                    <input required maxLength={100} value={attributeDraft[attribute.id] ?? attribute.value} onChange={event => {
                      const value = event.target.value;
                      setAttributeDraft(current => ({ ...current, [attribute.id]: value }));
                      setValidationError(''); update.reset();
                    }} />
                  </label>
                ))}
              </>}
              {showInfo && <ProductInfoFields draft={info} onChange={changeInfo} />}
              {canEditPrice && <label className="field">Giá bán (₫)<MoneyInput maxDigits={12} value={salePrice} onValueChange={value => {
                setSalePrice(value); setValidationError(''); update.reset();
              }} /></label>}
              {showInfo && <ProductWeightField draft={info} onChange={changeInfo} />}
              <label className="field">Định mức tồn ít nhất<MoneyInput aria-label="Định mức tồn ít nhất" maxDigits={10} value={minStock} onValueChange={value => {
                setMinStock(value); setValidationError(''); update.reset();
              }} /></label>
              <label className="field">Định mức tồn nhiều nhất<MoneyInput aria-label="Định mức tồn nhiều nhất" maxDigits={10} value={maxStock} onValueChange={value => {
                setMaxStock(value); setValidationError(''); update.reset();
              }} /></label>
              {showInfo && <ProductLocationFields draft={info} onChange={changeInfo} wide />}
              {showInfo && canSeeSuppliers && <ProductSupplierFields selected={suppliers} onChange={setSuppliers} />}
              {showInfo && <ExistingUnitSetup productId={product.id} baseUnitId={product.baseUnit?.id ?? ''}
                basePrice={salePrice} canEditPrice={canEditPrice} canSeePrice={canSeeSalePrice} onChange={setUnitDraft} />}
              {showInfo && canSeeSalePrice && canEditPrice && <PriceListPicker productId={product.id}
                baseUnitId={product.baseUnit?.id ?? ''} unitSetup={unitDraft.setup} draft={priceDraft} onChange={setPriceDraft} />}
              {showInfo && <ExistingProductPhotos productId={product.id} onChange={setImageIds} onBusy={setPhotoBusy} />}
              <div className="dialog-foot">
                {formError && <p className="status-error" role="alert">{formError}</p>}
                <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
                <button type="submit" className="button" disabled={!dirty || photoBusy || Boolean(unitDraft.error)}>{update.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
              </div>
            </fieldset>
          </form>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
