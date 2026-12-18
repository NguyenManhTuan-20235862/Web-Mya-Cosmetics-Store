import { formatVndDecimal } from '../../shared/vnd-format.js';
import { Fragment, useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ReceiptChangeDialog, ReceiptColumnsControl, ReceiptComplete, ReceiptExport, receiptColumns, receiptDefaultColumns } from './ReceiptActions.js';
import { isReceiptId, receiptApi, receiptDateTime, receiptMoney, receiptPath, receiptPageSizes, receiptStatus, workspaceEditPath, workspaceNewPath,
  type ReceiptColumn, type ReceiptDetail, type ReceiptFilters, type ReceiptRow, type ReceiptStatus } from './receipt-workspace.js';
import { PurchaseSettingsLink } from '../purchase-settings/purchase-settings-link.js';
import { newPurchaseReturnPath } from '../purchase-returns/purchase-return.js';
import './receipt-workspace.css';

export type ReceiptAccess = {
  accountId: string; admin: boolean; canCreate: boolean; canComplete: boolean; canPrint: boolean;
  canStartPurchaseReturn: boolean; canSelectSupplier: boolean; canViewProducts: boolean; canCreateProduct: boolean; canEditPrice: boolean;
};
const statuses: ReceiptStatus[] = ['DRAFT', 'COMPLETED', 'CANCELLED'];
const searchText = (input: string) => input.normalize('NFC').trim().slice(0, 100);
const dateText = (time: string | null) => time ? receiptDateTime.format(new Date(time)) : '—';

