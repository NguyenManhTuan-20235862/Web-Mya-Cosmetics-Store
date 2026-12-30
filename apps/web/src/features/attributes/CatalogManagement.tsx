import { useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { useSettings } from '../products/ProductInfoFields.js';
import { catalogSettingsPages, type CatalogKind } from './catalog-settings-pages.js';
import { GoodsSettingsBack, SettingsSidebar } from './SettingsSidebar.js';
import { catalogNameKey, DiscardNotice, normalizeCatalogName, useDraftDismiss, useSubmitOnce, validCatalogName } from './catalog-form.js';
import './goods-settings.css';
import '../units/units.css';
import './catalog-management.css';

type Item = components['schemas']['CatalogSettingListItem'];
type Action = { type: 'create' } | { type: 'edit' | 'delete'; item: Item } | { type: 'order' };
type TreeRow = { item: Item; depth: number; path: string; hasChildren: boolean };
const norm = (value: string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();


function treeRows(items: Item[], collapsed: ReadonlySet<string> = new Set(), excluded = '') {
  const children = new Map<string, Item[]>();
  for (const item of items) {
    const key = item.parentId ?? '';
    const rows = children.get(key) ?? [];
    rows.push(item);
    children.set(key, rows);
  }
  const result: TreeRow[] = [];
  const stack = (children.get('') ?? []).map(item => ({ item, depth: 0, path: item.name })).reverse();
  while (stack.length) {
    const current = stack.pop()!;
    if (current.item.id === excluded) continue;
    const nested = children.get(current.item.id) ?? [];
    result.push({ ...current, hasChildren: nested.length > 0 });
    if (!collapsed.has(current.item.id)) {
      for (const item of [...nested].reverse()) stack.push({
        item, depth: current.depth + 1, path: current.path + ' / ' + item.name,
      });
    }
  }
  return result;
}

function OrderEditor({ items, pending, error, onSave, onDirtyChange }: {
  items: Item[]; pending: boolean; error?: string;
  onSave: (parentId: string, ids: string[]) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [parentId, setParent] = useState('');
  const [override, setOverride] = useState<Item[]>();
  const [dragging, setDragging] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const siblings = items.filter(item => (item.parentId ?? '') === parentId);
  const rows = override ?? siblings;
  const dirty = rows.some((row, index) => siblings[index]?.id !== row.id);

  function move(id: string, target: number) {
    const previous = rows.findIndex(row => row.id === id);
    if (previous === -1 || target < 0 || target >= rows.length || target === previous || pending) return;
    const updated = [...rows];
    const [item] = updated.splice(previous, 1);
    updated.splice(target, 0, item!);
    setOverride(updated);
    onDirtyChange(updated.some((row, index) => row.id !== siblings[index]?.id));
    setAnnouncement(item!.name + ' ở vị trí ' + (target + 1) + ' trên ' + rows.length + '.');
  }

  return <form onSubmit={event => { event.preventDefault(); if (dirty && !pending) onSave(parentId, rows.map(row => row.id)); }}>
    <fieldset className="form-fields dialog-form" disabled={pending}>
      <label className="field">Nhóm cha<select value={parentId} disabled={dirty} onChange={event => {
        setParent(event.target.value); setOverride(undefined); setDragging(''); setAnnouncement('');
      }}>
        <option value="">Nhóm gốc</option>
        {treeRows(items).filter(row => row.hasChildren).map(({ item, path }) =>
          <option key={item.id} value={item.id}>{path}</option>)}
      </select></label>
      <p className="dialog-description">Kéo thả hoặc dùng nút Lên/Xuống. Thao tác chỉ sắp xếp các nhóm cùng cấp.</p>
      <div className="sr-only" role="status">{announcement}</div>
      {rows.length ? <ol className="catalog-order-list" aria-label="Thứ tự nhóm hàng">
        {rows.map((row, index) => (
          <li key={row.id} draggable={!pending} data-dragging={dragging === row.id || undefined}
            onDragStart={event => { event.dataTransfer.setData('text/plain', row.id); event.dataTransfer.effectAllowed = 'move'; setDragging(row.id); }}
            onDragEnd={() => setDragging('')}
            onDragOver={event => { if (dragging) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } }}
            onDrop={event => { event.preventDefault(); move(event.dataTransfer.getData('text/plain'), index); setDragging(''); }}>
            <span>{row.name}</span>
            <div className="units-actions">
              <button type="button" className="button secondary" disabled={index === 0}
                aria-label={'Đưa ' + row.name + ' lên'} onClick={() => move(row.id, index - 1)}>Lên</button>
              <button type="button" className="button secondary" disabled={index === rows.length - 1}
                aria-label={'Đưa ' + row.name + ' xuống'} onClick={() => move(row.id, index + 1)}>Xuống</button>
            </div>
          </li>
        ))}
      </ol> : <p>Chưa có nhóm nào ở cấp này.</p>}
      {dirty && <button type="button" className="button secondary" onClick={() => {
        setOverride(undefined); setAnnouncement('Đã khôi phục thứ tự ban đầu.'); onDirtyChange(false);
      }}>Khôi phục thứ tự ban đầu</button>}
      {error && <p role="alert" className="status-error">{error}</p>}
      <div className="dialog-foot">
        <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
        <button className="button" type="submit" disabled={!dirty}>Lưu thứ tự</button>
      </div>
    </fieldset>
  </form>;
}

export function CatalogManagement({ kind }: { kind: CatalogKind }) {
  const page = catalogSettingsPages.find(option => option.kind === kind)!;
  const label = page.name.toLocaleLowerCase('vi');
  const category = kind === 'categories';
  const cache = useQueryClient();
  const dismiss = useDraftDismiss();
  const submitOnce = useSubmitOnce();
  const [orderDirty, setOrderDirty] = useState(false);
  const query = useSettings(kind);
  const items = query.data ?? [];
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParent] = useState('');
  const [notice, setNotice] = useState('');
  const createButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const current = action && 'item' in action ? action.item : undefined;
  const normalized = normalizeCatalogName(name);
  const dirty = action?.type === 'order' ? orderDirty : action?.type !== 'delete' &&
    (normalized !== normalizeCatalogName(current?.name ?? '') || (category && parentId !== (current?.parentId ?? '')));
  const duplicate = action?.type !== 'delete' && action?.type !== 'order' && validCatalogName(normalized) &&
    items.some(item => item.id !== current?.id && (!category || (item.parentId ?? '') === parentId)
      && catalogNameKey(item.name) === catalogNameKey(normalized));
  const q = norm(search);
  const visible = category
    ? treeRows(items, q ? undefined : collapsed).filter(row => !q || norm(row.path).includes(q))
    : items.filter(item => norm(item.name).includes(q)).map(item => ({ item, depth: 0, path: item.name, hasChildren: false }));
  const mutation = useMutation({
    mutationFn: async (input: { action: Action; order?: { parentId: string; ids: string[] } }) => {
      const choice = input.action;
      if (choice.type === 'order' && input.order) {
        const { error, response } = await api.PUT('/api/v1/catalog-settings/categories/order', {
          body: { parentId: input.order.parentId || null, ids: input.order.ids },
        });
        if (!response.ok) throw new Error(error?.detail ?? 'Không lưu được thứ tự nhóm hàng.');
        return;
      }
      if (choice.type === 'delete') {
        const { error, response } = await api.DELETE('/api/v1/catalog-settings/{kind}/{id}', { params: { path: { kind, id: choice.item.id } } });
        if (!response.ok) throw new Error(error?.detail ?? 'Không xóa được ' + label + '.');
        return;
      }
      const body = { name: normalized, ...(category ? { parentId: parentId || null } : {}) };
      const result = choice.type === 'create'
        ? await api.POST('/api/v1/catalog-settings/{kind}', { params: { path: { kind } }, body })
        : choice.type === 'edit' ? await api.PATCH('/api/v1/catalog-settings/{kind}/{id}', {
          params: { path: { kind, id: choice.item.id } }, body,
        }) : undefined;
      if (!result?.response.ok) throw new Error(result?.error?.detail ?? 'Không lưu được ' + label + '.');
    },
    onSuccess: async (_data, input) => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['catalog-settings', kind] }),
        cache.invalidateQueries({ queryKey: ['products'] }),
      ]);
      if (category && parentId) setCollapsed(previous => {
        const next = new Set(previous);
        next.delete(parentId);
        return next;
      });
      setNotice(input.action.type === 'order' ? 'Đã lưu thứ tự nhóm hàng.' :
        input.action.type === 'delete' ? 'Đã xóa ' + label + '.' : 'Đã lưu ' + label + '.');
      setAction(null);
    },
  });

  function open(next: Action, button: HTMLButtonElement) {
    const item = 'item' in next ? next.item : undefined;
    dismiss.reset(); setOrderDirty(false);
    opener.current = button;
    mutation.reset(); setNotice(''); setName(item?.name ?? ''); setParent(item?.parentId ?? ''); setAction(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (action && !dismiss.confirming && !mutation.isPending && (action.type === 'delete' || (validCatalogName(normalized) && !duplicate))) {
      submitOnce(() => mutation.mutateAsync({ action }));
    }
  }

  const title = action?.type === 'order' ? 'Đổi thứ tự hiển thị nhóm hàng' :
    (action?.type === 'edit' ? 'Sửa ' : action?.type === 'delete' ? 'Xóa ' : 'Tạo ') + label;
  return <div className="goods-settings-layout"><SettingsSidebar label="Thiết lập" /><article className="units-page catalog-management">
    <header className="page-heading units-heading">
      <div><GoodsSettingsBack /><h1>{page.name}</h1></div>
      <div className="units-actions">
        {category && <button className="button secondary" type="button" disabled={!items.length} aria-haspopup="dialog"
          onClick={event => open({ type: 'order' }, event.currentTarget)}>Đổi thứ tự hiển thị</button>}
        <button className="button" ref={createButton} type="button" disabled={!query.isSuccess} aria-haspopup="dialog"
          onClick={event => open({ type: 'create' }, event.currentTarget)}>Tạo {label}</button>
      </div>
    </header>
    <label className="field attribute-search">Tìm {label}
      <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
    </label>
    {notice && <p role="status">{notice}</p>}
    {query.isPending && <p role="status">Đang tải {label}…</p>}
    {query.isError && <div>
      <p role="alert" className="status-error">{query.error.message}</p>
      <button type="button" className="button secondary" onClick={() => void query.refetch()}>Thử lại</button>
    </div>}
    {query.isSuccess && visible.length === 0 && <p className="card" role="status">
      {items.length ? 'Không tìm thấy ' + label + ' phù hợp.' : 'Chưa có ' + label + '.'}
    </p>}
    {visible.length > 0 && <div className="work-inset" role="region" tabIndex={0} aria-label={'Danh mục ' + label}>
      <table className="work-table units-table">
        <thead><tr><th scope="col">Tên {label}</th><th scope="col" className="numeric">SL hàng hóa</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>{visible.map(({ item, depth, hasChildren }) => {
          const referenced = (item.skuCount ?? 0) > 0 || hasChildren;
          const isExpanded = !collapsed.has(item.id);
          return <tr key={item.id}>
            <th scope="row"><div className="catalog-entry-name" style={{ paddingInlineStart: Math.min(depth, 6) * 1.5 + 'rem' }}>
              {category && hasChildren && !q && <button type="button" className="button secondary catalog-branch-button"
                aria-label={(isExpanded ? 'Thu gọn ' : 'Mở rộng ') + item.name} aria-expanded={isExpanded}
                onClick={() => setCollapsed(previous => {
                  const next = new Set(previous);
                  if (next.has(item.id)) next.delete(item.id); else next.add(item.id);
                  return next;
                })}>{isExpanded ? '−' : '+'}</button>}
              {category && !hasChildren && !q && <span className="catalog-branch-gap" aria-hidden="true" />}
              <span>{item.name}</span>
            </div></th>
            <td className="numeric">{(item.skuCount ?? 0).toLocaleString('vi-VN')}</td>
            <td><div className="units-actions">
              <button type="button" className="button secondary" aria-haspopup="dialog" aria-label={'Sửa ' + item.name}
                onClick={event => open({ type: 'edit', item }, event.currentTarget)}>Sửa</button>
              <button type="button" className="button secondary" aria-haspopup="dialog" aria-label={'Xóa ' + item.name}
                disabled={referenced} title={referenced ? 'Đang được sử dụng hoặc còn nhóm con' : undefined}
                onClick={event => open({ type: 'delete', item }, event.currentTarget)}>Xóa</button>
            </div></td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    <Dialog.Root open={action !== null} onOpenChange={next => { if (!next && !mutation.isPending) dismiss.request(dirty, () => setAction(null)); }}>
      <Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content" onOpenAutoFocus={event => {
          if (action?.type === 'delete' && cancelButton.current) { event.preventDefault(); cancelButton.current.focus(); }
        }} onCloseAutoFocus={event => {
          event.preventDefault();
          (opener.current?.isConnected ? opener.current : createButton.current)?.focus();
        }}>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description className={action?.type === 'delete' ? 'dialog-description' : 'sr-only'}>
            {action?.type === 'delete' ? 'Xóa “' + current?.name + '” khỏi danh mục?' : 'Cập nhật danh mục ' + label + '.'}
          </Dialog.Description>
          {action?.type === 'order' ? <OrderEditor items={items} pending={mutation.isPending || dismiss.confirming} onDirtyChange={setOrderDirty}
            {...(mutation.error ? { error: mutation.error.message } : {})}
            onSave={(parent, ids) => submitOnce(() => mutation.mutateAsync({ action, order: { parentId: parent, ids } }))} />
            : <form onSubmit={submit} aria-busy={mutation.isPending}>
              <fieldset className="form-fields dialog-form" disabled={mutation.isPending || dismiss.confirming}>
                {action?.type !== 'delete' && <>
                  <label className="field">Tên {label}<input required maxLength={100} value={name} aria-invalid={duplicate || undefined}
                    onChange={event => { setName(event.target.value); mutation.reset(); }} /></label>
                  {category && <label className="field">Nhóm cha<select value={parentId}
                    onChange={event => { setParent(event.target.value); mutation.reset(); }}>
                    <option value="">Nhóm gốc</option>
                    {treeRows(items, undefined, current?.id).map(({ item, path }) =>
                      <option key={item.id} value={item.id}>{path}</option>)}
                  </select></label>}
                </>}
                {duplicate && <p className="status-error" role="alert">Tên đã tồn tại</p>}
                {mutation.error && <p className="status-error" role="alert">{mutation.error.message}</p>}
                <div className="dialog-foot">
                  <Dialog.Close asChild><button ref={cancelButton} type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
                  <button className={'button' + (action?.type === 'delete' ? ' danger' : '')} type="submit" disabled={action?.type !== 'delete' && (!validCatalogName(normalized) || duplicate)}>
                    {action?.type === 'delete' ? 'Xóa ' + label : 'Lưu'}</button>
                </div>
              </fieldset>
            </form>}
          {dismiss.confirming && <DiscardNotice onKeep={dismiss.keep} onDiscard={() => { dismiss.reset(); setAction(null); }} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </article></div>;
}
