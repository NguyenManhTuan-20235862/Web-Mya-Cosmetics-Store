import { stocktakeHref } from './stocktake-navigation.js';
import { periodRange, reportPeriods, type ReportPeriod } from '../reports/report-periods.js';
import { FilterDate, type DatePresetGroup } from '../../app/FilterDate.js';
import { rowClick } from '../../app/row-click.js';
import { FilterGroup } from '../products/CatalogFilters.js';
import { formatVnd } from '../../shared/vnd-format.js';
import { Fragment, useEffect, useId, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { api } from '@mya/api-client';
import { GoodsSettingsLink } from '../attributes/GoodsSettingsNav.js';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import type { paths } from '@mya/api-client';
import { StocktakeColumnControl, StocktakeExport, defaultStocktakeColumns, stocktakeColumnLabels, stocktakeValueColumns, type StocktakeColumn } from './StocktakeFiles.js';

export const stocktakeStatus = { DRAFT: 'Phiếu tạm', BALANCED: 'Đã cân bằng', CANCELLED: 'Đã hủy' } as const;
const dateTime = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
export const stocktakeDate = {
  format: (value: Date) => dateTime.format(value).replace(/^(\S+) (\S+)$/u, '$2 $1'),
};
export const stocktakeNumber = new Intl.NumberFormat('vi-VN');
export function formatStocktakeVnd(value: string) {
  const match = /^(-?)([0-9]+)(?:[.]([0-9]+))?$/.exec(value);
  if (!match) return '—';
  const magnitude = BigInt(match[2]!) + (Number(match[3]?.[0] ?? 0) >= 5 ? 1n : 0n);
  return formatVnd(match[1] && magnitude ? -magnitude : magnitude);
}
const validStatus = (value: string): value is keyof typeof stocktakeStatus => Object.hasOwn(stocktakeStatus, value);
type Filters = NonNullable<paths['/api/v1/stocktakes']['get']['parameters']['query']>;
const preset = (...keys: Exclude<ReportPeriod, 'custom'>[]) => keys.map(key => [key, reportPeriods[key]] as const);
const periodGroups: readonly DatePresetGroup[] = [
  { title: 'Theo ngày', items: preset('today', 'yesterday') },
  { title: 'Theo tuần', items: preset('thisWeek', 'week') },
  { title: 'Theo tháng', items: preset('month', 'previous') },
];
const statusChoices = { ...stocktakeStatus, BALANCED: 'Đã cân bằng kho' };
const sizes = [10, 20, 50, 100] as const;

export function categoryNames(rows: { id: string; name: string; parentId?: string | null }[]) {
  const byParent = new Map<string | null, typeof rows>();
  const ids = new Set(rows.map(row => row.id));
  for (const row of rows) {
    const parent = row.parentId && ids.has(row.parentId) ? row.parentId : null;
    byParent.set(parent, [...(byParent.get(parent) ?? []), row]);
  }
  const seen = new Set<string>();
  const result: { id: string; label: string }[] = [];
  function walk(items: typeof rows, prefix: string) {
    for (const row of items) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      const label = prefix ? prefix + ' / ' + row.name : row.name;
      result.push({ id: row.id, label });
      walk(byParent.get(row.id) ?? [], label);
    }
  }
  walk(byParent.get(null) ?? [], '');
  walk(rows, '');
  return result;
}

const numericColumns = new Set<StocktakeColumn>(['lineCount', 'countedCount', 'differenceCount', 'totalActual', 'netDelta',
  'totalIncrease', 'totalDecrease', ...stocktakeValueColumns]);
const columnClass = (column: StocktakeColumn) => numericColumns.has(column) ? 'numeric'
  : ['code', 'createdAt', 'finalizedAt'].includes(column) ? 'work-code' : undefined;

