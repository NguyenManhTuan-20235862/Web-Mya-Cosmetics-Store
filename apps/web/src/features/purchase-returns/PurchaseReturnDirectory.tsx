import { CheckList } from '../../app/CheckList.js';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { PurchaseSettingsLink } from '../purchase-settings/purchase-settings-link.js';
import { ReceiptRetry } from '../receiving/ReceiptDirectory.js';
import { receiptMoney, receiptPath } from '../receiving/receipt-workspace.js';
import { CompleteReturn, defaultReturnColumns, PrintReturn, ReturnColumnEditor, returnColumnLabels, ReturnExport, ReturnNoteOrCancel } from './PurchaseReturnActions.js';
import { editPurchaseReturnPath, formatReturnDate, isUncertainReturn, newPurchaseReturnPath, purchaseReturns, returnPageSizes, returnStatus, returnUuid,
  type ReturnAccess, type ReturnColumn, type ReturnFilters, type ReturnRow, type ReturnStatus } from './purchase-return.js';
import '../receiving/receipt-workspace.css';
import '../receiving/receipt-entry.css';
import './purchase-return.css';

const statuses: ReturnStatus[] = ['DRAFT', 'RETURNED', 'CANCELLED'];
export const trimReturnSearch = (text: string) => text.normalize('NFC').trim().slice(0, 100);
function Status({ status }: { status: ReturnStatus }) {
  return <span className="receipt-status" data-status={status === 'RETURNED' ? 'COMPLETED' : status}>{returnStatus[status]}</span>;
}
const columnClass = (column: ReturnColumn) => column === 'totalMinor' ? 'numeric'
  : ['code', 'receiptCode', 'createdAt', 'completedAt'].includes(column) ? 'work-code'
  : ['supplier', 'note'].includes(column) ? 'work-text work-wide' : undefined;
function value(row: ReturnRow, column: ReturnColumn) {
  switch (column) {
    case 'status': return <Status status={row.status} />;
    case 'totalMinor': return receiptMoney(row.totalMinor);
    case 'completedAt':
    case 'createdAt': return formatReturnDate(row[column]);
    default: return row[column] ?? '—';
  }
}
export const returnQueries = (accountId: string) => ['purchase-returns', accountId] as const;
export const returnDetailKey = (accountId: string, id: string) => ['purchase-return-detail', accountId, id] as const;
const columnKey = (access: ReturnAccess) => ['purchase-return-columns', access.accountId, access.admin] as const;
const idString = (k: string, id: string) => new URLSearchParams({ [k]: id }).toString();

