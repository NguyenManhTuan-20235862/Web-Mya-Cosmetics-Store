import { useState, type ReactElement } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { UnitSelect } from '../units/UnitSelect.js';
import { unitsKey } from '../units/unit-catalog.js';
import { ProductCopyFields } from './ProductCopyFields.js';
import { ProductVariantsFields, emptyVariantsDraft } from './ProductVariantsFields.js';
import { buildProductGroup, type ProductGroupInput } from './product-variants.js';
import type { ProductCatalog, ProductCopyInput, ProductCopySource, ProductInput } from './product-catalog.js';
import './product-variants.css';

type ProductCreateDialogProps = {
  catalog: ProductCatalog;
  onCreated: () => void;
  canManageUnits: boolean;
  launcher?: { button: ReactElement; restoreFocus: () => void };
  copySource?: ProductCopySource;
};

async function createProductGroup(body: ProductGroupInput): Promise<components['schemas']['ProductGroupCreated']> {
  const { data, error } = await api.POST('/api/v1/product-groups', { body });
  if (!data) throw new Error(error?.detail ?? 'Không tạo được hàng nhiều biến thể.');
  return data;
}

export function ProductCreateDialog({ catalog, onCreated, canManageUnits, launcher, copySource }: ProductCreateDialogProps) {
  const [open, setOpen] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [baseUnitId, setBaseUnitId] = useState('');
  const [isGroup, setIsGroup] = useState(false);
  const [variants, setVariants] = useState(emptyVariantsDraft);
  const [validationError, setValidationError] = useState('');
  const currentVariants = variants.generated?.source === variants.attributes ? variants.generated : undefined;
  const canSave = isGroup ? currentVariants?.rows.some(row => !row.excluded) : baseUnitId;
  const cache = useQueryClient();
  const create = useMutation({
    mutationFn: async (input: ProductInput | ProductGroupInput | ProductCopyInput) => {
      if ('rows' in input) {
        if (!copySource || !catalog.saveCopy) throw new Error('Không thể lưu bản sao hàng hóa.');
        return catalog.saveCopy(copySource, input);
      }
      return 'variants' in input ? createProductGroup(input) : catalog.create(input);
    },
    onSuccess: async () => {
      setOpen(false);
      clearDraft();
      onCreated();
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['products'] }),
        cache.invalidateQueries({ queryKey: unitsKey }),
      ]);
    },
  });

  function clearDraft() {
    setBaseUnitId('');
    setSku('');
    setName('');
    setIsGroup(false);
    setVariants(emptyVariantsDraft());
    setValidationError('');
  }

  function changeOpen(next: boolean) {
    if (create.isPending) return;
    setOpen(next);
    if (!next) {
      clearDraft();
      create.reset();
    }
  }

  function changeType(group: boolean) {
    setIsGroup(group);
    setValidationError('');
    create.reset();
  }

  function submit() {
    if (create.isPending || !canSave) return;
    if (isGroup && currentVariants) {
      const input = buildProductGroup(name, currentVariants.attributes, currentVariants.rows);
      if ('error' in input) {
        create.reset();
        setValidationError(input.error);
        return;
      }
      setValidationError('');
      create.mutate(input);
    } else {
      create.mutate({ sku, name, baseUnitId });
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>
        {launcher?.button ?? <button type="button" className={copySource ? 'button secondary' : 'button'}>
          {copySource ? 'Sao chép' : 'Tạo hàng hóa'}
        </button>}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={isGroup || copySource?.kind === 'group' ? 'dialog-content product-variants-dialog' : 'dialog-content'} onCloseAutoFocus={event => {
          if (launcher) {
            event.preventDefault();
            launcher.restoreFocus();
          }
        }}>
          <Dialog.Title>{copySource ? 'Sao chép hàng hóa' : 'Tạo hàng hóa'}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {copySource ? 'Chỉnh sửa thông tin và chọn các biến thể cần sao chép.' : isGroup ? 'Chọn thuộc tính và nhập thông tin từng SKU để tạo hàng nhiều biến thể.' : 'Nhập mã SKU, tên hàng và chọn đơn vị cơ bản.'}
          </Dialog.Description>
          {copySource ? (
            <ProductCopyFields catalog={catalog} source={copySource} canManageUnits={canManageUnits}
              pending={create.isPending} saveError={create.error} onSubmit={create.mutate} />
          ) : <form onSubmit={event => {
            event.preventDefault();
            submit();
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
                <label className="field">Mã SKU<input required maxLength={64} value={sku} onChange={e => setSku(e.target.value)} /></label>
              )}
              <label className="field">Tên hàng<input required maxLength={200} value={name} onChange={e => {
                setName(e.target.value);
                setValidationError('');
              }} /></label>
              <UnitSelect loadUnits={catalog.units} value={baseUnitId} onChange={setBaseUnitId} canManage={canManageUnits} />
              {isGroup && <p className="dialog-description">Đơn vị cơ bản được dùng cho các dòng biến thể mới.</p>}
              {isGroup && (
                <ProductVariantsFields value={variants} onChange={value => {
                  setVariants(value);
                  setValidationError('');
                }} loadUnits={catalog.units} baseUnitId={baseUnitId} canManageAttributes={canManageUnits} />
              )}
              <div className="actions">
                <button type="submit" className="button" disabled={!canSave}>{create.isPending ? 'Đang lưu…' : 'Lưu hàng hóa'}</button>
                <Dialog.Close asChild><button type="button" className="button secondary">Hủy</button></Dialog.Close>
              </div>
            </fieldset>
            {(validationError || create.error) && <p className="status-error" role="alert">{validationError || create.error?.message}</p>}
          </form>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
