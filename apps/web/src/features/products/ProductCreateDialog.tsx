import { useState, type ReactElement } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UnitSelect } from '../units/UnitSelect.js';
import { unitsKey } from '../units/unit-catalog.js';
import type { ProductCatalog, ProductInput } from './product-catalog.js';

type ProductCreateDialogProps = {
  catalog: ProductCatalog;
  onCreated: () => void;
  canManageUnits: boolean;
  launcher?: { button: ReactElement; restoreFocus: () => void };
};

export function ProductCreateDialog({ catalog, onCreated, canManageUnits, launcher }: ProductCreateDialogProps) {
  const [open, setOpen] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [baseUnitId, setBaseUnitId] = useState('');
  const cache = useQueryClient();
  const create = useMutation({
    mutationFn: (input: ProductInput) => catalog.create(input),
    onSuccess: async () => {
      setOpen(false);
      setBaseUnitId('');
      setSku('');
      setName('');
      onCreated();
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['products'] }),
        cache.invalidateQueries({ queryKey: unitsKey }),
      ]);
    },
  });

  function changeOpen(next: boolean) {
    if (create.isPending) return;
    setOpen(next);
    if (!next) {
      setBaseUnitId('');
      setSku('');
      setName('');
      create.reset();
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>
        {launcher?.button ?? <button type="button" className="button">Tạo hàng hóa</button>}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content" onCloseAutoFocus={event => {
          if (launcher) {
            event.preventDefault();
            launcher.restoreFocus();
          }
        }}>
          <Dialog.Title>Tạo hàng hóa</Dialog.Title>
          <Dialog.Description className="sr-only">Nhập mã SKU, tên hàng và chọn đơn vị cơ bản.</Dialog.Description>
          <form onSubmit={event => {
            event.preventDefault();
            if (baseUnitId && !create.isPending) create.mutate({ sku, name, baseUnitId });
          }} aria-busy={create.isPending}>
            <fieldset className="form-fields dialog-form" disabled={create.isPending}>
              <label className="field">Mã SKU<input required maxLength={64} value={sku} onChange={e => setSku(e.target.value)} /></label>
              <label className="field">Tên hàng<input required maxLength={200} value={name} onChange={e => setName(e.target.value)} /></label>
              <UnitSelect loadUnits={catalog.units} value={baseUnitId} onChange={setBaseUnitId} canManage={canManageUnits} />
              <div className="actions">
                <button type="submit" className="button" disabled={!baseUnitId}>{create.isPending ? 'Đang lưu…' : 'Lưu hàng hóa'}</button>
                <Dialog.Close asChild><button type="button" className="button secondary">Hủy</button></Dialog.Close>
              </div>
            </fieldset>
            {create.error && <p className="status-error" role="alert">{create.error.message}</p>}
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
