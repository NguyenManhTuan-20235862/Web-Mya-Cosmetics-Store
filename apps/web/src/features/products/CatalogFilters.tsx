import { useId, useState, type ReactNode } from 'react';
import { FilterPopover } from '../../app/FilterPopover.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { matchesReportOption } from '../../shared/report-option-search.js';
import type { CatalogSelection, FilterOption } from './product-catalog.js';
import './catalog-filters.css';

const labels = {
  categoryId: 'Nhóm hàng', attributeValue: 'Thuộc tính', supplierId: 'Nhà cung cấp',
  brandId: 'Thương hiệu', locationId: 'Vị trí',
};
export const catalogFilterKeys = Object.keys(labels) as FilterOption['key'][];

type Props = {
  keys: readonly FilterOption['key'][];
  /** Lối tắt cạnh tên nhóm lọc, như Tạo mới nhóm hàng. */
  action?: ReactNode;
  options: FilterOption[];
  selection: CatalogSelection;
  onApply: (key: FilterOption['key'], ids: string[]) => void;
};

export function CatalogFilters({ keys, options, selection, onApply, action }: Props) {
  return keys.map(key => {
    const choices = options.filter(o => o.key === key);
    const selected = selection[key] ?? [];
    return key === 'attributeValue'
      ? choices.length > 0 && <AttributeFilters key={key} choices={choices} selected={selected} onApply={ids => onApply(key, ids)} />
      : <FilterGroup key={key} label={labels[key]} choices={choices} selected={selected} action={action} onApply={ids => onApply(key, ids)} />;
  });
}

/** Mỗi thuộc tính một ô; ba ô đầu luôn hiện, các ô còn lại mở bằng Mở rộng. */
function AttributeFilters({ choices, selected, onApply }: { choices: FilterOption[]; selected: string[]; onApply: (ids: string[]) => void }) {
  const [expanded, setExpanded] = useState(false);
  const names = [...new Set(choices.map(option => option.attributeName ?? labels.attributeValue))];
  const groups = names.map(name => {
    const values = choices.filter(option => (option.attributeName ?? labels.attributeValue) === name);
    const ids = new Set(values.map(option => option.id));
    return { name, values, mine: selected.filter(id => ids.has(id)), others: selected.filter(id => !ids.has(id)) };
  });
  return <fieldset className="catalog-attributes"><legend>{labels.attributeValue}</legend>
    {groups.filter((group, index) => expanded || index < 3 || group.mine.length > 0).map(({ name, values, mine, others }) =>
      <FilterGroup key={name} label={name} placeholder={name} hideLabel choices={values} selected={mine} limit={100 - others.length}
        onApply={ids => onApply([...others, ...ids])} />)}
    {groups.length > 3 && <button type="button" className="catalog-more" aria-expanded={expanded} onClick={() => setExpanded(open => !open)}>
      {expanded ? 'Thu gọn' : 'Mở rộng'} <ListToolbarIcon name={expanded ? 'chevronUp' : 'chevron'} /></button>}
  </fieldset>;
}

type Choice = Pick<FilterOption, 'id' | 'name'> & Partial<Pick<FilterOption, 'parentId' | 'count'>> & {
  /** Có trường này thì tìm cả mã, số điện thoại và không phân biệt dấu. */
  searchText?: string | null | undefined;
};

function orderTree(choices: Choice[]) {
  const children = new Map<string, Choice[]>();
  for (const option of choices) {
    const parent = option.parentId ?? '';
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent)!.push(option);
  }
  const rows: { option: Choice; depth: number }[] = [];
  function visit(parent: string, depth: number) {
    for (const option of children.get(parent) ?? []) {
      rows.push({ option, depth });
      visit(option.id, depth + 1);
    }
  }
  visit('', 0);
  return rows;
}

