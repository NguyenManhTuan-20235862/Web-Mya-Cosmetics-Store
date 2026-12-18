import { formatVnd } from '../../shared/vnd-format.js';
import { Fragment, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { api } from '@mya/api-client';
import type { paths } from '@mya/api-client';
import { StocktakeColumnControl, StocktakeExport, defaultStocktakeColumns, stocktakeColumnLabels, stocktakeValueColumns, type StocktakeColumn } from './StocktakeFiles.js';

export const stocktakeStatus = { DRAFT: 'Phiếu tạm', BALANCED: 'Đã cân bằng', CANCELLED: 'Đã hủy' } as const;
export const stocktakeDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
export const stocktakeNumber = new Intl.NumberFormat('vi-VN');
export function formatStocktakeVnd(value: string) {
  const match = /^(-?)([0-9]+)(?:[.]([0-9]+))?$/.exec(value);
  if (!match) return '—';
  const magnitude = BigInt(match[2]!) + (Number(match[3]?.[0] ?? 0) >= 5 ? 1n : 0n);
  return formatVnd(match[1] && magnitude ? -magnitude : magnitude);
}
const validStatus = (value: string): value is keyof typeof stocktakeStatus => Object.hasOwn(stocktakeStatus, value);
type Filters = NonNullable<paths['/api/v1/stocktakes']['get']['parameters']['query']>;
const sizes = [10, 20, 50, 100] as const;

function categoryNames(rows: { id: string; name: string; parentId?: string | null }[]) {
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

export function StocktakeDirectory({ accountId, canCreate, canExport, detail }: {
  accountId: string; canCreate: boolean; canExport: boolean; detail: (id: string) => ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const read = (key: string) => params.get(key) ?? '';
  const q = read('q');
  const [quick, setQuick] = useState({ from: q, value: q });
  const [columns, setColumns] = useState<StocktakeColumn[]>(defaultStocktakeColumns);
  const [selection, setSelection] = useState<string[]>([]);
  const target = read('draft');
  const page = Math.max(1, Math.min(10000, Number.parseInt(read('page'), 10) || 1));
  const size = sizes.find(value => value === Number(read('pageSize'))) ?? 20;
  const status = read('status');
  const product = read('product');
  const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
  const isId = (value: string) => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  const filters = { ...(q ? { q: q.slice(0, 100) } : {}), ...(validStatus(status) ? { status } : {}),
    ...(isDate(read('from')) ? { from: read('from') } : {}), ...(isDate(read('to')) ? { to: read('to') } : {}),
    ...(isId(read('creatorId')) ? { creatorId: read('creatorId') } : {}),
    ...(isId(read('categoryId')) ? { categoryId: read('categoryId') } : {}),
    ...(product ? { product: product.slice(0, 100) } : {}) } satisfies Filters;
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
    },
  });
  const rows = query.data?.items ?? [];
  const visible = new Set(rows.map(row => row.id));
  const selected = selection.filter(id => visible.has(id));
  const all = rows.length > 0 && selected.length === rows.length;
  const allowedColumns = columns.filter(column => canExport || !stocktakeValueColumns.has(column));
  const fixedColumns = allowedColumns.includes('code') ? allowedColumns : (['code', ...allowedColumns] as StocktakeColumn[]);
  function update(changes: Record<string, string>, paging = false) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    if (!paging) next.delete('page');
    next.delete('draft');
    setSelection([]);
    setParams(next);
  }
  function link(id: string) {
    const next = new URLSearchParams(params);
    if (target === id) next.delete('draft'); else next.set('draft', id);
    return '?' + next.toString();
  }

  return <div className="stocktake-directory">
    <aside className="card stocktake-filters" aria-label="Bộ lọc kiểm kho">
      <h2>Bộ lọc</h2>
      <label className="field">Trạng thái<select value={status} onChange={e => update({ status: e.target.value })}>
        <option value="">Tất cả trạng thái</option>
        {Object.entries(stocktakeStatus).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select></label>
      <label className="field">Ngày tạo từ<input type="date" value={read('from')} max={read('to') || undefined} onChange={e => update({ from: e.target.value })} /></label>
      <label className="field">Ngày tạo đến<input type="date" value={read('to')} min={read('from') || undefined} onChange={e => update({ to: e.target.value })} /></label>
      <label className="field">Người tạo<select value={read('creatorId')} onChange={e => update({ creatorId: e.target.value })}>
        <option value="">Tất cả người tạo</option>
        {query.data?.people.creators.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <label className="field">Nhóm hàng<select value={read('categoryId')} onChange={e => update({ categoryId: e.target.value })}>
        <option value="">Tất cả nhóm hàng</option>
        {categoryNames(query.data?.categories ?? []).map(category => <option value={category.id} key={category.id}>{category.label}</option>)}
      </select></label>
      <form className="stocktake-stack" key={product} onSubmit={e => {
        e.preventDefault();
        update({ product: String(new FormData(e.currentTarget).get('product') ?? '').trim() });
      }}>
        <label className="field">Mã hoặc tên hàng<input type="search" name="product" defaultValue={product} maxLength={100} /></label>
        <button type="submit" className="button secondary">Lọc hàng</button>
      </form>
      {Object.keys(filters).length > 0 && <button className="text-link" type="button" onClick={() => {
        setQuick({ from: '', value: '' });
        update({ q: '', status: '', from: '', to: '', creatorId: '', categoryId: '', product: '' });
      }}>Xóa bộ lọc</button>}
    </aside>
    <section className="card stocktake-list" aria-label="Danh sách phiếu kiểm kho">
      <div className="actions stocktake-list-header">
        <h2>Phiếu kiểm kho</h2>
        <div className="actions">
          {canCreate && <Link className="button" to="?new=1">Tạo phiếu kiểm kho</Link>}
          {canExport && <StocktakeExport filters={filters} selected={selected} />}
          <StocktakeColumnControl accountId={accountId} onColumns={setColumns} canViewValue={canExport} />
        </div>
      </div>
      <form className="actions stocktake-list-search" onSubmit={e => {
        e.preventDefault();
        update({ q: (quick.from === q ? quick.value : q).trim() });
      }}>
        <label className="field">Mã phiếu<input type="search" maxLength={100} value={quick.from === q ? quick.value : q}
          onChange={e => setQuick({ from: q, value: e.target.value })} /></label>
        <button className="button secondary" type="submit">Tìm phiếu</button>
      </form>
      {mark.error && <p role="alert" className="status-error">{mark.error.message}</p>}
      {favorites.isError && <div className="actions"><p role="alert" className="status-error">{favorites.error.message}</p>
        <button type="button" className="text-link" onClick={() => void favorites.refetch()}>Tải lại đánh dấu</button></div>}
      {query.isPending ? <p role="status">Đang tải phiếu…</p>
        : query.isError ? <div><p role="alert" className="status-error">{query.error.message}</p>
          <button className="button secondary" type="button" onClick={() => void query.refetch()}>Thử lại</button></div>
        : rows.length === 0 ? <p>{Object.keys(filters).length ? 'Không có phiếu phù hợp bộ lọc.' : 'Chưa có phiếu kiểm kho.'}</p>
        : <div className="table-scroll" role="region" aria-label="Bảng phiếu kiểm kho" tabIndex={0}>
          <table className="data-table"><thead><tr>
            {canExport && <th scope="col"><input type="checkbox" aria-label="Chọn các phiếu trên trang" checked={all}
              onChange={e => setSelection(e.target.checked ? rows.map(row => row.id) : [])} /></th>}
            <th scope="col"><span className="stocktake-visually-hidden">Đánh dấu</span></th>
            {fixedColumns.map(column => <th scope="col" key={column}>{stocktakeColumnLabels[column]}</th>)}
          </tr></thead><tbody>
            {rows.map(row => <Fragment key={row.id}>
              <tr className={target === row.id ? 'stocktake-open' : undefined}>
                {canExport && <td><input type="checkbox" aria-label={'Chọn ' + row.code} checked={selected.includes(row.id)}
                  onChange={e => setSelection(e.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} /></td>}
                <td><button type="button" className="text-link stocktake-star" disabled={!favorites.data || mark.isPending}
                  aria-pressed={marks.has(row.id)} aria-label={(marks.has(row.id) ? 'Bỏ đánh dấu ' : 'Đánh dấu ') + row.code}
                  onClick={() => mark.mutate({ id: row.id, starred: !marks.has(row.id) })}>{marks.has(row.id) ? '★' : '☆'}</button></td>
                {fixedColumns.map(column => <td key={column}>{column === 'code'
                  ? <Link to={link(row.id)} aria-expanded={target === row.id}>{row.code}</Link>
                  : column === 'createdAt' ? <time dateTime={row.createdAt}>{stocktakeDate.format(new Date(row.createdAt))}</time>
                  : column === 'status' ? <span className={'stocktake-status ' + row.status}>{stocktakeStatus[row.status]}</span>
                  : column === 'finalizedAt' ? (row.finalizedAt ? <time dateTime={row.finalizedAt}>{stocktakeDate.format(new Date(row.finalizedAt))}</time> : '—')
                  : stocktakeValueColumns.has(column) ? (typeof row[column] === 'string' ? formatStocktakeVnd(row[column]) : '—')
                  : typeof row[column] === 'number' ? stocktakeNumber.format(row[column]) : row[column] ?? '—'}</td>)}
              </tr>
              {target === row.id && <tr><td className="stocktake-inline-cell" colSpan={fixedColumns.length + Number(canExport) + 1}>{detail(row.id)}</td></tr>}
            </Fragment>)}
          </tbody></table>
        </div>}
      {target && !visible.has(target) && (!query.isPending || query.isError) && detail(target)}
      <div className="actions stocktake-page">
        <span role="status">{query.data ? stocktakeNumber.format(query.data.total) + ' phiếu' : ''}{selected.length > 0 && ' · ' + selected.length + ' đã chọn'}</span>
        <label>Số dòng mỗi trang <select value={size} onChange={e => update({ pageSize: e.target.value })}>
          {sizes.map(value => <option key={value}>{value}</option>)}
        </select></label>
        <button type="button" className="button secondary" disabled={page <= 1 || query.isFetching}
          onClick={() => update({ page: String(page - 1) }, true)}>Trang trước</button>
        <span>Trang {page}</span>
        <button type="button" className="button secondary" disabled={!query.data?.hasMore || query.isFetching}
          onClick={() => update({ page: String(page + 1) }, true)}>Trang sau</button>
      </div>
    </section>
  </div>;
}
