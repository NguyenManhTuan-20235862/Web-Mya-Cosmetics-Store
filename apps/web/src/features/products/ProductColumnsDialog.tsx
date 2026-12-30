import { useRef, useState, type CSSProperties, type DragEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import {
  isVisibleProductColumn, productColumnLabels, productColumnsForDisplay, productColumnsKey,
  saveProductColumns, type ProductListColumns, type VisibleProductColumn,
} from './product-list-columns.js';

export function ProductColumnsDialog({ accountId, preferences, canSeeSalePrice, bookingAvailable = false, forecastAvailable = false }: {
  canSeeSalePrice: boolean;
  accountId: string;
  bookingAvailable?: boolean;
  forecastAvailable?: boolean;
  preferences: UseQueryResult<ProductListColumns>;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<CSSProperties>({});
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
      if (next) {
        save.reset();
        const from = trigger.current?.getBoundingClientRect();
        if (from) setPlace({ '--columns-top': from.bottom + 4 + 'px', '--columns-end': document.documentElement.clientWidth - from.right + 'px' } as CSSProperties);
      }
      setOpen(next);
    }}>
      <Dialog.Trigger asChild>
        <button ref={trigger} type="button" className="button secondary list-toolbar-icon-button product-columns-trigger"
          aria-label="Hiển thị cột" title="Hiển thị cột"><ListToolbarIcon name="columns" /></button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay product-columns-overlay" />
        <Dialog.Content className="dialog-content product-columns-panel" style={place}>
          <Dialog.Title className="sr-only">Hiển thị cột</Dialog.Title>
          <Dialog.Description className="sr-only">
            Giữ ít nhất một cột. Một số cột bị khóa chưa có dữ liệu.
          </Dialog.Description>
          {preferences.data ? (
            <ProductColumnsForm bookingAvailable={bookingAvailable} forecastAvailable={forecastAvailable} canSeeSalePrice={canSeeSalePrice} initial={{ columns: preferences.data.columns.filter(key => canSeeSalePrice || key !== 'salePrice') }} saving={save.isPending} error={save.error}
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
              <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ProductColumnsForm({ initial, saving, error, onSave, canSeeSalePrice, bookingAvailable, forecastAvailable }: {
  canSeeSalePrice: boolean;
  initial: ProductListColumns;
  bookingAvailable: boolean;
  forecastAvailable: boolean;
  saving: boolean;
  error: Error | null;
  onSave: (value: ProductListColumns) => void;
}) {
  const visible = (key: string): key is VisibleProductColumn => isVisibleProductColumn(key, bookingAvailable, forecastAvailable);
  const [columns, setColumns] = useState<ProductListColumns['columns']>(() => initial.columns.some(visible)
    ? initial.columns : [...initial.columns, ...productColumnsForDisplay(initial)]);
  const [ordering, setOrdering] = useState(false);
  const [dragging, setDragging] = useState<VisibleProductColumn | null>(null);
  const visibleCount = columns.filter(visible).length;
  const orderedVisible = columns.filter(visible);

  function moveColumn(column: VisibleProductColumn, target: VisibleProductColumn) {
    if (column === target) return;
    setColumns(current => {
      const from = current.indexOf(column);
      const to = current.indexOf(target);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      next.splice(from, 1);
      next.splice(to, 0, column);
      return next;
    });
  }

  function dropColumn(event: DragEvent<HTMLLIElement>, target: VisibleProductColumn) {
    event.preventDefault();
    if (dragging) moveColumn(dragging, target);
    setDragging(null);
  }

  return (
    <form className="dialog-form product-column-form" aria-busy={saving} onSubmit={event => {
      event.preventDefault();
      if (visibleCount && !saving) onSave({ columns });
    }}>
      <fieldset className="product-column-options" disabled={saving}>
        <legend className="sr-only">Cột trong bảng hàng hóa</legend>
        {Object.entries(productColumnLabels).map(([key, label]) => {
          if (key === 'salePrice' && !canSeeSalePrice) return null;
          const available = visible(key);
          const checked = available && columns.includes(key);
          return (
            <label key={key} title={available ? undefined : 'Chưa có dữ liệu'}>
              <input type="checkbox" checked={checked} disabled={!available || (checked && visibleCount === 1)}
                onChange={event => {
                  if (!visible(key)) return;
                  const show = event.target.checked;
                  setColumns(current => show ? [...current, key] : current.filter(column => column !== key));
                }} />
              {label}
            </label>
          );
        })}
      </fieldset>
      {ordering && <fieldset className="product-column-order" disabled={saving}>
        <legend>Thứ tự cột (kéo thả hoặc bấm mũi tên)</legend>
        <ol aria-label="Thứ tự cột đang hiển thị">
          {orderedVisible.map((key, index) => (
            <li key={key} draggable={!saving} onDragStart={event => {
              setDragging(key);
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', key);
            }} onDragOver={event => event.preventDefault()} onDrop={event => dropColumn(event, key)}
              onDragEnd={() => setDragging(null)} data-dragging={dragging === key || undefined}>
              <span>{productColumnLabels[key]}</span>
              <button type="button" className="button secondary list-toolbar-icon-button" title="Đưa lên" aria-label={`Đưa ${productColumnLabels[key]} lên`}
                disabled={index === 0} onClick={() => moveColumn(key, orderedVisible[index - 1]!)}><ListToolbarIcon name="chevronUp" /></button>
              <button type="button" className="button secondary list-toolbar-icon-button" title="Đưa xuống" aria-label={`Đưa ${productColumnLabels[key]} xuống`}
                disabled={index === orderedVisible.length - 1} onClick={() => moveColumn(key, orderedVisible[index + 1]!)}><ListToolbarIcon name="chevron" /></button>
            </li>
          ))}
        </ol>
      </fieldset>}
      <div className="dialog-foot">
        {error && <p className="status-error" role="alert">{error.message}</p>}
        <button type="button" className="text-link product-column-order-toggle" aria-expanded={ordering} onClick={() => setOrdering(open => !open)}>{ordering ? 'Ẩn thứ tự' : 'Đổi thứ tự cột'}</button>
        <Dialog.Close asChild><button type="button" className="button secondary" disabled={saving}>Bỏ qua</button></Dialog.Close>
        <button type="submit" className="button" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu cấu hình'}</button>
      </div>
    </form>
  );
}