export function ReceiptRetry({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return <div className="receipt-state"><p className="status-error" role="alert">{error.message}</p>
    <button type="button" className="button secondary" onClick={onRetry}>Thử lại</button></div>;
}

function ReceiptPrint({ row }: { row: ReceiptRow }) {
  if (row.documentStatus === 'READY' && row.documentId) return <a className="text-link" target="_blank" rel="noreferrer"
    href={'/api/v1/documents/' + encodeURIComponent(row.documentId) + '/pdf'}>Mở PDF</a>;
  if (row.documentStatus === 'PENDING') return <span role="status">Đang tạo PDF…</span>;
  if (row.documentStatus === 'FAILED') return <span className="status-error">Tạo PDF thất bại</span>;
  return null;
}
function Info({ title, children }: { title: string; children: ReactNode }) {
  return <div><dt>{title}</dt><dd>{children}</dd></div>;
}

function ReceiptDetails({ id, sectionId, access, listSearch, refresh }: {
  id: string; sectionId: string; access: ReceiptAccess; listSearch: string; refresh: () => void;
}) {
  const [words, setWords] = useState('');
  const match = searchText(words).toLocaleLowerCase('vi');
  const detail = useQuery({
    queryKey: ['receipt-directory-detail', access.accountId, id],
    queryFn: ({ signal }) => receiptApi.read(id, signal),
    refetchInterval: query => query.state.data?.documentStatus === 'PENDING' ? 2000 : false,
  });
  const row = detail.data;
  function copyLink(receipt: ReceiptDetail) {
    const params = new URLSearchParams({ copy: receipt.id });
    if (listSearch) params.set('fromList', listSearch);
    return workspaceNewPath + '?' + params;
  }
  return <section aria-label="Chi tiết phiếu nhập" className="receipt-inline" id={sectionId}>
    {detail.isError ? <ReceiptRetry error={detail.error} onRetry={() => void detail.refetch()} /> : !row ?
      <p role="status">Đang tải chi tiết phiếu nhập…</p> : <>
        <div className="receipt-inline-heading"><h2>{row.code}</h2><span className="receipt-status" data-status={row.status}>{receiptStatus[row.status]}</span></div>
        <dl className="receipt-metadata">
          <Info title="Nhà cung cấp">{access.canSelectSupplier && row.supplierId
            ? <Link to={'/purchase/suppliers?profile=' + encodeURIComponent(row.supplierId)} className="text-link">{row.supplier ?? 'Xem nhà cung cấp'}</Link>
            : row.supplier || 'Chưa chọn'}</Info>
          <Info title="Người lập">{row.createdByName || '—'}</Info>
          <Info title="Người nhập">{row.receiverName || '—'}</Info>
          <Info title="Ngày tạo">{dateText(row.createdAt)}</Info>
          <Info title="Ngày ghi nhận">{dateText(row.completedAt)}</Info>
            {access.admin && <>
            <Info title="Cần trả NCC">{receiptMoney(row.totalMinor)}</Info>
            {row.merchandiseMinor != null && <Info title="Tiền hàng">{receiptMoney(row.merchandiseMinor)}</Info>}
            {row.discountMinor != null && <Info title="Giảm toàn phiếu">{receiptMoney(row.discountMinor)}</Info>}
            {row.paidMinor != null && <Info title="Tiền đã trả">{receiptMoney(row.paidMinor)}</Info>}
            {row.cashVoucherCode && <Info title="Phiếu chi liên kết">{row.cashVoucherCode}</Info>}
          </>}
          <Info title="Ghi chú">{row.note || '—'}</Info>
          {row.cancelReason && <Info title="Lý do hủy">{row.cancelReason}</Info>}
        </dl>
        <label className="field receipt-inline-search">Lọc dòng theo mã hoặc tên<input type="search" maxLength={100}
          value={words} onChange={event => setWords(event.target.value)} /></label>
        <div className="table-scroll" role="region" tabIndex={0} aria-label="Dòng hàng trong phiếu">
          <table className="data-table receipt-lines-table">
            <thead><tr><th scope="col">Mã SKU</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th>
              <th scope="col">Số lượng</th>{access.admin && <><th scope="col">Đơn giá</th><th scope="col">Thành tiền</th></>}
              <th scope="col">Ghi chú dòng</th></tr></thead>
            <tbody>{row.lines.filter(line => !match || [line.sku, line.name].some(value => value.toLocaleLowerCase('vi').includes(match))).map(line =>
              <tr key={line.id}><td>{access.canViewProducts && line.productId && line.currentSku ?
                <Link className="text-link" to={'/products?' + new URLSearchParams({ q: line.currentSku, inspect: line.productId })}>{line.sku}</Link> : line.sku}</td>
                <td>{line.name}</td><td>{line.unitName || '—'}</td><td>{line.quantity}</td>
                {access.admin && <><td>{formatVndDecimal(line.unitPriceMinor)}</td><td>{receiptMoney(line.lineTotalMinor)}</td></>}
                <td>{line.note || '—'}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="receipt-actions">
          {row.canEdit && <Link to={workspaceEditPath(row.id) + (listSearch ? '?fromList=' + encodeURIComponent(listSearch) : '')} className="button secondary">Sửa phiếu tạm</Link>}
          {row.canCancel && <ReceiptChangeDialog row={row} kind="cancel" onSaved={refresh} />}
          {row.canEditNote && <ReceiptChangeDialog row={row} kind="note" onSaved={refresh} />}
          {access.canCreate && row.status !== 'CANCELLED' && <Link className="button secondary" to={copyLink(row)}>Sao chép thành nháp</Link>}
          {access.canComplete && row.canComplete && <ReceiptComplete key={row.version} row={row} onDone={refresh} />}
          {access.canStartPurchaseReturn && row.workspace && row.status === 'COMPLETED' && row.supplierId &&
            <Link className="button secondary" to={newPurchaseReturnPath + '?' + new URLSearchParams({ receipt: row.id })}>Trả hàng từ phiếu này</Link>}
          {access.canPrint && <ReceiptPrint row={row} />}
        </div>
      </>}
  </section>;
}

function cell(row: ReceiptRow, column: ReceiptColumn) {
  switch (column) {
    case 'createdAt':
    case 'completedAt': return dateText(row[column]);
    case 'totalMinor': return receiptMoney(row.totalMinor);
    case 'status': return <span className="receipt-status" data-status={row.status}>{receiptStatus[row.status]}</span>;
    default: return row[column] ?? '—';
  }
}

export function ReceiptDirectory(access: ReceiptAccess) {
  const [params, setParams] = useSearchParams();
  const cache = useQueryClient();
  const section = useId();
  const rawPage = Number(params.get('page') ?? 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 10000 ? rawPage : 1;
  const size = Number(params.get('pageSize') ?? 20);
  const pageSize = receiptPageSizes.find(candidate => candidate === size) ?? 20;
  const get = (key: string) => params.get(key) ?? '';
  const quick = get('q');
  const status = get('status') as ReceiptStatus;
  const focused = params.get('receipt');
  const openReceipt = isReceiptId(focused) ? focused : '';
  const filters: ReceiptFilters = {
    ...(quick ? { q: searchText(quick) } : {}), ...(statuses.includes(status) ? { status } : {}),
    ...(get('product') ? { product: searchText(get('product')) } : {}),
    ...(get('supplier') ? { supplier: searchText(get('supplier')) } : {}),
    ...(get('note') ? { note: searchText(get('note')) } : {}),
    ...(get('lineNote') ? { lineNote: searchText(get('lineNote')) } : {}),
    ...(get('from') ? { from: get('from') } : {}), ...(get('to') ? { to: get('to') } : {}),
    ...(isReceiptId(get('creatorId')) ? { creatorId: get('creatorId') } : {}),
    ...(isReceiptId(get('receiverId')) ? { receiverId: get('receiverId') } : {}),
    ...(get('starred') === '1' ? { starred: '1' } : {}),
  };
  const query = { ...filters, page, pageSize };
  const scope = JSON.stringify([access.accountId, filters]);
  const [selection, setSelection] = useState<{ scope: string; ids: Set<string> }>({ scope, ids: new Set() });
  const marked = selection.scope === scope ? selection.ids : new Set<string>();
  const [draftQuick, setDraftQuick] = useState(quick);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const quickPending = searchText(draftQuick) !== quick;
  const listKey = ['receipt-directory', access.accountId] as const;
  const preferenceKey = ['receipt-columns', access.accountId, access.admin] as const;
  const list = useQuery({
    queryKey: [...listKey, query], queryFn: ({ signal }) => receiptApi.list(query, signal),
    refetchInterval: current => current.state.data?.items.some(row => row.documentStatus === 'PENDING') ? 2000 : false,
  });
  const prefs = useQuery({ queryKey: preferenceKey, queryFn: ({ signal }) => receiptApi.columns(signal) });
  const allowed = prefs.data?.columns.filter(column => access.admin || column !== 'totalMinor');
  const columns = allowed?.length ? allowed : receiptDefaultColumns(access.admin);
  const toggleKey = columns.includes('code') ? 'code' : columns[0];
  const favorite = useMutation({
    mutationFn: ({ id, starred }: { id: string; starred: boolean }) => receiptApi.star(id, starred),
    onSuccess: () => void cache.invalidateQueries({ queryKey: listKey }),
  });

  useEffect(() => {
    if (!quickPending) return;
    const timer = window.setTimeout(() => {
      setSelection({ scope: '', ids: new Set() });
      setParams(previous => {
      const next = new URLSearchParams(previous);
      if (searchText(draftQuick)) next.set('q', searchText(draftQuick)); else next.delete('q');
      next.delete('receipt'); next.delete('page');
      return next;
      }, { replace: true });
    }, 230);
    return () => window.clearTimeout(timer);
  }, [quickPending, draftQuick, setParams]);
  function apply(values: Record<string, string>, resetPage = true) {
    if (resetPage) setSelection({ scope: '', ids: new Set() });
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) if (value) next.set(key, value); else next.delete(key);
      if (resetPage) { next.delete('page'); next.delete('receipt'); }
      return next;
    }, { replace: true });
  }
  function goTo(id: string) { apply({ receipt: id === openReceipt ? '' : id }, false); }
  function refresh() {
    for (const key of [listKey, ['receipt-directory-detail', access.accountId], ['receipts'], ['products'], ['ledger'],
      ['supplier-receipt-history'], ['cashbook']]) void cache.invalidateQueries({ queryKey: key });
  }
  const rows = !list.isError && !quickPending ? list.data?.items ?? [] : [];
  const total = list.data?.total ?? 0;
  const allSelected = rows.length > 0 && rows.every(row => marked.has(row.id));
  const someSelected = rows.some(row => marked.has(row.id));
  function editSelection(ids: string[], checked: boolean) {
    setSelection(previous => {
      const next = new Set(previous.scope === scope ? previous.ids : []);
      for (const id of ids) {
        if (checked) { if (next.size < 5000) next.add(id); } else next.delete(id);
      }
      return { scope, ids: next };
    });
  }
  const returnParams = new URLSearchParams(params);
  returnParams.delete('receipt');
  const listSearch = returnParams.toString();
  const filterActive = Object.keys(filters).length > 0;
  const settingsId = section + '-advanced';
  return <div className="receipt-workspace">
    <header className="receipt-page-heading"><div><p>Mua hàng</p><h1>Nhập hàng</h1></div>
      {access.canCreate && <Link className="button" to={workspaceNewPath + (listSearch ? '?fromList=' + encodeURIComponent(listSearch) : '')}>Lập phiếu nhập</Link>}
    </header>
    <div className="receipt-directory-layout">
      <aside className="card receipt-filters" aria-label="Bộ lọc phiếu nhập">
        <h2>Bộ lọc</h2>
        <label className="field">Trạng thái<select aria-label="Trạng thái" value={status} onChange={event => apply({ status: event.target.value })}>
          <option value="">Tất cả trạng thái</option>{statuses.map(value => <option key={value} value={value}>{receiptStatus[value]}</option>)}
        </select></label>
        <label className="field">Ngày nhập từ<input aria-label="Ngày nhập từ" type="date" max={get('to') || undefined}
          value={get('from')} onChange={event => apply({ from: event.target.value })} /></label>
        <label className="field">Ngày nhập đến<input aria-label="Ngày nhập đến" type="date" min={get('from') || undefined}
          value={get('to')} onChange={event => apply({ to: event.target.value })} /></label>
        <p className="receipt-caption">Lọc ngày ghi nhận chỉ áp dụng cho phiếu đã nhập kho.</p>
        {(['creators', 'receivers'] as const).map(kind => {
          const filter = kind === 'creators' ? 'creatorId' : 'receiverId';
          const label = kind === 'creators' ? 'Người tạo' : 'Người nhập';
          const people = list.data?.people?.[kind] ?? [];
          return <label className="field" key={filter}>{label}<select aria-label={label} value={get(filter)} onChange={event => apply({ [filter]: event.target.value })}>
            <option value="">Tất cả</option>{get(filter) && !people.some(person => person.id === get(filter)) &&
              <option value={get(filter)}>Đang chọn</option>}
            {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select></label>;
        })}
        <label className="receipt-choice"><input type="checkbox" checked={filters.starred === '1'}
          onChange={event => apply({ starred: event.target.checked ? '1' : '' })} /> Chỉ phiếu đánh dấu</label>
        {filterActive && <button type="button" className="button secondary" onClick={() => {
          setDraftQuick(''); setSelection({ scope, ids: new Set() }); setParams({}, { replace: true });
        }}>Xóa bộ lọc</button>}
      </aside>

      <section className="card receipt-results" aria-label="Danh sách phiếu nhập">
        <form className="receipt-search" onSubmit={event => {
          event.preventDefault();
          const values = Object.fromEntries(new FormData(event.currentTarget).entries());
          apply(Object.fromEntries(Object.entries(values).map(([name, value]) => [name, searchText(String(value))])));
        }}>
          <label className="field">Tìm theo mã phiếu nhập<input aria-label="Tìm theo mã phiếu nhập" type="search" maxLength={100}
            name="q" value={draftQuick} onChange={event => setDraftQuick(event.target.value)} /></label>
          <button type="button" className="button secondary" aria-expanded={showAdvanced} aria-controls={settingsId}
            onClick={() => setShowAdvanced(open => !open)}>Tìm nâng cao</button>
          <div id={settingsId} hidden={!showAdvanced} className="receipt-advanced">
            {([['product', 'Theo mã hoặc tên hàng'], ['supplier', 'Theo mã hoặc tên nhà cung cấp'], ['note', 'Theo ghi chú phiếu'], ['lineNote', 'Theo ghi chú dòng']] as const)
              .map(([name, label]) => <label className="field" key={name + '::' + get(name)}>{label}<input name={name} maxLength={100} defaultValue={get(name)} /></label>)}
            <button className="button" type="submit">Tìm kiếm</button>
          </div>
        </form>
        {!showAdvanced && (filters.product || filters.supplier || filters.note || filters.lineNote) &&
          <p className="receipt-caption">Đang áp dụng điều kiện tìm nâng cao.</p>}
        <div className="receipt-actions">
          {access.admin && <PurchaseSettingsLink />}
          {prefs.isSuccess && <ReceiptColumnsControl columns={columns} admin={access.admin}
            onSaved={value => cache.setQueryData(preferenceKey, value)} />}
          {prefs.isError && <button type="button" className="button secondary" onClick={() => void prefs.refetch()}>Tải lại cấu hình cột</button>}
          {access.admin && <ReceiptExport ids={[...marked]} filters={filters}
            disabled={!prefs.isSuccess || quickPending || list.isPending || list.isError || (!marked.size && !total)} />}
          {marked.size > 0 && <><span role="status">Đã chọn {marked.size} phiếu</span><button type="button" className="button secondary"
            onClick={() => setSelection({ scope, ids: new Set() })}>Bỏ chọn tất cả</button></>}
        </div>
        {favorite.error && <p className="status-error" role="alert">{favorite.error.message}</p>}
        {openReceipt && !rows.some(row => row.id === openReceipt) && !quickPending &&
          <ReceiptDetails id={openReceipt} sectionId={section + openReceipt} access={access} listSearch={listSearch} refresh={refresh} />}
        {quickPending || list.isPending ? <p className="receipt-state" role="status">Đang tải danh sách…</p>
          : list.isError ? <ReceiptRetry error={list.error} onRetry={() => void list.refetch()} /> : <>
            {access.admin && list.data?.completedTotalMinor != null &&
              <p className="receipt-summary">Cần trả theo các phiếu đã nhập kho phù hợp bộ lọc: <strong>{receiptMoney(list.data.completedTotalMinor)}</strong></p>}
            {rows.length > 0 ? <div className="table-scroll" role="region" aria-label="Bảng phiếu nhập" tabIndex={0}>
              <table className="data-table receipt-list-table"><thead><tr>
                {access.admin && <th scope="col" className="receipt-check"><input type="checkbox" aria-label="Chọn cả trang"
                  checked={allSelected} ref={node => { if (node) node.indeterminate = someSelected && !allSelected; }}
                  onChange={() => editSelection(rows.map(row => row.id), !allSelected)} /></th>}
                <th scope="col">Sao</th>{columns.map(column => <th scope="col" key={column}>{receiptColumns[column]}</th>)}
              </tr></thead><tbody>{rows.map(row => <Fragment key={row.id}>
                <tr data-open={openReceipt === row.id || undefined}>
                  {access.admin && <td className="receipt-check"><input type="checkbox" aria-label={'Chọn ' + row.code} checked={marked.has(row.id)}
                    disabled={!marked.has(row.id) && marked.size >= 5000} onChange={event => editSelection([row.id], event.target.checked)} /></td>}
                  <td className="receipt-star"><button type="button" aria-pressed={row.starred} aria-label={(row.starred ? 'Bỏ đánh dấu ' : 'Đánh dấu ') + row.code}
                    disabled={favorite.isPending} onClick={() => favorite.mutate({ id: row.id, starred: !row.starred })}>{row.starred ? '★' : '☆'}</button></td>
                  {columns.map(column => column === toggleKey ? <th key={column} scope="row">
                    <button type="button" className="receipt-inline-toggle" aria-expanded={openReceipt === row.id}
                      aria-controls={openReceipt === row.id ? section + row.id : undefined}
                      aria-label={column === 'code' ? undefined : 'Xem phiếu ' + row.code}
                      onClick={() => goTo(row.id)}>{cell(row, column)}</button>
                  </th> : <td key={column}>{cell(row, column)}</td>)}
                </tr>
                {openReceipt === row.id && <tr><td colSpan={columns.length + (access.admin ? 2 : 1)} className="receipt-detail-cell">
                  <ReceiptDetails id={row.id} sectionId={section + row.id} access={access} listSearch={listSearch} refresh={refresh} />
                </td></tr>}
              </Fragment>)}</tbody></table>
            </div> : <p className="receipt-state">{filterActive ? 'Không tìm thấy phiếu nhập phù hợp.' :
              page > 1 ? 'Trang này không còn phiếu.' : 'Chưa có phiếu nhập.'}</p>}
            <footer className="receipt-pagination"><span>{total} phiếu · Trang {page}</span><div className="receipt-actions">
              <label>Số dòng mỗi trang <select aria-label="Số dòng mỗi trang" value={pageSize}
                onChange={event => apply({ pageSize: event.target.value, page: '', receipt: '' }, false)}>
                {receiptPageSizes.map(value => <option key={value} value={value}>{value}</option>)}
              </select></label>
              <button type="button" className="button secondary" disabled={page <= 1}
                onClick={() => apply({ page: String(page - 1), receipt: '' }, false)}>Trang trước</button>
              <button type="button" className="button secondary" disabled={page >= Math.min(10000, Math.ceil(total / pageSize))}
                onClick={() => apply({ page: String(page + 1), receipt: '' }, false)}>Trang sau</button>
            </div></footer>
          </>}
      </section>
    </div>
    {import.meta.env.DEV && access.canCreate && <Link to={receiptPath + '/legacy'} className="text-link receipt-legacy-link">Lập nhanh theo luồng cũ</Link>}
  </div>;
}
