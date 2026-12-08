import { useState, type ReactElement } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ProductCatalog, ProductInput } from './product-catalog.js';

type ProductCreateDialogProps = {
  catalog: ProductCatalog;
  onCreated: () => void;
  launcher?: { button: ReactElement; restoreFocus: () => void };
};

export function ProductCreateDialog({ catalog, onCreated, launcher }: ProductCreateDialogProps) {
  const [open, setOpen] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const cache = useQueryClient();
  const create = useMutation({
    mutationFn: (input: ProductInput) => catalog.create(input),
    onSuccess: async () => {
      setOpen(false);
      setSku('');
      setName('');
      onCreated();
      await cache.invalidateQueries({ queryKey: ['products'] });
    },
  });

  function changeOpen(next: boolean) {
    if (create.isPending) return;
    setOpen(next);
    if (!next) {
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
          <Dialog.Description className="sr-only">Nhập mã SKU và tên hàng.</Dialog.Description>
          <form onSubmit={event => {
            event.preventDefault();
            if (!create.isPending) create.mutate({ sku, name });
          }} aria-busy={create.isPending}>
            <fieldset className="form-fields dialog-form" disabled={create.isPending}>
              <label className="field">Mã SKU<input required maxLength={64} value={sku} onChange={e => setSku(e.target.value)} /></label>
              <label className="field">Tên hàng<input required maxLength={200} value={name} onChange={e => setName(e.target.value)} /></label>
              <div className="actions">
                <button type="submit" className="button">{create.isPending ? 'Đang lưu…' : 'Lưu hàng hóa'}</button>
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
