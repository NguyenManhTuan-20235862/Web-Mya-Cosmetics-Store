import { useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components, type paths } from '@mya/api-client';
import { FilterPopover } from '../../app/FilterPopover.js';
import { ListPagination, ListStepper } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkColumns } from '../../app/WorkColumns.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { formatVnd } from '../../shared/vnd-format.js';
import { GoodsSettingsLink } from '../attributes/GoodsSettingsNav.js';
import { FilterGroup } from './CatalogFilters.js';
import { CreatePriceListDialog } from './CreatePriceListDialog.js';
import { PriceCell } from './PriceCell.js';
import { listPriceLists, priceListKey } from './PriceListPicker.js';
import { PriceOperationDialog, type PriceAction, type PriceOperationTarget } from './PriceOperationDialog.js';
import { ProductPriceDialog } from './ProductPriceDialog.js';

import '../receiving/receipt-workspace.css';
import './price-lists.css';
import { dateVn } from '../../shared/date-time.js';

export const priceSettingsPath = '/settings/goods/price-lists';
type List = components['schemas']['SalePriceList'];
type Item = components['schemas']['SalePriceListItem'];
type MatrixQuery = NonNullable<paths['/api/v1/price-list-matrix']['get']['parameters']['query']>;
type Membership = 'all' | 'member' | 'candidate';
type Row = Omit<Item, 'specialPriceVnd'> & { stock: number | null; prices: { listId: string; priceVnd: number | null }[] };
type Page = { rows: Row[]; total: number | null; hasNext: boolean };
type Column = 'sku' | 'name' | 'unit' | 'stock';
const columnNames: Record<Column, string> = { sku: 'Mã hàng', name: 'Tên hàng', unit: 'Đơn vị', stock: 'Tồn kho' };
const columns: readonly Column[] = ['sku', 'name', 'unit', 'stock'];
const defaults: Column[] = ['sku', 'name', 'unit'];
const pageSizes = [10, 20, 50, 100] as const;
const matrixKey = ['price-matrix'];
const itemsKey = ['price-list-items'];
const preferences = ['price-matrix-columns'];
const time = dateVn;
const rowKey = (row: Pick<Item, 'productId' | 'unitId'>) => row.productId + ':' + row.unitId;
const priceIn = (row: Row, id: string) => row.prices.find(price => price.listId === id)?.priceVnd ?? null;
/** Dòng phải luôn nhận ra được là hàng nào: giữ ít nhất Mã hàng hoặc Tên hàng. */
const identifies = (cols: Column[]) => cols.includes('sku') || cols.includes('name');
/** Rỗng khi bảng đang áp dụng. */
const inactiveReason = (list: List) => !list.active ? 'Chưa áp dụng' : Date.now() >= Date.parse(list.endsAt) ? 'Hết hiệu lực'
  : Date.now() < Date.parse(list.startsAt) ? 'Chưa đến hiệu lực' : '';

async function readItems(id: string, query: { q: string; membership: Membership; page: number }, signal: AbortSignal) {
  const { data, error } = await api.GET('/api/v1/price-lists/{id}/items', { params: { path: { id }, query }, signal });
  if (!data) throw Error(error?.detail ?? 'Không tải được danh sách giá.');
  return data;
}

