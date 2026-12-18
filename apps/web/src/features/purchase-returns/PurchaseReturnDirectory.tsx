import { Fragment, useEffect, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PurchaseSettingsLink } from '../purchase-settings/purchase-settings-link.js';
import { ReceiptRetry } from '../receiving/ReceiptDirectory.js';
import { receiptMoney, receiptPath } from '../receiving/receipt-workspace.js';
import { CompleteReturn, defaultReturnColumns, PrintReturn, ReturnColumnEditor, returnColumnLabels, ReturnExport, ReturnNoteOrCancel } from './PurchaseReturnActions.js';
import { editPurchaseReturnPath, formatReturnDate, isUncertainReturn, newPurchaseReturnPath, purchaseReturns, returnPageSizes, returnStatus, returnUuid,
  type ReturnAccess, type ReturnColumn, type ReturnFilters, type ReturnRow, type ReturnStatus } from './purchase-return.js';
import '../receiving/receipt-workspace.css';
import './purchase-return.css';

const statuses: ReturnStatus[] = ['DRAFT', 'RETURNED', 'CANCELLED'];
export const trimReturnSearch = (text: string) => text.normalize('NFC').trim().slice(0, 100);
function Status({ status }: { status: ReturnStatus }) {
  return <span className="receipt-status" data-status={status === 'RETURNED' ? 'COMPLETED' : status}>{returnStatus[status]}</span>;
}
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
  return <section className="receipt-inline" aria-label="Chi tiết phiếu trả" id={sectionId}>
    {detail.error && <ReceiptRetry error={detail.error} onRetry={() => void detail.refetch()} />}
    {row ? <>
      <div className="receipt-inline-heading"><h2>{row.code}</h2><Status status={row.status} /></div>
      <dl className="receipt-metadata">
        <div><dt>Phiếu nhập gốc</dt><dd><Link className="text-link" to={receiptPath + '?' + idString('receipt', row.receiptId)}>{row.receiptCode}</Link></dd></div>
        <div><dt>Nhà cung cấp</dt><dd>{access.canViewSupplier && row.supplierId ?
          <Link className="text-link" to={'/purchase/suppliers?' + idString('profile', row.supplierId)}>{row.supplier}</Link> : row.supplier}</dd></div>
        <div><dt>Người tạo</dt><dd>{row.createdByName || '—'}</dd></div>
        {row.returnedByName && <div><dt>Người trả</dt><dd>{row.returnedByName}</dd></div>}
        <div><dt>Ngày ghi nhận</dt><dd>{formatReturnDate(row.completedAt)}</dd></div>
        {access.admin && row.status === 'RETURNED' && <div><dt>Giá trị trả hàng</dt><dd>{receiptMoney(row.totalMinor)}</dd></div>}
        <div><dt>Ghi chú</dt><dd>{row.note || '—'}</dd></div>
        {row.cancelReason && <div><dt>Lý do hủy</dt><dd>{row.cancelReason}</dd></div>}
      </dl>
      {row.lines.length === 0 ? <p>Không có dòng hàng để hiển thị.</p> : <div className="table-scroll" role="region" aria-label="Dòng hàng trả" tabIndex={0}>
        <table className="data-table receipt-lines-table">
          <thead><tr><th scope="col">SKU</th><th scope="col">Tên hàng</th><th scope="col">ĐVT gốc</th><th scope="col">Lượng trả</th>
            <th scope="col">Lượng cơ bản</th><th scope="col">Ghi chú dòng</th>{access.admin && <th scope="col">Giá trị trả</th>}</tr></thead>
          <tbody>{row.lines.map(line => <tr key={line.id}>
            <td>{access.canViewProduct && line.productId && line.currentSku
              ? <Link className="text-link" to={'/products?' + new URLSearchParams({ q: line.currentSku, inspect: line.productId })}>{line.sku}</Link> : line.sku}</td>
            <td>{line.name}</td><td>{line.unitName || '—'}</td><td>{line.quantity}</td><td>{line.quantityBase}</td>
            <td>{line.note || '—'}</td>{access.admin && <td>{receiptMoney(line.netMinor)}</td>}
          </tr>)}</tbody>
        </table>
      </div>}
      {row.status === 'RETURNED' && <p className="receipt-caption">Phiếu trả không tự lập phiếu thu; chỉ ghi nhận tiền khi nhà cung cấp thực trả.</p>}
      <div className="receipt-actions">
        {row.canEdit && access.canCreate && <Link className="button secondary" to={editPurchaseReturnPath(row.id)}>Sửa phiếu tạm</Link>}
        {row.canCancel && <ReturnNoteOrCancel row={row} mode="cancel" onDone={refresh} />}
        {row.status !== 'CANCELLED' && access.canCreate && <Link className="button secondary"
          to={newPurchaseReturnPath + '?' + idString('copy', row.id)}>Sao chép thành nháp</Link>}
        {row.canEditNote && <ReturnNoteOrCancel row={row} mode="note" onDone={refresh} />}
        {row.canComplete && access.canComplete && <CompleteReturn row={row} key={row.version} onDone={refresh} />}
        {row.status === 'RETURNED' && access.canPrint && (row.documentStatus === 'READY'
          ? <a className="button secondary" href={'/api/v1/purchase-returns/' + encodeURIComponent(row.id) + '/pdf'}
            target="_blank" rel="noreferrer">Mở PDF</a>
          : row.documentStatus === 'PENDING' ? <span role="status">Đang tạo PDF…</span>
            : row.documentStatus === 'FAILED' ? <span role="status">Không tạo được PDF.</span>
              : <PrintReturn row={row} admin={access.admin} />)}
      </div>
    </> : !detail.error && <p role="status">Đang tải phiếu trả…</p>}
  </section>;
}

