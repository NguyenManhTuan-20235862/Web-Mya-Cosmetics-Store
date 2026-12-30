import { useId, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import '../products/catalog-filters.css';

type Category = { id: string; name: string; parentId?: string | null };

function tree(rows: Category[]) {
  const ids = new Set(rows.map(row => row.id));
  const children = new Map<string, Category[]>();
  for (const row of rows) {
    const parent = row.parentId && ids.has(row.parentId) ? row.parentId : '';
    children.set(parent, [...(children.get(parent) ?? []), row]);
  }
  const result: { row: Category; parents: string[] }[] = [];
  const walk = (parent: string, parents: string[]) => {
    for (const row of children.get(parent) ?? []) {
      result.push({ row, parents });
      walk(row.id, [...parents, row.id]);
    }
  };
  walk('', []);
  return { rows: result, hasChildren: (id: string) => children.has(id) };
}

/** Chọn một nhóm để lọc kết quả tìm hàng; nhóm cha gồm cả các nhóm con. */
export function StocktakeCategoryPicker({ categories, value, disabled, failed, onRetry, onApply }: {
  categories: Category[]; value: string; disabled: boolean; failed: boolean; onRetry: () => void; onApply: (id: string) => void;
}) {
  const name = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [query, setQuery] = useState('');
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const { rows, hasChildren } = tree(categories);
  const term = query.trim().toLocaleLowerCase('vi');
  const visible = rows.filter(({ row, parents }) => term ? row.name.toLocaleLowerCase('vi').includes(term) : parents.every(id => opened.has(id)));
  const fold = (id: string) => setOpened(current => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  return <Dialog.Root open={open} onOpenChange={next => {
    if (next) {
      setDraft(value);
      setQuery('');
      setOpened(new Set(rows.find(({ row }) => row.id === value)?.parents));
    }
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button type="button" className="stocktake-search-tool" disabled={disabled} data-active={!!value || undefined}
      aria-label="Chọn nhóm hàng" title="Chọn nhóm hàng"><ListToolbarIcon name="grid" /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content stocktake-category-dialog">
      <Dialog.Title>Chọn nhóm hàng</Dialog.Title>
      <Dialog.Close asChild><button type="button" className="stocktake-dialog-close" aria-label="Đóng"><ListToolbarIcon name="close" /></button></Dialog.Close>
      <Dialog.Description className="sr-only">Kết quả tìm hàng chỉ gồm hàng thuộc nhóm đã chọn và các nhóm con.</Dialog.Description>
      <form onSubmit={event => { event.preventDefault(); setOpen(false); onApply(draft); }}>
        <label className="stocktake-category-search"><span className="sr-only">Tìm nhóm hàng</span><ListToolbarIcon name="search" />
          <input type="search" placeholder="Tìm kiếm" maxLength={100} value={query} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} /></label>
        {failed ? <div className="work-state"><p role="alert">Không tải được nhóm hàng.</p>
          <button type="button" className="button secondary" onClick={onRetry}>Thử lại</button></div>
          : <div className="stocktake-category-list" role="radiogroup" aria-label="Nhóm hàng">
            {!term && <div className="catalog-choice"><span className="catalog-fold" />
              <label><input type="radio" name={name} checked={!draft} onChange={() => setDraft('')} /> Tất cả nhóm hàng</label></div>}
            {visible.map(({ row, parents }) => <div key={row.id} className="catalog-choice" style={{ paddingInlineStart: term ? 0 : (Math.min(parents.length, 5) + 1) * 20 }}>
              {!term && hasChildren(row.id)
                ? <button type="button" className="catalog-fold" aria-expanded={opened.has(row.id)} aria-label={(opened.has(row.id) ? 'Thu gọn ' : 'Mở rộng ') + row.name}
                  onClick={() => fold(row.id)}><ListToolbarIcon name="chevron" /></button>
                : <span className="catalog-fold" />}
              <label><input type="radio" name={name} checked={draft === row.id} onChange={() => setDraft(row.id)} /> {row.name}</label>
            </div>)}
            {!visible.length && <p className="work-state">Không có nhóm hàng phù hợp.</p>}
          </div>}
        <div className="dialog-foot">
          <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
          <button type="submit" className="button" disabled={failed}>Xong</button>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