function PriceBookFilter({ lists, selected, onApply, onCreate }: { lists: List[]; selected: List[]; onApply: (ids: string[]) => void; onCreate: () => void }) {
  const label = useId();
  const [draft, setDraft] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const matches = lists.filter(list => list.name.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
  const all = lists.length > 0 && lists.every(list => draft.includes(list.id));
  return <div className="catalog-filter">
    <div className="catalog-heading"><span id={label}>Bảng giá</span><button type="button" onClick={onCreate}>Tạo mới</button></div>
    <FilterPopover label="Bảng giá" labelledBy={label} placement="beside" placeholder="Chọn bảng giá"
      value={selected.length ? 'Đã chọn ' + selected.length + ' bảng giá' : 'Bảng giá chung'}
      onOpen={() => { setDraft(selected.map(list => list.id)); setQuery(''); }}>{close => <div className="catalog-panel price-book-panel">
        <input type="search" data-autofocus aria-label="Tìm bảng giá" placeholder="Tìm kiếm" value={query} onChange={event => setQuery(event.target.value)} />
        <div className="catalog-choices" role="group" aria-label="Bảng giá">
          {!query.trim() && <label><input type="checkbox" checked disabled /> <span>Bảng giá chung<small>Luôn hiển thị</small></span></label>}
          {matches.map(list => {
            const off = inactiveReason(list);
            return <label key={list.id} data-off={off || undefined}><input type="checkbox" checked={draft.includes(list.id)}
              onChange={event => setDraft(old => event.target.checked ? [...old, list.id] : old.filter(id => id !== list.id))} />
              <span>{list.name}<small>{off && off + ', '}{time.format(new Date(list.startsAt))} – {time.format(new Date(list.endsAt))}</small></span></label>;
          })}
          {!matches.length && (query.trim() || !lists.length) && <span className="work-hint">{lists.length ? 'Không có bảng giá phù hợp.' : 'Chưa có bảng giá nào khác.'}</span>}
        </div>
        <div className="catalog-actions">
          <button type="button" className="button secondary" disabled={!lists.length} onClick={() => setDraft(all ? [] : lists.map(list => list.id))}>{all ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}</button>
          <button type="button" className="button" onClick={() => { close(); onApply(draft); }}>Áp dụng</button>
        </div>
      </div>}</FilterPopover>
    {selected.length > 0 && <ul className="price-book-chips" aria-label="Bảng giá đang xem">{selected.map(list => <li key={list.id} data-off={inactiveReason(list) || undefined}>
      <span>{list.name}</span><button type="button" aria-label={'Bỏ xem ' + list.name} title={'Bỏ xem ' + list.name}
        onClick={() => onApply(selected.filter(row => row.id !== list.id).map(row => row.id))}><ListToolbarIcon name="close" /></button></li>)}</ul>}
  </div>;
}

export function PriceListSettings() {
  const cache = useQueryClient();
  const uid = useId();
  const [listIds, setListIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [categoryId, setCategories] = useState<string[]>([]);
  const [stock, setStock] = useState<MatrixQuery['stock']>();
  const [comparison, setComparison] = useState<MatrixQuery['comparison']>();
  const [source, setSource] = useState<MatrixQuery['source']>();
  const [membership, setMembership] = useState<Membership>('all');
  const [browsing, setBrowsing] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<typeof pageSizes[number]>(20);
  const [notice, setNotice] = useState<{ text: string; failed?: boolean } | null>(null);
  const [operation, setOperation] = useState<{ list: List; action: PriceAction; target: PriceOperationTarget; launcher: HTMLElement | null } | null>(null);
  const [pricing, setPricing] = useState<Row | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);

  const lists = useQuery({ queryKey: [...priceListKey, 'all'], queryFn: ({ signal }) => listPriceLists(false, signal) });
  const all = lists.data ?? [];
  const selected = all.filter(list => listIds.includes(list.id));
  const only = selected.length === 1 ? selected[0] : undefined;
  // API lọc theo bảng không nhận nhóm hàng, tồn kho và giá bán, nên hai kiểu lọc này không dùng cùng lúc.
  const within = only ? membership : 'all';
  const query: MatrixQuery = { q, page, pageSize, ...(selected.length ? { listId: selected.map(list => list.id) } : {}),
    ...(categoryId.length ? { categoryId } : {}), ...(stock ? { stock } : {}), ...(source && comparison ? { source, comparison } : {}) };
  const queryKey = only && within !== 'all' ? [...itemsKey, only.id, q, within, page] : [...matrixKey, query];
  const result = useQuery({ queryKey, refetchOnWindowFocus: false, retry: false, queryFn: async ({ signal }): Promise<Page> => {
    if (only && within !== 'all') {
      const data = await readItems(only.id, { q, membership: within, page }, signal);
      return { total: null, hasNext: data.hasNext, rows: data.items.map(({ specialPriceVnd, ...item }) =>
        ({ ...item, stock: null, prices: [{ listId: only.id, priceVnd: specialPriceVnd }] })) };
    }
    const { data, error } = await api.GET('/api/v1/price-list-matrix', { params: { query }, signal });
    if (!data) throw Error(error?.detail ?? 'Không tải được danh sách giá.');
    return { rows: data.items, total: data.total, hasNext: page * pageSize < data.total };
  } });
  const members = useQuery({ queryKey: [...itemsKey, only?.id, 'any'], enabled: !!only, refetchOnWindowFocus: false, retry: false,
    queryFn: ({ signal }) => readItems(only!.id, { q: '', membership: 'member', page: 1 }, signal) });
  const empty = !!only && browsing !== only.id && within === 'all' && members.data?.items.length === 0;
  const prefs = useQuery({ queryKey: preferences, retry: false, queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/price-list-matrix/columns', { signal });
    if (!data) throw Error(error?.detail ?? 'Không tải được cột giá.');
    return data.columns;
  } });
  const categories = useQuery({ queryKey: ['price-matrix-categories'], retry: false, queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/catalog-settings/{kind}', { params: { path: { kind: 'categories' } }, signal });
    if (!data) throw Error(error?.detail ?? 'Không tải được nhóm hàng.');
    return data;
  } });
  const chosen = prefs.data ?? defaults;
  const visible = within === 'all' ? chosen : chosen.filter(column => column !== 'stock');
  // Cột nhận diện đứng yên khi kéo ngang, để không nhập giá nhầm dòng.
  const pinned: Column = visible.includes('sku') ? 'sku' : 'name';

  async function saveColumns(next: Column[] | null) {
    const cols = next ?? defaults;
    if (!identifies(cols)) throw Error('Giữ lại Mã hàng hoặc Tên hàng.');
    const { data, error } = await api.PUT('/api/v1/price-list-matrix/columns', { body: { columns: cols } });
    if (!data) throw Error(error?.detail ?? 'Không lưu được cột.');
    cache.setQueryData(preferences, data.columns);
  }
  const refresh = () => Promise.all([matrixKey, itemsKey].map(key => cache.invalidateQueries({ queryKey: key }, { throwOnError: true })));
  function launch(list: List, action: PriceAction, target: PriceOperationTarget, launcher: HTMLElement | null) { setNotice(null); setOperation({ list, action, target, launcher }); }
  function closeOperation() { const launcher = operation?.launcher; setOperation(null); requestAnimationFrame(() => launcher?.focus()); }
  function choose(ids: string[]) { setListIds(ids); setPage(1); setMembership('all'); setBrowsing(''); setNotice(null); }
  function clearFilters() { setPage(1); setCategories([]); setStock(undefined); setSource(undefined); setComparison(undefined); setMembership('all'); }
  const priceFilter = source && comparison;
  const filterCount = within === 'all' ? [categoryId.length, stock, priceFilter].filter(Boolean).length : 1;
  const addAll = (list: List, launcher: HTMLElement, text: string) => launch(list, 'add', { kind: 'all', q: text, membership: 'candidate' }, launcher);

  return <div className="work-page filter-page price-page">
    <header className="work-bar">
      <h1 title={only?.name}>{only ? only.name : selected.length ? selected.length + ' bảng giá' : 'Bảng giá chung'}</h1>
      <WorkFilterButton open={filtersOpen} count={filterCount + Number(selected.length > 0)} controls={uid} onToggle={() => setFiltersOpen(open => !open)} />
      <WorkSearch label="Tìm mã hoặc tên hàng" placeholder="Theo mã, tên hàng" value={search} onChange={setSearch}
        onSearch={() => { setPage(1); setQ(search.trim()); }} />
      <div className="work-bar-actions">
        <button type="button" className="button secondary work-create" onClick={() => setCreating(true)}><ListToolbarIcon name="plus" /> Bảng giá</button>
        {only && !inactiveReason(only) && !empty && <button type="button" className="button secondary" onClick={event => addAll(only, event.currentTarget, q)}>Thêm tất cả hàng</button>}
        {prefs.error ? <button type="button" className="button secondary" onClick={() => void prefs.refetch()}>Tải lại cấu hình cột</button>
          : prefs.data && <WorkColumns title="Cấu hình cột danh sách giá" labels={columnNames} available={columns} columns={chosen} onSave={saveColumns} />}
        <GoodsSettingsLink />
      </div>
    </header>
    <div className="work-body">
      <aside className="work-filter" id={uid} hidden={!filtersOpen} aria-label="Bộ lọc danh sách giá">
        <PriceBookFilter lists={all} selected={selected} onApply={choose} onCreate={() => setCreating(true)} />
        {lists.error && <button type="button" className="button secondary" onClick={() => void lists.refetch()}>Tải lại bảng giá</button>}
        {only && <label className="field">Hàng trong bảng<select value={membership} onChange={event => { setMembership(event.target.value as Membership); setPage(1); setBrowsing(only.id); }}>
          <option value="all">Tất cả hàng</option><option value="member">Đã thuộc bảng</option><option value="candidate">Chưa thuộc bảng</option></select></label>}
        {within === 'all' ? <>
          <FilterGroup label="Nhóm hàng" selected={categoryId} onApply={ids => { setPage(1); setCategories(ids); }}
            choices={(categories.data ?? []).map(row => ({ id: row.id, name: row.name, ...(row.parentId ? { parentId: row.parentId } : {}) }))} />
          {categories.error && <button type="button" className="button secondary" onClick={() => void categories.refetch()}>Tải lại nhóm hàng</button>}
          <label className="field">Tồn kho<select value={stock ?? ''} onChange={event => { setPage(1); setStock(event.target.value as MatrixQuery['stock'] || undefined); }}>
            <option value="">Tất cả</option><option value="below-min">Dưới định mức</option><option value="above-max">Vượt định mức</option>
            <option value="in">Còn hàng</option><option value="out">Hết hàng</option></select></label>
          <fieldset><legend>Giá bán</legend>
            <div className="field"><select aria-label="Điều kiện giá chung" value={comparison ?? ''} onChange={event => { setPage(1); setComparison(event.target.value as MatrixQuery['comparison'] || undefined); }}>
              <option value="">Chọn điều kiện</option><option value="LT">Nhỏ hơn</option><option value="LTE">Nhỏ hơn hoặc bằng</option><option value="EQ">Bằng</option>
              <option value="GT">Lớn hơn</option><option value="GTE">Lớn hơn hoặc bằng</option></select></div>
            <div className="field"><select aria-label="Giá so sánh" value={source ?? ''} onChange={event => { setPage(1); setSource(event.target.value as MatrixQuery['source'] || undefined); }}>
              <option value="">Chọn giá so sánh</option><option value="COST">Giá vốn</option><option value="LAST_RECEIPT">Giá nhập cuối</option></select></div>
            {priceFilter ? <p className="work-hint">So theo Bảng giá chung, bỏ hàng thiếu giá nguồn.</p>
              : (source || comparison) && <p className="work-hint">Chọn đủ điều kiện và giá so sánh để lọc.</p>}
          </fieldset></>
          : <p className="work-hint">Chọn Tất cả hàng để lọc theo nhóm, tồn kho và giá bán.</p>}
        {(filterCount > 0 || source || comparison) && <button type="button" className="button secondary" onClick={clearFilters}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} title={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
        aria-expanded={filtersOpen} aria-controls={uid} data-active={!filtersOpen && filterCount > 0 || undefined}
        onClick={() => setFiltersOpen(open => !open)}><ListToolbarIcon name={filtersOpen ? 'chevronLeft' : 'chevronRight'} /></button>
      <section className="work-frame" aria-label="Danh sách giá">
        {notice && <p className="work-notice" role={notice.failed ? 'alert' : 'status'} data-tone={notice.failed ? 'error' : 'success'}>{notice.text}</p>}
        {only && inactiveReason(only) && <p className="work-notice" role="status">{inactiveReason(only)}. Chỉ xem được giá trong bảng này.</p>}
        {empty && only ? <div className="work-state price-empty"><p><strong>Chưa có hàng hóa trong bảng giá</strong></p>
          {inactiveReason(only) ? <><p>Bảng giá phải đang áp dụng mới thêm được hàng.</p>
            <button type="button" className="button secondary" onClick={() => setBrowsing(only.id)}>Xem danh sách hàng</button></>
            : <><p>Thêm mọi hàng đang bán, hoặc chọn từng mặt hàng.</p><div>
              <button type="button" className="button secondary" onClick={() => setBrowsing(only.id)}>Chọn từng mặt hàng</button>
              <button type="button" className="button" onClick={event => addAll(only, event.currentTarget, '')}>Thêm tất cả hàng hóa</button></div></>}
        </div> : result.isPending || lists.isPending || only && members.isPending ? <p role="status" className="work-state">Đang tải danh sách giá…</p>
          : !result.data ? <WorkRetry onRetry={() => void result.refetch()}>{result.error.message}</WorkRetry> : <>
            {/* Tải lại lỗi thì vẫn giữ bảng, để không mất giá đang gõ dở ở các dòng. */}
            {result.error && <div className="work-notice" data-tone="error"><p role="alert">{result.error.message}</p>
              <button type="button" className="button secondary" disabled={result.isFetching} onClick={() => void result.refetch()}>Tải lại danh sách giá</button></div>}
            <div className="work-scroll price-scroll" role="region" aria-label="Bảng danh sách giá" tabIndex={0}>
              {!result.data.rows.length ? <div className="work-state"><p>Không tìm thấy hàng phù hợp.</p>
                {(q || filterCount > 0) && <button type="button" className="button secondary" onClick={() => { setSearch(''); setQ(''); clearFilters(); }}>Xem tất cả hàng</button>}</div>
                : <table className="work-table price-table" data-cards="">
                  <thead><tr>{visible.map(column => <th key={column} scope="col" className={column === pinned ? 'price-pinned' : column === 'stock' ? 'numeric' : undefined}>{columnNames[column]}</th>)}
                    <th scope="col" className="numeric">Bảng giá chung</th>
                    {selected.map(list => <th key={list.id} scope="col" className="numeric price-list-head" data-off={inactiveReason(list) || undefined}>{list.name}
                      {inactiveReason(list) && <small>{inactiveReason(list)}</small>}</th>)}</tr></thead>
                  <tbody>{result.data.rows.map(row => <tr key={rowKey(row)}>
                    {visible.map(column => {
                      const value = column === 'sku' ? row.sku : column === 'unit' ? row.unitName : column === 'stock' ? row.stock?.toLocaleString('vi-VN') ?? '—'
                        : <>{row.name}{!row.active && <small> · Ngừng bán</small>}</>;
                      return column === pinned ? <th key={column} scope="row" className="price-pinned">{value}</th>
                        : column === 'name' ? <td key={column} className="work-text work-wide work-line-name">{value}</td>
                          : <td key={column} className={column === 'stock' ? 'numeric' : undefined} data-label={columnNames[column]}>{value}</td>;
                    })}
                    <td className="numeric" data-label="Bảng giá chung">{row.active ? <button type="button" className="price-common" title="Sửa giá"
                      aria-label={'Sửa giá ' + row.sku + ' · ' + row.unitName + ', giá chung ' + (row.commonPriceVnd === null ? 'chưa có' : formatVnd(row.commonPriceVnd))}
                      onClick={() => setPricing(row)}>{row.commonPriceVnd === null ? 'Chưa có giá' : formatVnd(row.commonPriceVnd, '')}</button>
                      : row.commonPriceVnd === null ? 'Chưa có giá' : formatVnd(row.commonPriceVnd, '')}</td>
                    {selected.map(list => <PriceCell key={list.id} item={{ ...row, specialPriceVnd: priceIn(row, list.id) }} listId={list.id} label={list.name}
                      editable={row.active && !inactiveReason(list)} hasFormula={!!list.formula}
                      onOperation={(action, launcher) => launch(list, action, { kind: 'one', productId: row.productId, unitId: row.unitId }, launcher)}
                      onSaved={message => setNotice({ text: message + ' Bảng ' + list.name + '.' })}
                      onFailed={message => setNotice(message ? { text: message, failed: true } : null)}
                      reload={async () => {
                        await refresh();
                        const found = cache.getQueryData<Page>(queryKey)?.rows.find(candidate => rowKey(candidate) === rowKey(row));
                        return found ? { ...found, specialPriceVnd: priceIn(found, list.id) } : undefined;
                      }} />)}
                  </tr>)}</tbody>
                </table>}
            </div>
            {result.data.total === null ? <ListStepper label="Phân trang danh sách giá" page={page} hasNext={result.data.hasNext} onPage={setPage} />
              : <ListPagination label="Phân trang danh sách giá" itemLabel="dòng" page={page} pageCount={Math.max(1, Math.ceil(result.data.total / pageSize))}
                pageSize={pageSize} pageSizes={pageSizes} total={result.data.total} onPage={setPage}
                onPageSize={size => { setPageSize(size as typeof pageSize); setPage(1); }} />}
          </>}
      </section>
    </div>
    {creating && <CreatePriceListDialog lists={all} close={() => setCreating(false)}
      created={list => { setCreating(false); choose([list.id]); setNotice({ text: 'Đã tạo bảng giá ' + list.name + '.' }); }} />}
    {operation && <PriceOperationDialog list={operation.list} action={operation.action} target={operation.target}
      q={operation.target.kind === 'all' ? operation.target.q : q} close={closeOperation}
      done={count => { setNotice({ text: 'Đã cập nhật giá cho ' + count + ' mặt hàng.' }); void refresh().catch(() => undefined); }} />}
    {pricing && <ProductPriceDialog target={{ productId: pricing.productId, unitId: pricing.unitId, name: pricing.name }} close={() => setPricing(null)}
      saved={text => setNotice({ text })} />}
  </div>;
}