function ReturnDetails({ id, sectionId, access, refresh }: { id: string; sectionId: string; access: ReturnAccess; refresh: () => void }) {
  const client = useQueryClient();
  const detail = useQuery({
    queryKey: returnDetailKey(access.accountId, id),
    queryFn: async ({ signal, queryKey }) => {
      try { return await purchaseReturns.detail(id, signal); }
      catch (error) {
        // A later network error must not restore details after access was denied.
        if (!signal.aborted && !isUncertainReturn(error)) client.setQueryData(queryKey, null);
        throw error;
      }
    },
    refetchInterval: query => query.state.data?.documentStatus === 'PENDING' ? 3000 : false,
  });
  const row = !detail.error || (detail.data?.documentStatus === 'PENDING' && isUncertainReturn(detail.error))
    ? detail.data : undefined;
  return <section className="work-detail" aria-label="Chi tiết phiếu trả" id={sectionId}>
    {detail.error && <ReceiptRetry error={detail.error} onRetry={() => void detail.refetch()} />}
    {row ? <>
      <div className="work-detail-head"><h2>{row.code}</h2><Status status={row.status} /></div>
      <dl className="work-facts">
        <div><dt>Phiếu nhập gốc</dt><dd><Link className="text-link" to={receiptPath + '?' + idString('receipt', row.receiptId)}>{row.receiptCode}</Link></dd></div>
        <div><dt>Nhà cung cấp</dt><dd>{access.canViewSupplier && row.supplierId ?
          <Link className="text-link" to={'/purchase/suppliers?' + idString('profile', row.supplierId)}>{row.supplier}</Link> : row.supplier}</dd></div>
        <div><dt>Người tạo</dt><dd>{row.createdByName || '—'}</dd></div>
        {row.returnedByName && <div><dt>Người trả</dt><dd>{row.returnedByName}</dd></div>}
        <div><dt>Ngày ghi nhận</dt><dd>{formatReturnDate(row.completedAt)}</dd></div>
        <div><dt>Ghi chú</dt><dd>{row.note || '—'}</dd></div>
        {row.cancelReason && <div><dt>Lý do hủy</dt><dd>{row.cancelReason}</dd></div>}
      </dl>
      {row.lines.length === 0 ? <p>Không có dòng hàng để hiển thị.</p> : <div className="work-inset" role="region" aria-label="Dòng hàng trả" tabIndex={0}>
        <table className="work-table" data-cards>
          <thead><tr><th scope="col">SKU</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th><th scope="col" className="numeric">Lượng trả</th>
            <th scope="col" className="numeric">Quy ra đơn vị cơ bản</th><th scope="col">Ghi chú dòng</th>{access.admin && <th scope="col" className="numeric">Giá trị trả</th>}</tr></thead>
          <tbody>{row.lines.map(line => <tr key={line.id}>
            <td className="work-code" data-label="SKU">{access.canViewProduct && line.productId && line.currentSku
              ? <Link className="text-link" to={'/products?' + new URLSearchParams({ q: line.currentSku, inspect: line.productId })}>{line.sku}</Link> : line.sku}</td>
            <td className="work-wide work-line-name">{line.name}</td><td data-label="ĐVT">{line.unitName || '—'}</td><td className="numeric" data-label="Lượng trả">{line.quantity}</td><td className="numeric" data-label="Quy ra đơn vị cơ bản">{line.quantityBase}</td>
            <td data-label="Ghi chú dòng">{line.note || '—'}</td>{access.admin && <td className="numeric" data-label="Giá trị trả">{receiptMoney(line.netMinor)}</td>}
          </tr>)}</tbody>
        </table>
      </div>}
      {access.admin && row.status === 'RETURNED' && <dl className="work-totals"><div><dt>Giá trị trả hàng</dt><dd>{receiptMoney(row.totalMinor)}</dd></div></dl>}
      {row.status === 'RETURNED' && <p className="work-hint">Phiếu trả không tự lập phiếu thu; chỉ ghi nhận tiền khi nhà cung cấp thực trả.</p>}
      <div className="work-detail-actions">
        {row.canComplete && access.canComplete && <CompleteReturn row={row} key={row.version} onDone={refresh} />}
        {row.canEdit && access.canCreate && <Link className="button secondary" to={editPurchaseReturnPath(row.id)}>Sửa phiếu tạm</Link>}
        {row.status !== 'CANCELLED' && access.canCreate && <Link className="button secondary"
          to={newPurchaseReturnPath + '?' + idString('copy', row.id)}>Sao chép thành nháp</Link>}
        {row.canEditNote && <ReturnNoteOrCancel row={row} mode="note" onDone={refresh} />}
        {row.status === 'RETURNED' && access.canPrint && (row.documentStatus === 'READY'
          ? <a className="button secondary" href={'/api/v1/purchase-returns/' + encodeURIComponent(row.id) + '/pdf'}
            target="_blank" rel="noreferrer">Mở PDF</a>
          : row.documentStatus === 'PENDING' ? <span role="status">Đang tạo PDF…</span>
            : row.documentStatus === 'FAILED' ? <span role="status">Không tạo được PDF.</span>
              : <PrintReturn row={row} admin={access.admin} />)}
        {row.canCancel && <ReturnNoteOrCancel row={row} mode="cancel" onDone={refresh} />}
      </div>
    </> : !detail.error && <p role="status">Đang tải phiếu trả…</p>}
  </section>;
}

