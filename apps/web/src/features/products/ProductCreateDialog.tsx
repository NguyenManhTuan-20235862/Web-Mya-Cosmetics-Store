import { useEffect, useRef, useState, type ReactElement } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';
import { UnitSelect } from '../units/UnitSelect.js';
import { unitsKey } from '../units/unit-catalog.js';
import { infoChanges, infoDraft, ProductInfoFields, ProductLocationFields, ProductWeightField } from './ProductInfoFields.js';
import { ProductSupplierFields, supplierIds, type SupplierChoice } from './ProductSupplierFields.js';
import { UnitSetupEditor, type UnitDraft } from './UnitSetupEditor.js';
import { PriceListPicker, type SpecialPrice } from './PriceListPicker.js';
import { ProductPhotoEditor } from './ProductPhotos.js';
import { ProductCopyFields } from './ProductCopyFields.js';
import { ProductVariantsFields, emptyVariantsDraft } from './ProductVariantsFields.js';
import { buildProductGroup, type ProductGroupInput } from './product-variants.js';
import { useProductDraftDismiss } from './use-product-draft-dismiss.js';
import {
  isStockThreshold, stockThresholdDefaults, stockThresholdError, type CatalogProduct, type ProductCatalog, type ProductCopyInput,
  type ProductCopySource, type ProductInput,
} from './product-catalog.js';
import './product-variants.css';

type ProductCreateDialogProps = {
  catalog: ProductCatalog;
  onCreated: (kind: 'copy' | 'create') => void;
  singleOnly?: boolean;
  requireSalePrice?: boolean;
  onSingleCreated?: (product: CatalogProduct) => void;
  canManageUnits: boolean;
  canSeeSalePrice?: boolean;
  canSeeSuppliers?: boolean;
  canEditPrice?: boolean;
  launcher?: { button?: ReactElement; restoreFocus: () => void };
  copySource?: ProductCopySource;
  startOpen?: boolean;
  onClosed?: () => void;
};

async function createProductGroup(body: ProductGroupInput): Promise<components['schemas']['ProductGroupCreated']> {
  const { data, error } = await api.POST('/api/v1/product-groups', { body });
  if (!data) throw new Error(error?.detail ?? 'Không tạo được hàng nhiều biến thể.');
  return data;
}

