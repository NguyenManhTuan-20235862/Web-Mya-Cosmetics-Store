import { useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { catalogNameKey, DiscardNotice, normalizeCatalogName, useDraftDismiss, useSubmitOnce, validCatalogName } from '../attributes/catalog-form.js';
import { GoodsSettingsBack, SettingsSidebar } from '../attributes/SettingsSidebar.js';
import { deleteUnit, listUnits, saveUnit, unitsKey, type Unit } from './unit-catalog.js';
import '../attributes/goods-settings.css';
import './units.css';

type Action = { type: 'create' } | { type: 'rename' | 'delete'; unit: Unit };
const titles = { create: 'Tạo đơn vị tính', rename: 'Đổi tên đơn vị tính', delete: 'Xóa đơn vị tính' };


export function UnitsSettings() {
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  const createButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const errorId = useId();
  const client = useQueryClient();
  const dismiss = useDraftDismiss();
  const submitOnce = useSubmitOnce();
  const units = useQuery({ queryKey: unitsKey, queryFn: listUnits });
  const change = useMutation({
    mutationFn: (current: Action) => current.type === 'delete'
      ? deleteUnit(current.unit.id)
      : saveUnit(normalizeCatalogName(name), current.type === 'rename' ? current.unit.id : undefined),
    onSuccess: async (_data, current) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: unitsKey }),
        client.invalidateQueries({ queryKey: ['products'] }),
      ]);
      setNotice(current.type === 'delete' ? 'Đã xóa đơn vị tính.' : 'Đã lưu đơn vị tính.');
      setAction(null);
    },
  });

  function open(current: Action, button: HTMLButtonElement) {
    dismiss.reset();
    opener.current = button;
    setName(current.type === 'create' ? '' : current.unit.name);
    setNotice('');
    change.reset();
    setAction(current);
  }

  const deleting = action?.type === 'delete';
  const normalized = normalizeCatalogName(name);
  const dirty = !deleting && normalized !== (action?.type === 'rename' ? normalizeCatalogName(action.unit.name) : '');
  const duplicate = !deleting && !!normalized && units.data?.some(unit =>
    unit.id !== (action?.type === 'rename' ? action.unit.id : '') && catalogNameKey(unit.name) === catalogNameKey(normalized));
  return (
    <div className="goods-settings-layout"><SettingsSidebar label="Thiết lập" /><article className="units-page">
      <header className="page-heading units-heading">
        <div>
          <GoodsSettingsBack />
          <h1>Đơn vị tính</h1>
        </div>
        <button className="button" type="button" ref={createButton} aria-haspopup="dialog"
          onClick={event => open({ type: 'create' }, event.currentTarget)}>Tạo đơn vị tính</button>
      </header>
      {notice && <p role="status">{notice}</p>}
      {units.isPending && <p role="status">Đang tải đơn vị tính…</p>}
      {units.isError && (
        <div>
          <p className="status-error" role="alert">{units.error.message}</p>
          <button className="button secondary" type="button" onClick={() => void units.refetch()}>Thử lại</button>
        </div>
      )}
      {units.data?.length === 0 && <p className="card">Chưa có đơn vị tính.</p>}
      {!!units.data?.length && (
        <div className="work-inset" role="region" aria-label="Danh mục đơn vị tính" tabIndex={0}>
          <table className="work-table units-table">
            <thead><tr><th scope="col">Tên đơn vị tính</th><th scope="col" className="numeric">Số SKU</th><th scope="col">Thao tác</th></tr></thead>
            <tbody>{units.data.map(unit => (
              <tr key={unit.id}>
                <th scope="row">{unit.name}</th>
                <td className="numeric">{unit.skuCount.toLocaleString('vi-VN')}</td>
                <td><div className="units-actions">
                  <button className="button secondary" type="button" aria-haspopup="dialog" aria-label={'Đổi tên ' + unit.name}
                    onClick={event => open({ type: 'rename', unit }, event.currentTarget)}>Đổi tên</button>
                  <button className="button secondary" type="button" aria-haspopup="dialog" aria-label={'Xóa ' + unit.name}
                    disabled={unit.skuCount > 0} onClick={event => open({ type: 'delete', unit }, event.currentTarget)}>Xóa</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <Dialog.Root open={action !== null} onOpenChange={next => { if (!next && !change.isPending) dismiss.request(dirty, () => setAction(null)); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content" onCloseAutoFocus={event => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus();
            else createButton.current?.focus();
          }}>
            {action && (
              <>
                <Dialog.Title>{titles[action.type]}</Dialog.Title>
                <Dialog.Description className={deleting ? undefined : 'sr-only'}>
                  {deleting ? 'Xóa đơn vị tính ' + action.unit.name + '?' : 'Nhập tên đơn vị tính.'}
                </Dialog.Description>
                <form aria-busy={change.isPending} onSubmit={event => {
                  event.preventDefault();
                  if (!change.isPending && !dismiss.confirming && (deleting || (validCatalogName(normalized) && !duplicate))) {
                    submitOnce(() => change.mutateAsync(action));
                  }
                }}>
                  <fieldset className="form-fields dialog-form" disabled={change.isPending || dismiss.confirming}>
                    {!deleting && <label className="field">Tên đơn vị tính
                      <input required maxLength={100} value={name} aria-invalid={change.isError || undefined}
                        aria-describedby={change.isError ? errorId : undefined}
                        onChange={event => { setName(event.target.value); change.reset(); }} />
                    </label>}
                    {duplicate && <p className="status-error" role="alert">Tên đơn vị tính đã tồn tại</p>}
                    {change.isError && <p id={errorId} className="status-error" role="alert">{change.error.message}</p>}
                    <div className="dialog-foot">
                      <Dialog.Close asChild><button className="button secondary" type="button">Bỏ qua</button></Dialog.Close>
                      <button className={'button' + (deleting ? ' danger' : '')} type="submit" disabled={!deleting && (!validCatalogName(normalized) || !!duplicate)}>
                        {change.isPending ? 'Đang xử lý…' : deleting ? 'Xóa đơn vị tính' : 'Lưu'}
                      </button>
                    </div>
                  </fieldset>
                </form>
                {dismiss.confirming && <DiscardNotice onKeep={dismiss.keep} onDiscard={() => { dismiss.reset(); setAction(null); }} />}
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </article></div>
  );
}