export function PurchaseReturnDirectory(access: ReturnAccess) {
  const [params, setParams] = useSearchParams();
  const [quick, setQuick] = useState(params.get('q') ?? '');
  const quickTimer = useRef<number | undefined>(undefined);
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const client = useQueryClient();
  const uid = useId();
  const [selected, setSelected] = useState(new Set<string>());
  const page = Math.min(10000, Math.max(1, Math.trunc(Number(params.get('page')) || 1)));
  const size = returnPageSizes.find(candidate => candidate === Number(params.get('pageSize'))) ?? 20;
  const detailId = params.get('return');
  const get = (name: string) => params.get(name) ?? '';
  const open = returnUuid(detailId) ? detailId : '';
  const status = [...new Set(params.getAll('status').filter((value): value is ReturnStatus => statuses.includes(value as ReturnStatus)))].slice(0, 100);
  const creatorId = [...new Set(params.getAll('creatorId').filter(returnUuid))].slice(0, 100);
  const receiverId = [...new Set(params.getAll('receiverId').filter(returnUuid))].slice(0, 100);
  const filters: ReturnFilters = {
    ...(get('q') ? { q: trimReturnSearch(get('q')) } : {}),
    ...(get('source') ? { source: trimReturnSearch(get('source')) } : {}),
    ...(get('note') ? { note: trimReturnSearch(get('note')) } : {}),
    ...(get('product') ? { product: trimReturnSearch(get('product')) } : {}),
    ...(get('supplier') ? { supplier: trimReturnSearch(get('supplier')) } : {}),
    ...(get('lineNote') ? { lineNote: trimReturnSearch(get('lineNote')) } : {}),
    ...(status.length ? { status } : {}),
    ...(get('from') ? { from: get('from') } : {}), ...(get('to') ? { to: get('to') } : {}),
    ...(creatorId.length ? { creatorId } : {}),
    ...(receiverId.length ? { receiverId } : {}),
    ...(get('starred') === '1' ? { starred: '1' } : {}),
  };
  const typing = trimReturnSearch(quick) !== get('q');
  const data = useQuery({
    queryKey: [...returnQueries(access.accountId), filters, page, size],
    queryFn: ({ signal }) => purchaseReturns.list({ ...filters, page, pageSize: size }, signal),
  });
  const prefs = useQuery({ queryKey: columnKey(access), queryFn: ({ signal }) => purchaseReturns.columns(signal) });
  const enabledColumns = prefs.data?.columns.filter(column => access.admin || column !== 'totalMinor');
  const columns = enabledColumns?.length ? enabledColumns : defaultReturnColumns;
  const toggle = columns.includes('code') ? 'code' : columns[0];
  const favorites = useMutation({
    mutationFn: ({ id, starred }: { id: string; starred: boolean }) => purchaseReturns.star(id, starred),
    onSuccess: () => void client.invalidateQueries({ queryKey: returnQueries(access.accountId) }),
  });
  function refresh() {
    void client.invalidateQueries({ queryKey: returnQueries(access.accountId) });
    if (open) void client.invalidateQueries({ queryKey: returnDetailKey(access.accountId, open) });
    for (const name of ['receipt-directory', 'receipt-directory-detail', 'purchase-return-sources', 'supplier-purchase-return-history',
      'supplier-receipt-history', 'supplier-directory', 'ledger', 'products', 'cashbook']) void client.invalidateQueries({ queryKey: [name] });
  }
  useEffect(() => {
    if (!typing) return;
    const timer = window.setTimeout(() => {
      quickTimer.current = undefined;
      setSelected(new Set());
      setParams(old => {
        const next = new URLSearchParams(old);
        const q = trimReturnSearch(quick);
        if (q) next.set('q', q); else next.delete('q');
        next.delete('return'); next.delete('page');
        return next;
      }, { replace: true });
    }, 240);
    quickTimer.current = timer;
    return () => { window.clearTimeout(timer); if (quickTimer.current === timer) quickTimer.current = undefined; };
  }, [quick, typing, setParams]);
  function apply(values: Record<string, string | string[]>, reset = true) {
    // Submitting advanced search includes the current q; a pending quick-search
    // timer must not navigate from an older URL and discard those five fields.
    if (Object.hasOwn(values, 'q') && quickTimer.current !== undefined) {
      window.clearTimeout(quickTimer.current); quickTimer.current = undefined;
    }
    if (reset) setSelected(new Set());
    setParams(old => {
      const next = new URLSearchParams(old);
      if (reset) { next.delete('return'); next.delete('page'); }
      for (const [key, text] of Object.entries(values)) {
        next.delete(key);
        if (Array.isArray(text)) {
          for (const item of text) next.append(key, item);
        } else if (text) next.set(key, text);
      }
      return next;
    }, { replace: true });
  }
  const rows = typing || data.error ? [] : data.data?.items ?? [];
  const total = data.data?.total ?? 0;
  const filtered = Object.keys(filters).length > 0;
  const allMarked = rows.length > 0 && rows.every(row => selected.has(row.id));
  const someMarked = rows.some(row => selected.has(row.id));
  function mark(ids: string[], checked: boolean) {
    setSelected(previous => {
      const next = new Set(previous);
      for (const id of ids) {
        if (!checked) next.delete(id);
        else if (next.size < 5000) next.add(id);
      }
      return next;
    });
  }
  const advanced = (['source', 'product', 'supplier', 'note', 'lineNote'] as const).some(key => filters[key]);
  const panelFilters = [filters.status, filters.from || filters.to, filters.creatorId, filters.receiverId, filters.starred].filter(Boolean).length;
  const pages = Math.min(10000, Math.max(1, Math.ceil(total / size)));
  return <div className="work-page">
    <header className="work-bar">
      <h1>Trả hàng nhập</h1>
      <WorkFilterButton open={filtersOpen} count={panelFilters} controls={uid + '-filters'} onToggle={() => setFiltersOpen(value => !value)} />
      <WorkSearch label="Tìm theo mã phiếu trả" placeholder="Theo mã phiếu trả" value={quick} onChange={setQuick}
        fields={[{ name: 'source', label: 'Theo mã nhập hàng', value: get('source') },
          { name: 'product', label: 'Theo mã hoặc tên hàng', value: get('product') },
          { name: 'supplier', label: 'Theo mã hoặc tên nhà cung cấp', value: get('supplier') },
          { name: 'note', label: 'Theo ghi chú phiếu', value: get('note') },
          { name: 'lineNote', label: 'Theo ghi chú dòng', value: get('lineNote') }]}
        onSearch={values => apply(Object.fromEntries(Object.entries(values).map(([name, text]) => [name, trimReturnSearch(text)])))} />
      <div className="work-bar-actions">
        {access.admin && <ReturnExport ids={[...selected]} filters={filters}
          disabled={typing || data.isPending || data.isError || !prefs.isSuccess || (!total && !selected.size)} />}
        {prefs.isSuccess && <ReturnColumnEditor columns={columns} admin={access.admin} onSaved={saved => client.setQueryData(columnKey(access), saved)} />}
        {prefs.isError && <button className="button secondary" type="button" onClick={() => void prefs.refetch()}>Tải lại cấu hình cột</button>}
        {access.admin && <PurchaseSettingsLink />}
        {access.canCreate && <Link className="button" to={newPurchaseReturnPath}><ListToolbarIcon name="plus" /> Lập phiếu trả</Link>}
      </div>
    </header>
    {open && !rows.some(row => row.id === open) && !typing && <div className="work-external">
      <ReturnDetails id={open} access={access} sectionId={uid + open} refresh={refresh} />
    </div>}
    <div className="work-body">
      <aside className="work-filter" id={uid + '-filters'} hidden={!filtersOpen} aria-label="Bộ lọc trả hàng nhập">
        <CheckList label="Trạng thái" options={Object.entries(returnStatus).map(([id, label]) => ({ id, label }))} value={status} onChange={value => apply({ status: value })} />
        <div className="work-filter-group">
          <label className="field">Ngày trả từ<input aria-label="Ngày trả từ" type="date" max={get('to') || undefined}
            value={get('from')} onChange={event => apply({ from: event.target.value })} /></label>
          <label className="field">Ngày trả đến<input aria-label="Ngày trả đến" type="date" min={get('from') || undefined}
            value={get('to')} onChange={event => apply({ to: event.target.value })} /></label>
        </div>
        <CheckList label="Người tạo" options={(data.data?.people?.creators ?? []).map(person => ({ id: person.id, label: person.name + (person.active === false ? ' (Ngừng hoạt động)' : '') }))} value={creatorId} onChange={value => apply({ creatorId: value })} />
        <CheckList label="Người trả" options={(data.data?.people?.receivers ?? []).map(person => ({ id: person.id, label: person.name + (person.active === false ? ' (Ngừng hoạt động)' : '') }))} value={receiverId} onChange={value => apply({ receiverId: value })} />
        <label className="work-choice"><input type="checkbox" checked={filters.starred === '1'}
          onChange={event => apply({ starred: event.target.checked ? '1' : '' })} /> Chỉ phiếu đánh dấu</label>
        {filtered && <button type="button" className="button secondary" onClick={() => {
          setSelected(new Set()); setQuick(''); setParams({}, { replace: true });
        }}>Xóa bộ lọc</button>}
      </aside>
      <section className="work-frame" aria-label="Danh sách phiếu trả">
        {selected.size > 0 && <div className="work-notice" data-tone="selected"><span role="status">Đã chọn {selected.size} phiếu</span>
          <button type="button" className="button secondary" onClick={() => setSelected(new Set())}>Bỏ chọn tất cả</button></div>}
        {advanced && <div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={() => apply({ source: '', product: '', supplier: '', note: '', lineNote: '' })}>Bỏ tìm nâng cao</button></div>}
        {favorites.error && <p role="alert" className="work-notice" data-tone="error">{favorites.error.message}</p>}
        {typing || data.isPending ? <p className="work-state" role="status">Đang tải danh sách…</p>
          : data.error ? <WorkRetry onRetry={() => void data.refetch()}>{data.error.message}</WorkRetry> : <>
            <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu trả">
              <table className="work-table" data-cards=""><thead><tr>
                {access.admin && <th scope="col" className="work-check"><input type="checkbox" checked={allMarked} disabled={!rows.length} aria-label="Chọn các phiếu trên trang"
                  ref={node => { if (node) node.indeterminate = someMarked && !allMarked; }}
                  onChange={() => mark(rows.map(row => row.id), !allMarked)} /></th>}
                <th scope="col" className="work-star"><span className="sr-only">Sao</span></th>
                {columns.map(column => <th scope="col" key={column} className={columnClass(column)}>{returnColumnLabels[column]}</th>)}
              </tr></thead><tbody>{rows.map(row => <Fragment key={row.id}>
                <tr data-open={open === row.id || undefined}>
                  {access.admin && <td className="work-check"><input type="checkbox" aria-label={'Chọn ' + row.code}
                    checked={selected.has(row.id)} disabled={!selected.has(row.id) && selected.size >= 5000}
                    onChange={event => mark([row.id], event.target.checked)} /></td>}
                  <td className="work-star"><button type="button" aria-pressed={row.starred}
                    aria-label={(row.starred ? 'Bỏ đánh dấu ' : 'Đánh dấu ') + row.code}
                    disabled={favorites.isPending} onClick={() => favorites.mutate({ id: row.id, starred: !row.starred })}>{row.starred ? '★' : '☆'}</button></td>
                  {columns.map(column => column === toggle ? <th key={column} scope="row" className={columnClass(column)}>
                    <button type="button" className="work-row-button"
                      aria-label={column === 'code' ? undefined : 'Xem ' + row.code} aria-expanded={open === row.id}
                      aria-controls={open === row.id ? uid + row.id : undefined}
                      onClick={() => apply({ return: open === row.id ? '' : row.id }, false)}>{value(row, column)}</button>
                  </th> : <td key={column} className={columnClass(column)} data-label={returnColumnLabels[column]}>{value(row, column)}</td>)}
                </tr>
                {open === row.id && <tr><td className="work-detail-cell" colSpan={columns.length + Number(access.admin) + 1}>
                  <ReturnDetails id={row.id} access={access} sectionId={uid + row.id} refresh={refresh} />
                </td></tr>}
              </Fragment>)}</tbody></table>
              {!rows.length && <div className="work-state">{page > pages ? <><p>Trang này không còn phiếu.</p>
                <button type="button" className="button secondary" onClick={() => apply({ page: String(pages), return: '' }, false)}>Về trang cuối</button></>
                : <p>{filtered ? 'Không tìm thấy phiếu trả phù hợp.' : 'Chưa có phiếu trả hàng nhập.'}</p>}</div>}
            </div>
            <ListPagination label="Phân trang phiếu trả" itemLabel="phiếu" page={Math.min(page, pages)} pageCount={pages}
              pageSize={size} pageSizes={returnPageSizes} total={total}
              onPage={next => apply({ page: String(next), return: '' }, false)}
              onPageSize={next => apply({ pageSize: String(next), page: '', return: '' }, false)} />
          </>}
      </section>
    </div>
  </div>;
}
