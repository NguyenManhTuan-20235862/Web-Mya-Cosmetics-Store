import { useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { GoodsSettingsNav } from '../attributes/GoodsSettingsNav.js';
import { deleteUnit, listUnits, saveUnit, unitsKey, type Unit } from './unit-catalog.js';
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
  const units = useQuery({ queryKey: unitsKey, queryFn: listUnits });
  const change = useMutation({
    mutationFn: (current: Action) => current.type === 'delete'
      ? deleteUnit(current.unit.id)
      : saveUnit(name, current.type === 'rename' ? current.unit.id : undefined),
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
    opener.current = button;
    setName(current.type === 'create' ? '' : current.unit.name);
    setNotice('');
    change.reset();
    setAction(current);
  }

  const deleting = action?.type === 'delete';
  return (
    <section className="units-page">
      <header className="page-heading units-heading">
        <div>
          <p>Thiết lập / Hàng hóa</p>
          <h1>Đơn vị tính</h1>
        </div>
        <button className="button" type="button" ref={createButton} aria-haspopup="dialog"
          onClick={event => open({ type: 'create' }, event.currentTarget)}>Tạo đơn vị tính</button>
      </header>
      <GoodsSettingsNav />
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
        <div className="table-scroll" role="region" aria-label="Danh mục đơn vị tính" tabIndex={0}>
          <table className="data-table units-table">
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
      <Dialog.Root open={action !== null} onOpenChange={next => { if (!next && !change.isPending) setAction(null); }}>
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
                  if (!change.isPending) change.mutate(action);
                }}>
                  <fieldset className="form-fields dialog-form" disabled={change.isPending}>
                    {!deleting && <label className="field">Tên đơn vị tính
                      <input required maxLength={100} value={name} aria-invalid={change.isError || undefined}
                        aria-describedby={change.isError ? errorId : undefined}
                        onChange={event => setName(event.target.value)} />
                    </label>}
                    {change.isError && <p id={errorId} className="status-error" role="alert">{change.error.message}</p>}
                    <div className="actions">
                      <Dialog.Close asChild><button className="button secondary" type="button">Bỏ qua</button></Dialog.Close>
                      <button className="button" type="submit">
                        {change.isPending ? 'Đang xử lý…' : deleting ? 'Xóa đơn vị tính' : 'Lưu'}
                      </button>
                    </div>
                  </fieldset>
                </form>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
