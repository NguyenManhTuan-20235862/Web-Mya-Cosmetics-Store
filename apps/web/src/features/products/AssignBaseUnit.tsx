import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UnitSelect } from '../units/UnitSelect.js';
import { unitsKey } from '../units/unit-catalog.js';
import type { CatalogProduct, ProductCatalog } from './product-catalog.js';

type AssignBaseUnitProps = {
  product: CatalogProduct;
  loadUnits: ProductCatalog['units'];
  assign: NonNullable<ProductCatalog['assignBaseUnit']>;
  onAssigned?: (() => void) | undefined;
};

export function AssignBaseUnit({ product, loadUnits, assign, onAssigned }: AssignBaseUnitProps) {
  const [open, setOpen] = useState(false);
  const [baseUnitId, setBaseUnitId] = useState('');
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: () => assign(product.id, baseUnitId),
    onSuccess: async () => {
      setOpen(false);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['products'] }),
        cache.invalidateQueries({ queryKey: unitsKey }),
      ]);
      onAssigned?.();
    },
  });

  return (
    <Dialog.Root open={open} onOpenChange={next => {
      if (save.isPending) return;
      if (next) {
        setBaseUnitId('');
        save.reset();
      }
      setOpen(next);
    }}>
      <Dialog.Trigger asChild><button type="button" className="button secondary">Gán đơn vị</button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Gán đơn vị cơ bản</Dialog.Title>
          <Dialog.Description>{product.sku} · Tồn hiện tại {product.onHand.toLocaleString('vi-VN')}</Dialog.Description>
          <form aria-busy={save.isPending} onSubmit={event => {
            event.preventDefault();
            if (baseUnitId && !save.isPending) save.mutate();
          }}>
            <fieldset className="form-fields dialog-form" disabled={save.isPending}>
              <UnitSelect loadUnits={loadUnits} value={baseUnitId} onChange={setBaseUnitId} canManage />
              {save.isError && <p className="status-error" role="alert">{save.error.message}</p>}
              <div className="dialog-foot">
                <Dialog.Close asChild><button className="button secondary" type="button">Bỏ qua</button></Dialog.Close>
                <button className="button" type="submit" disabled={!baseUnitId}>{save.isPending ? 'Đang lưu…' : 'Lưu'}</button>
              </div>
            </fieldset>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
