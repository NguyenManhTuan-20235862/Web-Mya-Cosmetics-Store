import { useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { catalogNameKey, DiscardNotice, normalizeCatalogName, useDraftDismiss, useSubmitOnce, validCatalogName } from './catalog-form.js';
import {
  deleteProductAttribute, listProductAttributes, productAttributesKey, saveProductAttribute, type ProductAttribute,
} from './attribute-catalog.js';
import { GoodsSettingsBack, SettingsSidebar } from './SettingsSidebar.js';
import './goods-settings.css';
import '../units/units.css';

type Action = { type: 'create' } | { type: 'rename' | 'delete'; attribute: ProductAttribute };
const titles = { create: 'Tạo thuộc tính', rename: 'Đổi tên thuộc tính', delete: 'Xóa thuộc tính' };


function searchText(text: string) {
  return text.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('vi').normalize('NFD')
    .replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
}

export function AttributesSettings({ canManage }: { canManage: boolean }) {
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const createButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const errorId = useId();
  const client = useQueryClient();
  const dismiss = useDraftDismiss();
  const submitOnce = useSubmitOnce();
  const attributes = useQuery({ queryKey: productAttributesKey, queryFn: listProductAttributes });
  const change = useMutation({
    mutationFn: (current: Action) => current.type === 'delete'
      ? deleteProductAttribute(current.attribute.id)
      : saveProductAttribute(normalizeCatalogName(name), current.type === 'rename' ? current.attribute.id : undefined),
    onSuccess: async (_data, current) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: productAttributesKey }),
        client.invalidateQueries({ queryKey: ['products'] }),
      ]);
      setNotice(current.type === 'delete' ? 'Đã xóa thuộc tính.' : 'Đã lưu thuộc tính.');
      setAction(null);
    },
  });

  function open(current: Action, button: HTMLButtonElement) {
    dismiss.reset();
    opener.current = button;
    setName(current.type === 'create' ? '' : current.attribute.name);
    setNotice('');
    change.reset();
    setAction(current);
  }

  const query = searchText(search);
  const visible = attributes.data?.filter(attribute => searchText(attribute.name).includes(query)) ?? [];
  const deleting = action?.type === 'delete';
  const normalized = normalizeCatalogName(name);
  const dirty = !deleting && normalized !== (action?.type === 'rename' ? normalizeCatalogName(action.attribute.name) : '');
  const duplicate = !deleting && !!normalized && attributes.data?.some(attribute =>
    attribute.id !== (action?.type === 'rename' ? action.attribute.id : '') && catalogNameKey(attribute.name) === catalogNameKey(normalized));

  return (
    <div className="goods-settings-layout"><SettingsSidebar label="Thiết lập" /><article className="units-page">
      <header className="page-heading units-heading">
        <div>
          <GoodsSettingsBack />
          <h1>Thuộc tính</h1>
        </div>
        {canManage && <button className="button" type="button" ref={createButton} aria-haspopup="dialog"
          onClick={event => open({ type: 'create' }, event.currentTarget)}>Tạo thuộc tính</button>}
      </header>
      <label className="field attribute-search">Tìm thuộc tính
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      {notice && <p role="status">{notice}</p>}
      {attributes.isPending && <p role="status">Đang tải thuộc tính…</p>}
      {attributes.isError && (
        <div>
          <p className="status-error" role="alert">{attributes.error.message}</p>
          <button className="button secondary" type="button" onClick={() => void attributes.refetch()}>Thử lại</button>
        </div>
      )}
      {attributes.data?.length === 0 && <p className="card" role="status">Chưa có thuộc tính.</p>}
      {!!attributes.data?.length && visible.length === 0 && (
        <p className="card" role="status">Không tìm thấy thuộc tính phù hợp.</p>
      )}
      {visible.length > 0 && (
        <div className="work-inset" role="region" aria-label="Danh mục thuộc tính" tabIndex={0}>
          <table className="work-table units-table attributes-table">
            <thead><tr><th scope="col">Tên thuộc tính</th>{canManage && <th scope="col">Thao tác</th>}</tr></thead>
            <tbody>{visible.map(attribute => (
              <tr key={attribute.id}>
                <th scope="row">{attribute.name}</th>
                {canManage && <td><div className="units-actions">
                  <button className="button secondary" type="button" aria-haspopup="dialog" aria-label={'Đổi tên ' + attribute.name}
                    onClick={event => open({ type: 'rename', attribute }, event.currentTarget)}>Đổi tên</button>
                  <button className="button secondary" type="button" aria-haspopup="dialog" aria-label={'Xóa ' + attribute.name}
                    onClick={event => open({ type: 'delete', attribute }, event.currentTarget)}>Xóa</button>
                </div></td>}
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
                <Dialog.Description className={deleting ? 'attribute-confirmation' : 'sr-only'}>
                  {deleting ? 'Xóa thuộc tính “' + action.attribute.name + '”?' : 'Nhập tên thuộc tính.'}
                </Dialog.Description>
                <form aria-busy={change.isPending} onSubmit={event => {
                  event.preventDefault();
                  if (!change.isPending && !dismiss.confirming && (deleting || (validCatalogName(normalized) && !duplicate))) {
                    submitOnce(() => change.mutateAsync(action));
                  }
                }}>
                  <fieldset className="form-fields dialog-form" disabled={change.isPending || dismiss.confirming}>
                    {!deleting && <label className="field">Tên thuộc tính
                      <input required maxLength={100} value={name} aria-invalid={change.isError || duplicate || undefined}
                        aria-describedby={change.isError ? errorId : undefined}
                        onChange={event => { setName(event.target.value); change.reset(); }} />
                    </label>}
                    {duplicate && <p className="status-error" role="alert">Tên thuộc tính đã tồn tại</p>}
                    {change.isError && <p id={errorId} className="status-error" role="alert">{change.error.message}</p>}
                    <div className="dialog-foot">
                      <Dialog.Close asChild><button className="button secondary" type="button">Bỏ qua</button></Dialog.Close>
                      <button className={'button' + (deleting ? ' danger' : '')} type="submit" disabled={!deleting && (!validCatalogName(normalized) || !!duplicate)}>
                        {change.isPending ? 'Đang xử lý…' : deleting ? 'Xóa thuộc tính' : 'Lưu'}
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
