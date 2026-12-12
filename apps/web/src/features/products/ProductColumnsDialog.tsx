import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import {
  isVisibleProductColumn, productColumnLabels, productColumnsForDisplay, productColumnsKey,
  saveProductColumns, type ProductListColumns,
} from './product-list-columns.js';

export function ProductColumnsDialog({ accountId, preferences }: {
  accountId: string;
  preferences: UseQueryResult<ProductListColumns>;
}) {
  const [open, setOpen] = useState(false);
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: saveProductColumns,
    onSuccess: async data => {
      const key = productColumnsKey(accountId);
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData(key, data);
      setOpen(false);
    },
  });

  return (
    <Dialog.Root open={open} onOpenChange={next => {
      if (save.isPending) return;
      if (next) save.reset();
      setOpen(next);
    }}>
      <Dialog.Trigger asChild>
        <button type="button" className="button secondary list-toolbar-icon-button product-columns-trigger"
          aria-label="Hiển thị cột" title="Hiển thị cột"><ListToolbarIcon name="columns" /></button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Hiển thị cột</Dialog.Title>
          <Dialog.Description className="dialog-description">
            Giữ ít nhất một cột. Một số cột bị khóa chưa có dữ liệu.
          </Dialog.Description>
          {preferences.data ? (
            <ProductColumnsForm initial={preferences.data} saving={save.isPending} error={save.error}
              onSave={save.mutate} />
          ) : (
            <div className="dialog-form product-column-form">
              {preferences.error ? (
                <>
                  <p className="status-error" role="alert">{preferences.error.message}</p>
                  <button type="button" className="button secondary" disabled={preferences.isFetching}
                    onClick={() => void preferences.refetch()}>Thử lại</button>
                </>
              ) : <p role="status">Đang tải cấu hình cột…</p>}
              <Dialog.Close asChild><button type="button" className="button secondary">Hủy</button></Dialog.Close>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ProductColumnsForm({ initial, saving, error, onSave }: {
  initial: ProductListColumns;
  saving: boolean;
  error: Error | null;
  onSave: (value: ProductListColumns) => void;
}) {
  const [columns, setColumns] = useState(() => initial.columns.some(isVisibleProductColumn)
    ? initial.columns : [...initial.columns, ...productColumnsForDisplay(initial)]);
  const visibleCount = columns.filter(isVisibleProductColumn).length;

  return (
    <form className="dialog-form product-column-form" aria-busy={saving} onSubmit={event => {
      event.preventDefault();
      if (visibleCount && !saving) onSave({ columns });
    }}>
      <fieldset className="product-column-options" disabled={saving}>
        <legend className="sr-only">Cột trong bảng hàng hóa</legend>
        {Object.entries(productColumnLabels).map(([key, label]) => {
          const available = isVisibleProductColumn(key);
          const checked = available && columns.includes(key);
          return (
            <label key={key}>
              <input type="checkbox" checked={checked} disabled={!available || (checked && visibleCount === 1)}
                onChange={event => {
                  if (!available) return;
                  const show = event.target.checked;
                  setColumns(current => show ? [...current, key] : current.filter(column => column !== key));
                }} />
              {label}
            </label>
          );
        })}
      </fieldset>
      {error && <p className="status-error" role="alert">{error.message}</p>}
      <div className="actions">
        <button type="submit" className="button" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu cấu hình'}</button>
        <Dialog.Close asChild><button type="button" className="button secondary" disabled={saving}>Hủy</button></Dialog.Close>
      </div>
    </form>
  );
}
