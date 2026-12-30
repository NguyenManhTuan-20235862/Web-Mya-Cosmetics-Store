import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { api, type paths } from '@mya/api-client';

export const stocktakeColumnLabels = { code: 'Mã kiểm kho', createdAt: 'Thời gian', status: 'Trạng thái',
  creator: 'Người tạo', finalizedByName: 'Người chốt/hủy', finalizedAt: 'Thời gian chốt/hủy',
  lineCount: 'Số SKU', countedCount: 'Đã kiểm', differenceCount: 'SKU lệch', totalActual: 'SL thực tế',
  netDelta: 'Tổng chênh lệch', totalIncrease: 'SL lệch tăng', totalDecrease: 'SL lệch giảm', valueVnd: 'Giá trị lệch',
  increaseValueVnd: 'Giá trị lệch tăng', decreaseValueVnd: 'Giá trị lệch giảm', note: 'Ghi chú' } as const;
export type StocktakeColumn = keyof typeof stocktakeColumnLabels;
export const stocktakeValueColumns = new Set<StocktakeColumn>(['valueVnd', 'increaseValueVnd', 'decreaseValueVnd']);
export const defaultStocktakeColumns: StocktakeColumn[] = ['code', 'createdAt', 'status', 'creator', 'lineCount'];
type Filters = NonNullable<paths['/api/v1/stocktakes']['get']['parameters']['query']>;
type Format = 'csv' | 'xlsx';

function filename(response: Response, fallback: string) {
  const match = /filename="?([a-z0-9_.-]+)"?/i.exec(response.headers.get('content-disposition') ?? '');
  return match?.[1] ?? fallback;
}

function download(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function useStocktakeTemplate() {
  return useMutation({ mutationFn: async () => {
    const { response, data } = await api.GET('/api/v1/stocktake-template', { parseAs: 'blob' });
    if (!response.ok || !(data instanceof Blob)) throw new Error('Không tải được mẫu Excel kiểm kho.');
    download(data, filename(response, 'KiemKho_Mau.xlsx'));
  } });
}

export function StocktakeExport(props: { filters: Filters; selected: string[] } | { id: string }) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>('xlsx');
  const [scope, setScope] = useState<'filtered' | 'selected'>('filtered');
  const detail = 'id' in props;
  const save = useMutation({ mutationFn: async () => {
    const result = 'id' in props
      ? await api.POST('/api/v1/stocktakes/{id}/export', { params: { path: { id: props.id } }, body: { format }, parseAs: 'blob' })
      : await api.POST('/api/v1/stocktakes/export', { body: scope === 'selected'
        ? { format, scope, ids: props.selected } : { format, scope, filters: props.filters }, parseAs: 'blob' });
    if (!result.response.ok || !(result.data instanceof Blob)) {
      throw new Error(result.error?.detail ?? 'Không xuất được phiếu kiểm kho.');
    }
    download(result.data, filename(result.response, 'KiemKho.' + format));
  }, onSuccess: () => setOpen(false) });
  return <div className="stocktake-disclosure">
    <button type="button" className={'button secondary' + (detail ? '' : ' work-export')} aria-expanded={open} onClick={() => {
      if (!open) { save.reset(); if (!detail) setScope(props.selected.length ? 'selected' : 'filtered'); }
      setOpen(!open);
    }}><ListToolbarIcon name="export" /> <span>{detail ? 'Xuất chi tiết' : 'Xuất file'}</span></button>
    {open && <div className="stocktake-popover">
      {!detail && <label className="field">Phạm vi xuất<select value={scope} onChange={e => setScope(e.target.value === 'selected' ? 'selected' : 'filtered')}>
        <option value="filtered">Tất cả kết quả theo bộ lọc</option>
        <option value="selected" disabled={!props.selected.length}>Phiếu đã chọn ({props.selected.length})</option>
      </select></label>}
      <label className="field">Định dạng<select value={format} onChange={e => setFormat(e.target.value === 'csv' ? 'csv' : 'xlsx')}>
        <option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV (.csv)</option>
      </select></label>
      {save.error && <p className="status-error" role="alert">{save.error.message}</p>}
      <button type="button" className="button" disabled={save.isPending || (!detail && scope === 'selected' && !props.selected.length)}
        onClick={() => save.mutate()}>{save.isPending ? 'Đang xuất…' : 'Tải file'}</button>
    </div>}
  </div>;
}

export function StocktakeColumnControl({ accountId, onColumns, canViewValue }: {
  accountId: string; onColumns: (columns: StocktakeColumn[]) => void; canViewValue: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<StocktakeColumn[]>(defaultStocktakeColumns);
  const cache = useQueryClient();
  const key = ['stocktake-columns', accountId, canViewValue];
  const eligible = (column: StocktakeColumn) => canViewValue || !stocktakeValueColumns.has(column);
  const query = useQuery({ queryKey: key, queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/stocktake-list-columns', { signal });
    if (!data) throw new Error(error?.detail ?? 'Không tải được cấu hình cột.');
    return data;
  } });
  useEffect(() => {
    if (query.data) onColumns(query.data.columns);
  }, [query.data, onColumns]);
  const save = useMutation({ mutationFn: async (columns: StocktakeColumn[]) => {
    const { data, error } = await api.PUT('/api/v1/stocktake-list-columns', { body: { columns } });
    if (!data) throw new Error(error?.detail ?? 'Không lưu được cấu hình cột.');
    return data;
  }, onSuccess: data => {
    cache.setQueryData(key, data);
    setOpen(false);
  } });
  return <div className="stocktake-disclosure">
    <button type="button" className="button secondary list-toolbar-icon-button" aria-label="Thiết lập cột" title="Thiết lập cột" aria-expanded={open} onClick={() => {
      if (!open) { setChosen(query.data?.columns ?? defaultStocktakeColumns); save.reset(); }
      setOpen(!open);
    }}><ListToolbarIcon name="columns" /></button>
    {open && <div className="stocktake-popover stocktake-columns">
      {query.isPending ? <p role="status">Đang tải…</p> : query.isError ? <>
        <p role="alert" className="status-error">{query.error.message}</p>
        <button type="button" className="button secondary" onClick={() => void query.refetch()}>Thử lại</button>
      </> : <>
        <div className="stocktake-column-list">{(Object.keys(stocktakeColumnLabels) as StocktakeColumn[]).filter(eligible).map(column => <label key={column} className="stocktake-check">
          <input type="checkbox" checked={chosen.includes(column)} disabled={save.isPending || (chosen.includes(column) && chosen.length === 1)}
            onChange={e => setChosen(e.target.checked ? [...chosen, column] : chosen.filter(value => value !== column))} />{stocktakeColumnLabels[column]}
        </label>)}</div>
        {save.error && <p className="status-error" role="alert">{save.error.message}</p>}
        <div className="actions">
          <button type="button" className="button" disabled={save.isPending || !chosen.some(eligible)}
            onClick={() => save.mutate((Object.keys(stocktakeColumnLabels) as StocktakeColumn[]).filter(column => eligible(column) && chosen.includes(column)))}>
            Lưu cột</button>
          <button type="button" className="text-link" disabled={save.isPending} onClick={() => save.mutate([])}>Mặc định</button>
        </div>
      </>}
    </div>}
  </div>;
}
