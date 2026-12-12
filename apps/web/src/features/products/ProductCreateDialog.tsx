import { useEffect, useRef, useState, type ReactElement } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { UnitSelect } from '../units/UnitSelect.js';
import { unitsKey } from '../units/unit-catalog.js';
import { ProductCopyFields } from './ProductCopyFields.js';
import { ProductVariantsFields, emptyVariantsDraft } from './ProductVariantsFields.js';
import { buildProductGroup, type ProductGroupInput } from './product-variants.js';
import { useProductDraftDismiss } from './use-product-draft-dismiss.js';
import {
  isStockThreshold, stockThresholdDefaults, stockThresholdError, type ProductCatalog, type ProductCopyInput,
  type ProductCopySource, type ProductInput,
} from './product-catalog.js';
import './product-variants.css';

type ProductCreateDialogProps = {
  catalog: ProductCatalog;
  onCreated: (kind: 'copy' | 'create') => void;
  canManageUnits: boolean;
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

export function ProductCreateDialog({ catalog, onCreated, canManageUnits, launcher, copySource, startOpen = false, onClosed }: ProductCreateDialogProps) {
  const [open, setOpen] = useState(startOpen);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [baseUnitId, setBaseUnitId] = useState('');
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
  const dirty = activeCopySource ? copyDirty : Boolean(sku || name || baseUnitId || thresholdsChanged || isGroup ||
    variants.attributes.some(attribute => attribute.attributeId || attribute.rawValues) || variants.generated);
  const currentVariants = variants.generated?.source === variants.attributes ? variants.generated : undefined;
  const canSave = isGroup ? currentVariants?.rows.some(row => !row.excluded) : baseUnitId;
  const cache = useQueryClient();
  type Save = { keepOpen: boolean } & (
    { kind: 'copy'; input: ProductCopyInput } | { kind: 'create'; input: ProductInput | ProductGroupInput }
  );
  const create = useMutation({
    mutationFn: async ({ input, kind }: Save) => {
      if (kind === 'copy') {
        if (!copySource || !catalog.saveCopy) throw new Error('Không thể lưu bản sao hàng hóa.');
        return catalog.saveCopy(copySource, input);
      }
      return 'variants' in input ? createProductGroup(input) : catalog.create(input);
    },
    onSuccess: async (_data, variables) => {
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
      }
      const refresh = Promise.all([
        cache.invalidateQueries({ queryKey: ['products'] }),
        cache.invalidateQueries({ queryKey: unitsKey }),
      ]);
      if (variables.keepOpen) void refresh;
      else await refresh;
    },
  });

  const { requestClose, confirmation, rememberFocus } = useProductDraftDismiss(dirty, create.isPending, () => {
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
    setMinStock(String(stockThresholdDefaults.minStock));
    setMaxStock(String(stockThresholdDefaults.maxStock));
    setSku('');
    setName('');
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
    setIsGroup(group);
    setValidationError('');
    create.reset();
  }

  function submit(keepOpen: boolean) {
    if (create.isPending || !canSave) return;
    if (isGroup && currentVariants) {
      const input = buildProductGroup(name, currentVariants.attributes, currentVariants.rows);
      if ('error' in input) {
        create.reset();
        setValidationError(input.error);
        return;
      }
      setValidationError('');
      create.mutate({ input, kind: 'create', keepOpen: keepOpen && !catalog.previewFacets });
    } else {
      const min = Number(minStock);
      const max = Number(maxStock);
      if (!isStockThreshold(minStock) || !isStockThreshold(maxStock) || min > max) {
        create.reset();
        setValidationError(stockThresholdError);
        return;
      }
      setValidationError('');
      create.mutate({ input: {
        sku, name, baseUnitId,
        ...(min !== stockThresholdDefaults.minStock ? { minStock: min } : {}),
        ...(max !== stockThresholdDefaults.maxStock ? { maxStock: max } : {}),
      }, kind: 'create', keepOpen: keepOpen && !catalog.previewFacets });
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      {startOpen ? null : <Dialog.Trigger asChild>
        {launcher?.button ?? <button type="button" className={copySource ? 'button secondary' : 'button'}>
          {copySource ? 'Sao chép' : 'Tạo hàng hóa'}
        </button>}
      </Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={isGroup || activeCopySource?.kind === 'group' ? 'dialog-content product-variants-dialog' : 'dialog-content'}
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
            {activeCopySource ? 'Chỉnh sửa thông tin và chọn các biến thể cần sao chép.' : isGroup ? 'Chọn thuộc tính và nhập thông tin từng SKU để tạo hàng nhiều biến thể.' : 'Nhập mã SKU, tên hàng và chọn đơn vị cơ bản.'}
          </Dialog.Description>
          {activeCopySource ? (
            <ProductCopyFields catalog={catalog} source={activeCopySource} canManageUnits={canManageUnits}
              pending={create.isPending} saveError={create.error} onDirtyChange={setCopyDirty}
              onSubmit={(input, keepOpen) => create.mutate({ input, kind: 'copy', keepOpen })} />
          ) : <form onSubmit={event => {
            event.preventDefault();
            submit(event.nativeEvent instanceof SubmitEvent && (event.nativeEvent.submitter as HTMLButtonElement | null)?.value === 'continue');
          }} aria-busy={create.isPending} noValidate={isGroup}>
            <fieldset className="form-fields dialog-form" disabled={create.isPending}>
              {!catalog.previewFacets && (
                <fieldset className="product-create-types">
                  <legend>Loại hàng</legend>
                  <label><input type="radio" name="product-type" checked={!isGroup} onChange={() => changeType(false)} /> Hàng đơn</label>
                  <label><input type="radio" name="product-type" checked={isGroup} onChange={() => changeType(true)} /> Hàng nhiều biến thể</label>
                </fieldset>
              )}
              {!isGroup && (
                <label className="field">Mã SKU<input ref={skuRef} required maxLength={64} value={sku} onChange={e => setSku(e.target.value)} /></label>
              )}
              <label className="field">Tên hàng<input required maxLength={200} value={name} onChange={e => {
                setName(e.target.value);
                setValidationError('');
                setSuccessMessage('');
              }} /></label>
              <UnitSelect loadUnits={catalog.units} value={baseUnitId} onChange={setBaseUnitId} canManage={canManageUnits} />
              {!isGroup && !activeCopySource && <>
                <label className="field">Định mức tồn ít nhất<input aria-label="Định mức tồn ít nhất" inputMode="numeric" value={minStock} onChange={event => { setMinStock(event.target.value); setValidationError(''); }} /></label>
                <label className="field">Định mức tồn nhiều nhất<input aria-label="Định mức tồn nhiều nhất" inputMode="numeric" value={maxStock} onChange={event => { setMaxStock(event.target.value); setValidationError(''); }} /></label>
              </>}
              {isGroup && <p className="dialog-description">Đơn vị cơ bản được dùng cho các dòng biến thể mới.</p>}
              {isGroup && (
                <ProductVariantsFields value={variants} onChange={value => {
                  setVariants(value);
                  setValidationError('');
                }} loadUnits={catalog.units} baseUnitId={baseUnitId} canManageAttributes={canManageUnits} />
              )}
              <div className="actions">
                <button type="submit" name="save" className="button" disabled={!canSave || create.isPending}>{create.isPending ? 'Đang lưu…' : 'Lưu hàng hóa'}</button>
                {!catalog.previewFacets && <button type="submit" name="save" value="continue" className="button secondary" disabled={!canSave || create.isPending}>{create.isPending ? 'Đang lưu…' : 'Lưu & Tạo thêm'}</button>}
                <Dialog.Close asChild><button type="button" className="button secondary">Hủy</button></Dialog.Close>
              </div>
            </fieldset>
            {(validationError || create.error) && <p className="status-error" role="alert">{validationError || create.error?.message}</p>}
          </form>}
          {successMessage && <p role="status">{successMessage}</p>}
          {confirmation}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