export function StocktakeDirectory({ accountId, canCreate, canExport, canManageGoods, detail }: {
  accountId: string; canCreate: boolean; canExport: boolean; canManageGoods: boolean; detail: (id: string) => ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const read = (key: string) => params.get(key) ?? '';
  const q = read('q');
  const [quick, setQuick] = useState({ from: q, value: q });
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const uid = useId();
  const [columns, setColumns] = useState<StocktakeColumn[]>(defaultStocktakeColumns);

  const target = read('draft');
  const page = Math.max(1, Math.min(10000, Number.parseInt(read('page'), 10) || 1));
  const size = sizes.find(value => value === Number(read('pageSize'))) ?? 20;
  const status = [...new Set(params.getAll('status').filter(validStatus))].slice(0, 100);
  const product = read('product');
  const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
  const isId = (value: string) => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  const creatorId = [...new Set(params.getAll('creatorId').filter(isId))].slice(0, 100);
  const filters = { ...(q ? { q: q.slice(0, 100) } : {}), ...(status.length ? { status } : {}),
    ...(isDate(read('from')) ? { from: read('from') } : {}), ...(isDate(read('to')) ? { to: read('to') } : {}),
    ...(creatorId.length ? { creatorId } : {}),
    ...(isId(read('categoryId')) ? { categoryId: read('categoryId') } : {}),
    ...(product ? { product: product.slice(0, 100) } : {}), ...(read('starred') === '1' ? { starred: '1' as const } : {}) } satisfies Filters;
  const selectionScope=JSON.stringify([accountId,filters]);
  const [selection,setSelection]=useState<{scope:string;ids:string[]}>({scope:selectionScope,ids:[]});
  const selected=selection.scope===selectionScope?selection.ids:[];
  const query = useQuery({
    queryKey: ['stocktakes', accountId, filters, page, size],
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/stocktakes', { params: { query: { ...filters, page, pageSize: size } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu kiểm kho.');
      return data;
    },
  });
  const cache = useQueryClient();
  const favoritesKey = ['stocktake-favorites', accountId];
  const favorites = useQuery({ queryKey: favoritesKey, queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/stocktake-favorites', { signal });
    if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu đánh dấu.');
    return data;
  } });
  const marks = new Set(favorites.data?.ids ?? []);
  const mark = useMutation({
    mutationFn: async ({ id, starred }: { id: string; starred: boolean }) => {
      const { data, error } = await api.PUT('/api/v1/stocktakes/{id}/favorite', { params: { path: { id } }, body: { starred } });
      if (!data) throw new Error(error?.detail ?? 'Không lưu được đánh dấu.');
      return data;
    },
    onSuccess: data => {
      const next = new Set(favorites.data?.ids ?? []);
      if (data.starred) next.add(data.id); else next.delete(data.id);
      cache.setQueryData(favoritesKey, { ids: [...next] });
      if(filters.starred && !data.starred) {
        setSelection(previous=>({scope:selectionScope,ids:previous.scope===selectionScope?previous.ids.filter(id=>id!==data.id):[]}));
        if(target===data.id)setParams(previous=>{const next=new URLSearchParams(previous);next.delete('draft');return next;},{replace:true});
      }
      void cache.invalidateQueries({queryKey:['stocktakes',accountId]});
    },
  });
  const rows = query.data?.items ?? [];
  const visible = new Set(rows.map(row => row.id));
  const all=rows.length>0&&rows.every(row=>selected.includes(row.id));
  const some=rows.some(row=>selected.includes(row.id));
  function select(ids:string[],checked:boolean){
    setSelection(previous=>{
      const next=new Set(previous.scope===selectionScope?previous.ids:[]);
      for(const id of ids){if(!checked)next.delete(id);else if(next.size<5000)next.add(id);}
      return {scope:selectionScope,ids:[...next]};
    });
  }
  const allowedColumns = columns.filter(column => canExport || !stocktakeValueColumns.has(column));
  const fixedColumns = allowedColumns.length ? allowedColumns : defaultStocktakeColumns;
  const toggleColumn=fixedColumns.includes('code')?'code':fixedColumns[0];
  function update(changes: Record<string, string | string[]>, paging = false) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      next.delete(key);
      if (Array.isArray(value)) {
        for (const item of value) next.append(key, item);
      } else if (value) next.set(key, value);
    }
    if (!paging) next.delete('page');
    next.delete('draft');
    if (!paging) setSelection({scope:'',ids:[]});
    setParams(next);
  }
  const quickText = quick.from === q ? quick.value : q;
  useEffect(() => {
    const text = quickText.trim();
    if (text === q) return;
    const timer = window.setTimeout(() => {
      setSelection({scope:'',ids:[]});
      setParams(previous => {
        const next = new URLSearchParams(previous);
        if (text) next.set('q', text); else next.delete('q');
        next.delete('page'); next.delete('draft');
        return next;
      }, { replace: true });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [quickText, q, setParams]);
  function link(id: string) {
    const next = new URLSearchParams(params);
    if (target === id) next.delete('draft'); else next.set('draft', id);
    return '?' + next.toString();
  }

  const filtered = Object.keys(filters).length > 0;
  const panelFilters = [status.length, read('from') || read('to'), creatorId.length, read('categoryId'),filters.starred].filter(Boolean).length;
  const total = query.data?.total ?? 0;
  const pages = Math.min(10000, Math.max(1, Math.ceil(total / size)));
  useEffect(()=>{
    if(!query.isSuccess||page<=pages)return;
    setParams(previous=>{const next=new URLSearchParams(previous);next.set('page',String(pages));next.delete('draft');return next;},{replace:true});
  },[query.isSuccess,page,pages,setParams]);
  const hasRange = !!(filters.from || filters.to);
  const period = !hasRange ? '' : Object.hasOwn(reportPeriods, read('period')) ? read('period') as ReportPeriod : 'custom';
  return <div className="work-page filter-page stocktake-directory">
    <header className="work-bar">
      <h1>Phiếu kiểm kho</h1>
      <WorkFilterButton open={filtersOpen} count={panelFilters} controls={uid + '-filters'} onToggle={() => setFiltersOpen(open => !open)} />
      <WorkSearch label="Mã phiếu" placeholder="Theo mã phiếu kiểm" value={quickText} onChange={value => setQuick({ from: q, value })}
        fields={[{ name: 'product', label: 'Mã hoặc tên hàng', value: product }]}
        onSearch={values => update(Object.fromEntries(Object.entries(values).map(([name, text]) => [name, text.trim()])))} />
      <div className="work-bar-actions">
        {canCreate && <Link className="button secondary work-create" to={stocktakeHref(params,{new:'1'})}><ListToolbarIcon name="plus" /> Kiểm kho</Link>}
        {canExport && <StocktakeExport filters={filters} selected={selected} />}
        <StocktakeColumnControl accountId={accountId} onColumns={setColumns} canViewValue={canExport} />
        {canManageGoods && <GoodsSettingsLink />}
      </div>
    </header>
    {target && !visible.has(target) && (!query.isPending || query.isError) && <div className="work-external">{detail(target)}</div>}
    <div className="work-body">
      <aside className="work-filter" id={uid + '-filters'} hidden={!filtersOpen} aria-label="Bộ lọc kiểm kho">
        <FilterDate label="Ngày tạo" groups={periodGroups} preset={period} from={filters.from ?? ''} to={filters.to ?? ''}
          isValid={(from, to) => (!!from || !!to) && (!from || !to || from <= to)}
          onPreset={key => update(key ? { period: key, ...periodRange(key as Exclude<ReportPeriod, 'custom'>) } : { period: '', from: '', to: '' })}
          onRange={(from, to) => update({ from, to, period: 'custom' })} />
        <fieldset><legend>Trạng thái</legend>
          {Object.entries(statusChoices).map(([id, label]) => <label key={id} className="work-choice"><input type="checkbox" checked={status.some(value => value === id)}
            onChange={event => update({ status: event.target.checked ? [...status, id] : status.filter(value => value !== id) })} /> {label}</label>)}
        </fieldset>
        <FilterGroup label="Người tạo" selected={creatorId} onApply={ids => update({ creatorId: ids })}
          choices={(query.data?.people.creators ?? []).map(person => ({ id: person.id, name: person.name + (person.active === false ? ' (Ngừng hoạt động)' : '') }))} />
        <label className="field">Nhóm hàng<select value={read('categoryId')} onChange={e => update({ categoryId: e.target.value })}>
          <option value="">Tất cả nhóm hàng</option>
          {categoryNames(query.data?.categories ?? []).map(category => <option value={category.id} key={category.id}>{category.label}</option>)}
        </select></label>
        <label className="work-choice stocktake-starred-filter"><input type="checkbox" checked={!!filters.starred}
          onChange={e=>update({starred:e.target.checked?'1':''})} /> Chỉ phiếu đánh dấu</label>
        {filtered && <button className="button secondary" type="button" onClick={() => {
          setQuick({ from: '', value: '' });
          update({ q: '', status: '', from: '', to: '', creatorId: '', categoryId: '', product: '',starred:'',period:'' });
        }}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} title={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
        aria-expanded={filtersOpen} aria-controls={uid + '-filters'} data-active={!filtersOpen && panelFilters > 0 || undefined}
        onClick={() => setFiltersOpen(open => !open)}><ListToolbarIcon name={filtersOpen ? 'chevronLeft' : 'chevronRight'} /></button>
      <section className="work-frame" aria-label="Danh sách phiếu kiểm kho">
        {selected.length > 0 && <div className="work-notice" data-tone="selected"><span role="status">Đã chọn {selected.length} phiếu</span>
          <button type="button" className="button secondary" onClick={() => setSelection({scope:selectionScope,ids:[]})}>Bỏ chọn tất cả</button></div>}
        {product && <div className="work-notice"><span>Đang lọc phiếu có hàng: {product}</span>
          <button type="button" className="button secondary" onClick={() => update({ product: '' })}>Bỏ lọc hàng</button></div>}
        {mark.error && <p role="alert" className="work-notice" data-tone="error">{mark.error.message}</p>}
        {favorites.isError && <div className="work-notice" data-tone="error"><p role="alert">{favorites.error.message}</p>
          <button type="button" className="button secondary" onClick={() => void favorites.refetch()}>Tải lại đánh dấu</button></div>}
        {query.isPending ? <p className="work-state" role="status">Đang tải phiếu…</p>
          : query.isError ? <WorkRetry onRetry={() => void query.refetch()}>{query.error.message}</WorkRetry> : <>
          <div className="work-scroll" role="region" aria-label="Bảng phiếu kiểm kho" tabIndex={0}>
            <table className="work-table" data-cards=""><thead><tr>
              {canExport && <th scope="col" className="work-check"><input type="checkbox" aria-label="Chọn các phiếu trên trang" checked={all} disabled={!rows.length}
                ref={node => { if (node) node.indeterminate = some && !all; }}
                onChange={e=>select(rows.map(row=>row.id),e.target.checked)} /></th>}
              <th scope="col" className="work-star"><button type="button" aria-label="Chỉ phiếu đánh dấu" aria-pressed={!!filters.starred} onClick={()=>update({starred:filters.starred?'':'1'})}>{filters.starred?'★':'☆'}</button></th>
              {fixedColumns.map(column => <th scope="col" key={column} className={columnClass(column)}>{stocktakeColumnLabels[column]}</th>)}
            </tr></thead><tbody>
              {rows.map(row => <Fragment key={row.id}>
                <tr data-open={target === row.id || undefined} onClick={rowClick(() => setParams(new URLSearchParams(link(row.id))))}>
                  {canExport && <td className="work-check"><input type="checkbox" aria-label={'Chọn ' + row.code} checked={selected.includes(row.id)}
                    onChange={e=>select([row.id],e.target.checked)} /></td>}
                  <td className="work-star"><button type="button" disabled={!favorites.data || mark.isPending}
                    aria-pressed={marks.has(row.id)} aria-label={(marks.has(row.id) ? 'Bỏ đánh dấu ' : 'Đánh dấu ') + row.code}
                    onClick={() => mark.mutate({ id: row.id, starred: !marks.has(row.id) })}>{marks.has(row.id) ? '★' : '☆'}</button></td>
                  {fixedColumns.map(column => {
                    const value=column==='createdAt' ? <time dateTime={row.createdAt}>{stocktakeDate.format(new Date(row.createdAt))}</time>
                      : column === 'status' ? <span className={'stocktake-status ' + row.status}>{stocktakeStatus[row.status]}</span>
                      : column === 'finalizedAt' ? (row.finalizedAt ? <time dateTime={row.finalizedAt}>{stocktakeDate.format(new Date(row.finalizedAt))}</time> : '—')
                      : stocktakeValueColumns.has(column) ? (typeof row[column] === 'string' ? formatStocktakeVnd(row[column]) : '—')
                      : typeof row[column] === 'number' ? stocktakeNumber.format(row[column]) : row[column] ?? '—';
                    return <td key={column} className={columnClass(column)} data-label={column === toggleColumn ? undefined : stocktakeColumnLabels[column]}>
                      {column===toggleColumn ? <Link className="stocktake-code" to={link(row.id)} aria-expanded={target===row.id}
                        {...(column==='code'?{}:{'aria-label':'Mở phiếu '+row.code})}>{value}</Link>:value}
                    </td>;
                  })}
                </tr>
                {target === row.id && <tr><td className="work-detail-cell" colSpan={fixedColumns.length + Number(canExport) + 1}>{detail(row.id)}</td></tr>}
              </Fragment>)}
            </tbody></table>
            {!rows.length && <div className="work-state">{page > pages ? <><p>Trang này không còn phiếu.</p>
              <button type="button" className="button secondary" onClick={() => update({ page: String(pages) }, true)}>Về trang cuối</button></>
              : <p>{filtered ? 'Không có phiếu phù hợp bộ lọc.' : 'Chưa có phiếu kiểm kho.'}</p>}</div>}
          </div>
          <ListPagination label="Phân trang phiếu kiểm kho" itemLabel="phiếu" page={Math.min(page, pages)} pageCount={pages}
            pageSize={size} pageSizes={sizes} total={total}
            onPage={next => update({ page: String(next) }, true)} onPageSize={next => update({ pageSize: String(next),page:'1' },true)} />
        </>}
      </section>
    </div>
  </div>;
}