export function FilterGroup({ label, choices, selected, onApply, action, hideLabel = false, placeholder = 'Chọn ' + label.toLocaleLowerCase('vi'), limit = 100 }: {
  label: string; action?: ReactNode; hideLabel?: boolean; placeholder?: string; limit?: number; choices: Choice[]; selected: string[]; onApply: (ids: string[]) => void;
}) {
  const labelId = useId();
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState(selected);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const text = (o: Choice) => o.name;
  const rows = orderTree(choices);
  const matches = rows.filter(({ option }) => option.searchText != null ? matchesReportOption({ id: option.id, label: option.name, searchText: option.searchText }, query) : text(option).toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
  const chosen = new Set(draft);
  // Thu một nhóm là giấu mọi nhóm con. Khi đang tìm thì hiện hết kết quả.
  const parents = new Set(choices.flatMap(option => option.parentId ?? []));
  const hidden = new Map<string, string>();
  for (const { option } of rows) {
    const root = option.parentId && (hidden.get(option.parentId) ?? (closed.has(option.parentId) ? option.parentId : undefined));
    if (root) hidden.set(option.id, root);
  }
  const visible = query.trim() ? matches : matches.filter(({ option }) => !hidden.has(option.id));
  const tucked = (id: string) => rows.filter(({ option }) => hidden.get(option.id) === id && chosen.has(option.id)).length;
  const fold = (id: string) => setClosed(current => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });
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
  const names = selected.map(id => choices.find(option => option.id === id)?.name).filter(Boolean).join(', ');
  return <div className="catalog-filter">
    {!hideLabel && <div className="catalog-heading"><span id={labelId}>{label}</span>{action}</div>}
    <FilterPopover label={label} labelledBy={hideLabel ? undefined : labelId} placeholder={placeholder}
      value={selected.length ? (hideLabel ? label + ': ' : '') + (names || 'Đã chọn ' + selected.length) : undefined}
      icon={selected.length > 1 && <span className="work-count">{selected.length}</span>}
      onOpen={() => { setQuery(''); setDraft(selected); setClosed(new Set()); }}>{close => <div className="catalog-panel">
    <input type="search" data-autofocus aria-label={'Tìm ' + label} placeholder="Tìm kiếm" value={query} onChange={e => setQuery(e.target.value)} />
    <label><input type="checkbox" checked={all} disabled={!matches.some(({ option }) => !inherited.has(option.id))}
      onChange={e => toggle(matches.map(({ option }) => option.id), e.target.checked)} />Chọn tất cả</label>
    <div className="catalog-choices" role="group" aria-label={label}>
      {!matches.length && <span>Không có lựa chọn phù hợp.</span>}
      {visible.map(({ option, depth }) => {
        const open = !closed.has(option.id), kept = open || query.trim() ? 0 : tucked(option.id);
        return <div key={option.id} className="catalog-choice" style={{ paddingInlineStart: Math.min(depth, 5) * 12 }}>
          {parents.size > 0 && !query.trim() && (parents.has(option.id)
            ? <button type="button" className="catalog-fold" aria-expanded={open} aria-label={(open ? 'Thu gọn ' : 'Mở rộng ') + option.name}
              onClick={() => fold(option.id)}><ListToolbarIcon name="chevron" /></button>
            : <span className="catalog-fold" />)}
          <label><input type="checkbox" disabled={inherited.has(option.id)} checked={chosen.has(option.id) || inherited.has(option.id)}
            onChange={e => toggle([option.id], e.target.checked)} />
            {text(option)}{option.count !== undefined && ' (' + option.count + ')'}</label>
          {kept > 0 && <small>Đã chọn {kept} nhóm con</small>}
        </div>;
      })}
    </div>
    {draft.length > limit && <p role="alert">Chọn tối đa {limit} mục trong bộ lọc này.</p>}
    <div className="catalog-actions">
      <button type="button" className="button secondary" onClick={() => setDraft([])}>Bỏ chọn</button>
      <button type="button" className="button primary" disabled={draft.length > limit} onClick={() => {
        close();
        onApply(draft);
      }}>Áp dụng</button>
    </div>
    </div>}</FilterPopover>
  </div>;
}