export function PurchaseReturnDirectory(access: ReturnAccess) {
  const [params, setParams] = useSearchParams();
  const [quick, setQuick] = useState(params.get('q') ?? '');
  const [advanced, setAdvanced] = useState(false);
  const client = useQueryClient();
  const uid = useId();
  const [selected, setSelected] = useState(new Set<string>());
  const page = Math.min(10000, Math.max(1, Math.trunc(Number(params.get('page')) || 1)));
  const size = returnPageSizes.find(candidate => candidate === Number(params.get('pageSize'))) ?? 20;
  const detailId = params.get('return');
  const get = (name: string) => params.get(name) ?? '';
  const open = returnUuid(detailId) ? detailId : '';
  const status = get('status') as ReturnStatus;
  const creatorId = params.get('creatorId');
  const receiverId = params.get('receiverId');
  const filters: ReturnFilters = {
    ...(get('q') ? { q: trimReturnSearch(get('q')) } : {}),
    ...(get('source') ? { source: trimReturnSearch(get('source')) } : {}),
    ...(get('note') ? { note: trimReturnSearch(get('note')) } : {}),
    ...(get('product') ? { product: trimReturnSearch(get('product')) } : {}),
    ...(get('supplier') ? { supplier: trimReturnSearch(get('supplier')) } : {}),
    ...(get('lineNote') ? { lineNote: trimReturnSearch(get('lineNote')) } : {}),
    ...(statuses.includes(status) ? { status } : {}),
    ...(get('from') ? { from: get('from') } : {}), ...(get('to') ? { to: get('to') } : {}),
    ...(returnUuid(creatorId) ? { creatorId } : {}),
    ...(returnUuid(receiverId) ? { receiverId } : {}),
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
      setSelected(new Set());
      setParams(old => {
        const next = new URLSearchParams(old);
        const q = trimReturnSearch(quick);
        if (q) next.set('q', q); else next.delete('q');
        next.delete('return'); next.delete('page');
        return next;
      }, { replace: true });
    }, 240);
    return () => window.clearTimeout(timer);
  }, [quick, typing, setParams]);
  function apply(values: Record<string, string>, reset = true) {
    if (reset) setSelected(new Set());
    setParams(old => {
      const next = new URLSearchParams(old);
      if (reset) { next.delete('return'); next.delete('page'); }
      for (const [key, text] of Object.entries(values)) if (text) next.set(key, text); else next.delete(key);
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
  return <div className="receipt-workspace purchase-return">
    <header className="receipt-page-heading"><div><p>Mua hàng</p><h1>Trả hàng nhập</h1></div>
      {access.canCreate && <Link className="button" to={newPurchaseReturnPath}>Lập phiếu trả hàng nhập</Link>}
    </header>
    <div className="receipt-directory-layout">
      <aside className="card receipt-filters" aria-label="Bộ lọc trả hàng nhập">
        <h2>Bộ lọc</h2>
        <label className="field">Trạng thái<select aria-label="Trạng thái" value={status} onChange={event => apply({ status: event.target.value })}>
          <option value="">Tất cả</option>{statuses.map(option => <option key={option} value={option}>{returnStatus[option]}</option>)}
        </select></label>
        <label className="field">Ngày trả từ<input aria-label="Ngày trả từ" type="date" max={get('to') || undefined}
          value={get('from')} onChange={event => apply({ from: event.target.value })} /></label>
        <label className="field">Ngày trả đến<input aria-label="Ngày trả đến" type="date" min={get('from') || undefined}
          value={get('to')} onChange={event => apply({ to: event.target.value })} /></label>
        {(data.data?.people?.creators.length ?? 0) > 0 && <label className="field">Người tạo
          <select aria-label="Người tạo" value={get('creatorId')} onChange={event => apply({ creatorId: event.target.value })}>
            <option value="">Tất cả</option>{data.data?.people?.creators.map(person => <option key={person.id} value={person.id}>{person.name}{person.active === false ? ' (Ngừng hoạt động)' : ''}</option>)}
          </select>
        </label>}
        {(data.data?.people?.receivers?.length ?? 0) > 0 && <label className="field">Người trả
          <select aria-label="Người trả" value={get('receiverId')} onChange={event => apply({ receiverId: event.target.value })}>
            <option value="">Tất cả</option>{data.data?.people?.receivers?.map(person => <option key={person.id} value={person.id}>
              {person.name}{person.active === false ? ' (Ngừng hoạt động)' : ''}</option>)}
          </select>
        </label>}
        <label className="receipt-choice"><input type="checkbox" checked={filters.starred === '1'}
          onChange={event => apply({ starred: event.target.checked ? '1' : '' })} /> Chỉ phiếu đánh dấu</label>
        {filtered && <button type="button" className="button secondary" onClick={() => {
          setSelected(new Set()); setQuick(''); setParams({}, { replace: true });
        }}>Xóa bộ lọc</button>}
      </aside>

      <section className="card receipt-results" aria-label="Danh sách phiếu trả">
        <form className="receipt-search" onSubmit={event => {
          event.preventDefault();
          const terms: Record<string, string> = {};
          for (const [key, term] of new FormData(event.currentTarget)) terms[key] = trimReturnSearch(String(term));
          apply(terms);
        }}>
          <label className="field">Tìm theo mã phiếu trả
            <input type="search" aria-label="Tìm theo mã phiếu trả" name="q" value={quick} maxLength={100} onChange={event => setQuick(event.target.value)} />
          </label>
          <button type="button" className="button secondary" aria-expanded={advanced} aria-controls={uid + '-advanced'}
            onClick={() => setAdvanced(value => !value)}>Tìm nâng cao</button>
          <div id={uid + '-advanced'} className="receipt-advanced" hidden={!advanced}>
            {([['source', 'Theo mã nhập hàng'], ['product', 'Theo mã hoặc tên hàng'], ['supplier', 'Theo mã hoặc tên nhà cung cấp'],
              ['note', 'Theo ghi chú phiếu'], ['lineNote', 'Theo ghi chú dòng']] as const).map(([key, label]) =>
              <label className="field" key={key + get(key)}>{label}<input name={key} defaultValue={get(key)} maxLength={100} /></label>)}
            <button type="submit" className="button">Tìm kiếm</button>
          </div>
        </form>
        {!advanced && (filters.source || filters.product || filters.supplier || filters.note || filters.lineNote) &&
          <p className="receipt-caption">Đang áp dụng điều kiện tìm nâng cao.</p>}
        <div className="receipt-actions">
          {access.admin && <PurchaseSettingsLink />}
          {prefs.isSuccess && <ReturnColumnEditor columns={columns} admin={access.admin} onSaved={saved => client.setQueryData(columnKey(access), saved)} />}
          {prefs.isError && <button className="button secondary" type="button" onClick={() => void prefs.refetch()}>Tải lại cấu hình cột</button>}
          {access.admin && <ReturnExport ids={[...selected]} filters={filters}
            disabled={typing || data.isPending || data.isError || !prefs.isSuccess || (!total && !selected.size)} />}
          {selected.size > 0 && <><span role="status">Đã chọn {selected.size} phiếu</span>
            <button type="button" className="button secondary" onClick={() => setSelected(new Set())}>Bỏ chọn tất cả</button></>}
        </div>
        {favorites.error && <p role="alert" className="status-error">{favorites.error.message}</p>}
        {open && !rows.some(row => row.id === open) && !typing &&
          <ReturnDetails id={open} access={access} sectionId={uid + open} refresh={refresh} />}
        {typing || data.isPending ? <p role="status">Đang tải danh sách…</p>
          : data.error ? <ReceiptRetry error={data.error} onRetry={() => void data.refetch()} /> : <>
            {rows.length ? <div className="table-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu trả">
              <table className="data-table receipt-list-table"><thead><tr>
                {access.admin && <th scope="col" className="receipt-check"><input type="checkbox" checked={allMarked} aria-label="Chọn các phiếu trên trang"
                  ref={node => { if (node) node.indeterminate = someMarked && !allMarked; }}
                  onChange={() => mark(rows.map(row => row.id), !allMarked)} /></th>}
                <th scope="col">Sao</th>{columns.map(column => <th scope="col" key={column}>{returnColumnLabels[column]}</th>)}
              </tr></thead><tbody>{rows.map(row => <Fragment key={row.id}>
                <tr data-open={open === row.id || undefined}>
                  {access.admin && <td className="receipt-check"><input type="checkbox" aria-label={'Chọn ' + row.code}
                    checked={selected.has(row.id)} disabled={!selected.has(row.id) && selected.size >= 5000}
                    onChange={event => mark([row.id], event.target.checked)} /></td>}
                  <td className="receipt-star"><button type="button" aria-pressed={row.starred}
                    aria-label={(row.starred ? 'Bỏ đánh dấu ' : 'Đánh dấu ') + row.code}
                    disabled={favorites.isPending} onClick={() => favorites.mutate({ id: row.id, starred: !row.starred })}>{row.starred ? '★' : '☆'}</button></td>
                  {columns.map(column => column === toggle ? <th key={column} scope="row">
                    <button type="button" className="receipt-inline-toggle"
                      aria-label={column === 'code' ? undefined : 'Xem ' + row.code} aria-expanded={open === row.id}
                      aria-controls={open === row.id ? uid + row.id : undefined}
                      onClick={() => apply({ return: open === row.id ? '' : row.id }, false)}>{value(row, column)}</button>
                  </th> : <td key={column}>{value(row, column)}</td>)}
                </tr>
                {open === row.id && <tr><td className="receipt-detail-cell" colSpan={columns.length + Number(access.admin) + 1}>
                  <ReturnDetails id={row.id} access={access} sectionId={uid + row.id} refresh={refresh} />
                </td></tr>}
              </Fragment>)}</tbody></table>
            </div> : <p>{filtered ? 'Không tìm thấy phiếu trả phù hợp.' : page > 1 ? 'Trang này không còn phiếu.' : 'Chưa có phiếu trả hàng nhập.'}</p>}
            <footer className="receipt-pagination"><span>{total} phiếu · Trang {page}</span><div className="receipt-actions">
              <label>Số dòng mỗi trang <select aria-label="Số dòng mỗi trang" value={size}
                onChange={event => apply({ pageSize: event.target.value, page: '', return: '' }, false)}>
                {returnPageSizes.map(choice => <option key={choice} value={choice}>{choice}</option>)}
              </select></label>
              <button type="button" className="button secondary" disabled={page <= 1}
                onClick={() => apply({ page: String(page - 1), return: '' }, false)}>Trang trước</button>
              <button type="button" className="button secondary" disabled={page >= Math.min(10000, Math.ceil(total / size))}
                onClick={() => apply({ page: String(page + 1), return: '' }, false)}>Trang sau</button>
            </div></footer>
          </>}
      </section>
    </div>
  </div>;
}