export function ProductCreateDialog({ catalog, onCreated, canManageUnits, canSeeSalePrice = true, canEditPrice = true, canSeeSuppliers = false,
  launcher, copySource, startOpen = false, onClosed, singleOnly = false, requireSalePrice = false, onSingleCreated }: ProductCreateDialogProps) {
  const [open, setOpen] = useState(startOpen);
  const [imageIds, setImageIds] = useState<string[]>();
  const [imageJobs, setImageJobs] = useState(0);
  const [imageDraft, setImageDraft] = useState(0);
  const photoBusy = (busy: boolean) => setImageJobs(jobs => Math.max(0, jobs + (busy ? 1 : -1)));
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [info, setInfo] = useState(infoDraft);
  const [suppliers, setSuppliers] = useState<SupplierChoice[]>([]);
  const [baseUnitId, setBaseUnitId] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [unitDraft, setUnitDraft] = useState<UnitDraft>({});
  const [priceDraft, setPriceDraft] = useState<SpecialPrice[]>([]);
  const [minStock, setMinStock] = useState(String(stockThresholdDefaults.minStock));
  const [maxStock, setMaxStock] = useState(String(stockThresholdDefaults.maxStock));
  const [isGroup, setIsGroup] = useState(false);
  const [variants, setVariants] = useState(emptyVariantsDraft);
  const [validationError, setValidationError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [continued, setContinued] = useState(false);
  const [copyDirty, setCopyDirty] = useState(false);
  const skuRef = useRef<HTMLInputElement>(null);
  const focusSku = useRef(false);
  const shouldNotifyClosed = useRef(false);
  const activeCopySource = continued ? undefined : copySource;
  const thresholdsChanged = minStock !== String(stockThresholdDefaults.minStock) ||
    maxStock !== String(stockThresholdDefaults.maxStock);
  const dirty = activeCopySource ? copyDirty : Boolean(priceDraft.length || unitDraft.setup || unitDraft.error || salePrice || imageIds?.length || sku || name || barcode || suppliers.length || info.categoryId || info.brandId || info.locationIds.length || info.weight || baseUnitId || thresholdsChanged || isGroup ||
    variants.attributes.some(attribute => attribute.attributeId || attribute.rawValues || attribute.typing) || variants.generated);
  const currentVariants = variants.generated?.source === variants.attributes ? variants.generated : undefined;
  const canSave = (!requireSalePrice || salePrice !== '') && imageJobs === 0 && (isGroup || !unitDraft.error) && (catalog.previewFacets || info.categoryId) && (isGroup ? currentVariants?.rows.some(row => !row.excluded) : baseUnitId);
  const cache = useQueryClient();
  type Save = { keepOpen: boolean } & (
    { kind: 'copy'; input: ProductCopyInput } | { kind: 'create'; input: ProductInput | ProductGroupInput }
  );
  const create = useMutation({
    mutationFn: async ({ input, kind }: Save) => {
      if (kind === 'copy') {
        if (!copySource || !catalog.saveCopy) throw new Error('Không thể lưu bản sao hàng hóa.');
        await catalog.saveCopy(copySource, input);
        return null;
      }
      if ('variants' in input) { await createProductGroup(input); return null; }
      return catalog.create(input);
    },
    onSuccess: async (data, variables) => {
      clearDraft();
      setCopyDirty(false);
      if (variables.keepOpen) {
        focusSku.current = true;
        setContinued(true);
        setSuccessMessage('Đã lưu hàng hóa. Nhập thông tin hàng hóa tiếp theo.');
      } else {
        shouldNotifyClosed.current = true;
        setOpen(false);
        setContinued(false);
        onCreated(variables.kind);
        if (data) onSingleCreated?.(data);
      }
      const refresh = Promise.all([
        cache.invalidateQueries({ queryKey: ['products'] }),
        cache.invalidateQueries({ queryKey: unitsKey }),
        cache.invalidateQueries({ queryKey: ['sale-price-lists'] }),
      ]);
      if (variables.keepOpen) void refresh;
      else await refresh;
    },
  });

  const { requestClose, confirmation, rememberFocus } = useProductDraftDismiss(dirty, create.isPending || imageJobs > 0, () => {
    clearDraft();
    setCopyDirty(false);
    setContinued(false);
    create.reset();
    shouldNotifyClosed.current = true;
    setOpen(false);
  });

  useEffect(() => {
    if (open && !create.isPending && focusSku.current && !activeCopySource && !isGroup) {
      skuRef.current?.focus();
      focusSku.current = false;
    }
  }, [open, create.isPending, activeCopySource, isGroup]);

  function clearDraft() {
    setBaseUnitId('');
    setSalePrice('');
    setUnitDraft({});
    setPriceDraft([]);
    setMinStock(String(stockThresholdDefaults.minStock));
    setMaxStock(String(stockThresholdDefaults.maxStock));
    setSku('');
    setName('');
    setBarcode('');
    setInfo(infoDraft());
    setSuppliers([]);
    setImageIds(undefined);
    setImageDraft(value => value + 1);
    setIsGroup(false);
    setVariants(emptyVariantsDraft());
    setValidationError('');
    setSuccessMessage('');
  }

  function changeOpen(next: boolean) {
    if (next) setOpen(true);
    else requestClose();
  }

  function changeType(group: boolean) {
    if (imageJobs > 0) return;
    setIsGroup(group);
    setValidationError('');
    create.reset();
  }

  function submit(keepOpen: boolean) {
    if (create.isPending || !canSave) return;
    const details = infoChanges(info);
    const links = canSeeSuppliers && suppliers.length ? { supplierIds: supplierIds(suppliers) } : {};
    if ('error' in details) { setValidationError(details.error); return; }
    if (isGroup && currentVariants) {
      const input = buildProductGroup(name, currentVariants.attributes, currentVariants.rows);
      if ('error' in input) {
        create.reset();
        setValidationError(input.error);
        return;
      }
      setValidationError('');
      create.mutate({ input: { ...input, ...details, ...links, categoryId: info.categoryId }, kind: 'create', keepOpen: keepOpen && !catalog.previewFacets });
    } else {
      if (salePrice && (!/^\d+$/u.test(salePrice) || Number(salePrice) > 999_999_999_999)) {
        setValidationError('Giá bán phải là số nguyên không âm, tối đa 999.999.999.999 ₫.');
        return;
      }
      const min = Number(minStock);
      const max = Number(maxStock);
      if (!isStockThreshold(minStock) || !isStockThreshold(maxStock) || min > max) {
        create.reset();
        setValidationError(stockThresholdError);
        return;
      }
      setValidationError('');
      create.mutate({ input: {
        sku, name, baseUnitId, ...details, ...links,
        ...(canEditPrice && canSeeSalePrice && salePrice !== '' ? { salePriceVnd: Number(salePrice) } : {}),
        ...(unitDraft.setup ? { unitSetup: unitDraft.setup } : {}),
        ...(canEditPrice && canSeeSalePrice && priceDraft.length ? { specialPrices: priceDraft } : {}),
        ...(imageIds?.length ? { imageIds } : {}),
        ...(barcode.trim() ? { barcode: barcode.trim() } : {}),
        ...(min !== stockThresholdDefaults.minStock ? { minStock: min } : {}),
        ...(max !== stockThresholdDefaults.maxStock ? { maxStock: max } : {}),
      }, kind: 'create', keepOpen: keepOpen && !catalog.previewFacets });
    }
  }

  const showPrice = !catalog.previewFacets && !isGroup && canEditPrice && canSeeSalePrice;
  const changeInfo = (value: typeof info) => { setInfo(value); setValidationError(''); };
  const formError = validationError || create.error?.message;
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      {startOpen ? null : <Dialog.Trigger asChild>
        {launcher?.button ?? <button type="button" className={copySource ? 'button secondary' : 'button'}>
          {copySource ? 'Sao chép' : 'Tạo hàng hóa'}
        </button>}
      </Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={isGroup || activeCopySource?.kind === 'group' ? 'dialog-content dialog-table' : 'dialog-content dialog-wide'}
          onFocusCapture={rememberFocus} onCloseAutoFocus={event => {
          if (launcher) {
            event.preventDefault();
            launcher.restoreFocus();
          }
          if (shouldNotifyClosed.current) {
            shouldNotifyClosed.current = false;
            onClosed?.();
          }
        }}>
          <Dialog.Title>{activeCopySource ? 'Sao chép hàng hóa' : 'Tạo hàng hóa'}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {activeCopySource ? 'Chỉnh sửa thông tin và chọn các biến thể cần sao chép.' : isGroup ? 'Chọn thuộc tính và nhập thông tin từng SKU để tạo hàng nhiều biến thể.' : catalog.previewFacets ? 'Nhập mã SKU, tên hàng và chọn đơn vị cơ bản.' : 'Nhập tên hàng và chọn đơn vị cơ bản. Có thể để trống mã SKU để Store tự cấp.'}
          </Dialog.Description>
          {successMessage && <p role="status">{successMessage}</p>}
          {activeCopySource ? (
            <ProductCopyFields catalog={catalog} source={activeCopySource} canManageUnits={canManageUnits}
              canEditPrice={canEditPrice} canSeeSalePrice={canSeeSalePrice}
              pending={create.isPending} saveError={create.error} onDirtyChange={setCopyDirty}
              onSubmit={(input, keepOpen) => create.mutate({ input, kind: 'copy', keepOpen })} />
          ) : <form onSubmit={event => {
            event.preventDefault();
            submit(event.nativeEvent instanceof SubmitEvent && (event.nativeEvent.submitter as HTMLButtonElement | null)?.value === 'continue');
          }} aria-busy={create.isPending} noValidate={isGroup}>
            <fieldset className="form-fields dialog-form product-form" disabled={create.isPending || imageJobs > 0}>
              {!singleOnly && canEditPrice && !catalog.previewFacets && (
                <fieldset className="product-create-types">
                  <legend>Kiểu tạo</legend>
                  <label><input type="radio" name="product-type" checked={!isGroup} onChange={() => changeType(false)} /> Hàng đơn</label>
                  <label><input type="radio" name="product-type" checked={isGroup} onChange={() => changeType(true)} /> Hàng nhiều biến thể</label>
                </fieldset>
              )}
              {!isGroup && (
                <label className="field">Mã SKU<input ref={skuRef} required={Boolean(catalog.previewFacets)} placeholder={catalog.previewFacets ? undefined : 'Tự động'} maxLength={64} value={sku} onChange={e => setSku(e.target.value)} /></label>
              )}
              {!catalog.previewFacets && !isGroup && <label className="field">Mã vạch<input maxLength={64} placeholder="Nhập mã vạch" value={barcode} onChange={event => setBarcode(event.target.value)} /></label>}
              <label className="field work-wide">Tên hàng<input required maxLength={200} placeholder="Bắt buộc" value={name} onChange={e => {
                setName(e.target.value);
                setValidationError('');
                setSuccessMessage('');
              }} /></label>
              {!catalog.previewFacets && <ProductInfoFields draft={info} onChange={changeInfo} requiresCategory />}
              <UnitSelect loadUnits={catalog.units} value={baseUnitId} onChange={id => { setBaseUnitId(id); setUnitDraft({}); setPriceDraft([]); }} canManage={canManageUnits} />
              {!catalog.previewFacets && <div hidden={isGroup}><ProductPhotoEditor key={imageDraft} onChange={setImageIds} onBusy={photoBusy} /></div>}
              {showPrice && <section className="product-form-card"><h3>Giá bán</h3>
                <label className="field">Giá bán cơ bản (₫)<MoneyInput required={requireSalePrice} maxDigits={12}
                  value={salePrice} onValueChange={setSalePrice} /></label>
                {canSeeSalePrice && <PriceListPicker baseUnitId={baseUnitId} unitSetup={unitDraft.setup}
                  draft={priceDraft} onChange={setPriceDraft} />}
              </section>}
              {!isGroup && <section className="product-form-card"><h3>Tồn kho</h3>
                <p className="dialog-description">Tồn dưới mức ít nhất hoặc trên mức nhiều nhất sẽ được đánh dấu trong danh sách hàng hóa.</p>
                <label className="field">Định mức tồn ít nhất<MoneyInput aria-label="Định mức tồn ít nhất" maxDigits={10} value={minStock} onValueChange={value => { setMinStock(value); setValidationError(''); }} /></label>
                <label className="field">Định mức tồn nhiều nhất<MoneyInput aria-label="Định mức tồn nhiều nhất" maxDigits={10} value={maxStock} onValueChange={value => { setMaxStock(value); setValidationError(''); }} /></label>
              </section>}
              {!catalog.previewFacets && <section className="product-form-card"><h3>Vị trí, trọng lượng</h3>
                <p className="dialog-description">Nơi xếp hàng trong cửa hàng và trọng lượng để tính giao hàng.</p>
                <ProductLocationFields draft={info} onChange={changeInfo} />
                <ProductWeightField draft={info} onChange={changeInfo} />
              </section>}
              {canSeeSuppliers && !catalog.previewFacets && <ProductSupplierFields selected={suppliers} onChange={setSuppliers} />}
              {!catalog.previewFacets && !isGroup &&
                <UnitSetupEditor key={baseUnitId || 'no-base'} baseUnitId={baseUnitId} basePrice={salePrice}
                  canEditPrice={canEditPrice} canSeePrice={canSeeSalePrice} onChange={setUnitDraft} />}
              {isGroup && <p className="dialog-description">Đơn vị cơ bản được dùng cho các dòng biến thể mới.</p>}
              {(isGroup || variants.generated) && (
                <div hidden={!isGroup}><ProductVariantsFields value={variants} onChange={value => {
                  setVariants(value);
                  setValidationError('');
                }} loadUnits={catalog.units} baseUnitId={baseUnitId} canManageAttributes={canManageUnits} onPhotoBusy={photoBusy} photoBusy={imageJobs > 0} canSeePrice={canSeeSalePrice} canEditPrice={canEditPrice} /></div>
              )}
              <div className="dialog-foot">
                {formError && <p className="status-error" role="alert">{formError}</p>}
                <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
                <button type="submit" name="save" className="button" disabled={!canSave || create.isPending}>{create.isPending ? 'Đang lưu…' : 'Lưu hàng hóa'}</button>
                {!singleOnly && !catalog.previewFacets && <button type="submit" name="save" value="continue" className="button secondary" disabled={!canSave || create.isPending}>{create.isPending ? 'Đang lưu…' : 'Lưu & Tạo thêm'}</button>}
              </div>
            </fieldset>
          </form>}
          {confirmation}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
