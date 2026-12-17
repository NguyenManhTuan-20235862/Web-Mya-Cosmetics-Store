import { useRef, useState } from 'react';
import type { CatalogSelection, FilterOption } from './product-catalog.js';
import './catalog-filters.css';

const labels = {
  categoryId: 'Nhóm hàng', attributeValue: 'Thuộc tính', supplierId: 'Nhà cung cấp',
  brandId: 'Thương hiệu', locationId: 'Vị trí',
};
export const catalogFilterKeys = Object.keys(labels) as FilterOption['key'][];

type Props = {
  canSeeSuppliers: boolean;
  options: FilterOption[];
  selection: CatalogSelection;
  onApply: (key: FilterOption['key'], ids: string[]) => void;
};

export function CatalogFilters({ options, selection, onApply, canSeeSuppliers }: Props) {
  return catalogFilterKeys.map(key => {
    if (key === 'supplierId' && !canSeeSuppliers) return null;
    const choices = options.filter(o => o.key === key);
    const selected = selection[key] ?? [];
    return <FilterGroup key={key} label={labels[key]} choices={choices}
      selected={selected} onApply={ids => onApply(key, ids)} />;
  });
}

function orderTree(choices: FilterOption[]) {
  const children = new Map<string, FilterOption[]>();
  for (const option of choices) {
    const parent = option.parentId ?? '';
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent)!.push(option);
  }
  const rows: { option: FilterOption; depth: number }[] = [];
  function visit(parent: string, depth: number) {
    for (const option of children.get(parent) ?? []) {
      rows.push({ option, depth });
      visit(option.id, depth + 1);
    }
  }
  visit('', 0);
  return rows;
}

function FilterGroup({ label, choices, selected, onApply }: {
  label: string; choices: FilterOption[]; selected: string[]; onApply: (ids: string[]) => void;
}) {
  const section = useRef<HTMLDetailsElement>(null);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState(selected);
  const text = (o: FilterOption) => o.attributeName ? o.attributeName + ' · ' + o.name : o.name;
  const rows = orderTree(choices);
  const matches = rows.filter(({ option }) => text(option).toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
  const chosen = new Set(draft);
  const inherited = new Set<string>();
  for (const { option } of rows) {
    if (option.parentId && (chosen.has(option.parentId) || inherited.has(option.parentId))) inherited.add(option.id);
  }
  const all = matches.length > 0 && matches.every(({ option }) => chosen.has(option.id) || inherited.has(option.id));
  function toggle(ids: string[], checked: boolean) {
    const next = new Set(draft);
    for (const id of ids) {
      if (checked) next.add(id);
      else next.delete(id);
    }
    // A selected parent already covers its descendants in the API.
    const covered = new Set<string>();
    for (const { option } of rows) {
      if (option.parentId && (next.has(option.parentId) || covered.has(option.parentId))) {
        covered.add(option.id);
        next.delete(option.id);
      }
    }
    setDraft([...next]);
  }
  return <details className="catalog-filter" ref={section} onToggle={event => {
    if (event.currentTarget.open) { setQuery(''); setDraft(selected); }
  }}>
    <summary>{label}{selected.length > 0 && ' (' + selected.length + ')'}</summary>
    <input type="search" aria-label={'Tìm ' + label} placeholder="Tìm kiếm" value={query} onChange={e => setQuery(e.target.value)} />
    <label><input type="checkbox" checked={all} disabled={!matches.some(({ option }) => !inherited.has(option.id))}
      onChange={e => toggle(matches.map(({ option }) => option.id), e.target.checked)} />Chọn tất cả</label>
    <div className="catalog-choices" role="group" aria-label={label}>
      {!matches.length && <span>Không có lựa chọn phù hợp.</span>}
      {matches.map(({ option, depth }) => <label key={option.id} style={{ paddingInlineStart: Math.min(depth, 5) * 12 }}>
        <input type="checkbox" disabled={inherited.has(option.id)} checked={chosen.has(option.id) || inherited.has(option.id)}
          onChange={e => toggle([option.id], e.target.checked)} />
        {text(option)}{option.count !== undefined && ' (' + option.count + ')'}
      </label>)}
    </div>
    {draft.length > 100 && <p role="alert">Chọn tối đa 100 mục trong một bộ lọc.</p>}
    <div className="catalog-actions">
      <button type="button" className="button secondary" onClick={() => setDraft([])}>Bỏ chọn</button>
      <button type="button" className="button primary" disabled={draft.length > 100} onClick={() => {
        if (section.current) {
          section.current.open = false;
          section.current.querySelector('summary')?.focus();
        }
        onApply(draft);
      }}>Áp dụng</button>
    </div>
  </details>;
}
