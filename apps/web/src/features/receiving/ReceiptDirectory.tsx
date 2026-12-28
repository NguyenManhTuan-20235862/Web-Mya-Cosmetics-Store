import { CheckList } from '../../app/CheckList.js';
import { formatVndDecimal } from '../../shared/vnd-format.js';
import { Fragment, useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ReceiptChangeDialog, ReceiptColumnsControl, ReceiptComplete, ReceiptExport, receiptColumns, receiptDefaultColumns, receiptColumnAllowed, receiptMoneyColumns } from './ReceiptActions.js';
import { isReceiptId, receiptApi, receiptDateTime, receiptMoney, receiptPath, receiptPageSizes, receiptStatus, workspaceEditPath, workspaceNewPath,
  type ReceiptColumn, type ReceiptDetail, type ReceiptFilters, type ReceiptRow, type ReceiptStatus } from './receipt-workspace.js';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { PurchaseSettingsLink } from '../purchase-settings/purchase-settings-link.js';
import { newPurchaseReturnPath } from '../purchase-returns/purchase-return.js';
import './receipt-workspace.css';
import './receipt-entry.css';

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
  return <section aria-label="Chi tiết phiếu nhập" className="work-detail" id={sectionId}>
    {detail.isError ? <ReceiptRetry error={detail.error} onRetry={() => void detail.refetch()} /> : !row ?
      <p role="status">Đang tải chi tiết phiếu nhập…</p> : <>
        <div className="work-detail-head"><h2>{row.code}</h2><span className="receipt-status" data-status={row.status}>{receiptStatus[row.status]}</span></div>
        <dl className="work-facts">
          <Info title="Nhà cung cấp">{access.canSelectSupplier && row.supplierId
            ? <Link to={'/purchase/suppliers?profile=' + encodeURIComponent(row.supplierId)} className="text-link">{row.supplier ?? 'Xem nhà cung cấp'}</Link>
            : row.supplier || 'Chưa chọn'}</Info>
          <Info title="Người lập">{row.createdByName || '—'}</Info>
          <Info title="Người nhập">{row.receiverName || '—'}</Info>
          <Info title="Ngày tạo">{dateText(row.createdAt)}</Info>
          <Info title="Ngày ghi nhận">{dateText(row.completedAt)}</Info>
          {access.admin && row.cashVoucherCode && <Info title="Phiếu chi liên kết">{row.cashVoucherCode}</Info>}
          <Info title="Ghi chú">{row.note || '—'}</Info>
          {row.cancelReason && <Info title="Lý do hủy">{row.cancelReason}</Info>}
        </dl>
        {row.lines.length > 1 && <label className="field work-detail-search">Tìm hàng trong phiếu<input type="search" maxLength={100}
          value={words} onChange={event => setWords(event.target.value)} /></label>}
        <div className="work-inset" role="region" tabIndex={0} aria-label="Dòng hàng trong phiếu">
          <table className="work-table" data-cards>
            <thead><tr><th scope="col">Mã SKU</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th>
              <th scope="col" className="numeric">Số lượng</th>{access.admin && <><th scope="col" className="numeric">Đơn giá</th><th scope="col" className="numeric">Thành tiền</th></>}
              <th scope="col">Ghi chú dòng</th></tr></thead>
            <tbody>{row.lines.filter(line => !match || [line.sku, line.name].some(value => value.toLocaleLowerCase('vi').includes(match))).map(line =>
              <tr key={line.id}><td className="work-code" data-label="Mã SKU">{access.canViewProducts && line.productId && line.currentSku ?
                <Link className="text-link" to={'/products?' + new URLSearchParams({ q: line.currentSku, inspect: line.productId })}>{line.sku}</Link> : line.sku}</td>
                <td className="work-wide work-line-name">{line.name}</td><td data-label="ĐVT">{line.unitName || '—'}</td><td className="numeric" data-label="Số lượng">{line.quantity}</td>
                {access.admin && <><td className="numeric" data-label="Đơn giá">{formatVndDecimal(line.unitPriceMinor)}</td><td className="numeric" data-label="Thành tiền">{receiptMoney(line.lineTotalMinor)}</td></>}
                <td data-label="Ghi chú dòng">{line.note || '—'}</td></tr>)}</tbody>
          </table>
        </div>
        <dl className="work-totals" aria-label="Tổng toàn phiếu">
          <Info title="Số mặt hàng">{row.itemCount}</Info>
          <Info title="Tổng số lượng">{row.quantityTotal ?? row.lines.reduce((sum,line)=>sum+line.quantity,0)}</Info>
          {access.admin && <>
          {row.merchandiseMinor != null && <Info title="Tiền hàng">{receiptMoney(row.merchandiseMinor)}</Info>}
          {row.discountMinor != null && <Info title="Giảm toàn phiếu">{receiptMoney(row.discountMinor)}</Info>}
          <Info title="Cần trả NCC">{receiptMoney(row.totalMinor)}</Info>
          {row.paidMinor != null && <Info title="Tiền đã trả">{receiptMoney(row.paidMinor)}</Info>}
          </>}
        </dl>
        <div className="work-detail-actions">
          {access.canComplete && row.canComplete && <ReceiptComplete key={row.version} row={row} onDone={refresh} />}
          {row.canEdit && <Link to={workspaceEditPath(row.id) + (listSearch ? '?fromList=' + encodeURIComponent(listSearch) : '')} className="button secondary">Sửa phiếu tạm</Link>}
          {access.canStartPurchaseReturn && row.workspace && row.status === 'COMPLETED' && row.supplierId &&
            <Link className="button secondary" to={newPurchaseReturnPath + '?' + new URLSearchParams({ receipt: row.id })}>Trả hàng từ phiếu này</Link>}
          {access.canCreate && row.status !== 'CANCELLED' && <Link className="button secondary" to={copyLink(row)}>Sao chép</Link>}
          {row.canEditNote && <ReceiptChangeDialog row={row} kind="note" onSaved={refresh} />}
          {access.canPrint && <ReceiptPrint row={row} />}
          {row.canCancel && <ReceiptChangeDialog row={row} kind="cancel" onSaved={refresh} />}
        </div>
      </>}
  </section>;
}

const codeColumns: ReceiptColumn[] = ['code', 'createdAt', 'completedAt', 'updatedAt', 'supplierCode'];
const columnClass = (column: ReceiptColumn) => receiptMoneyColumns.includes(column) || column === 'itemCount' || column === 'quantityTotal' ? 'numeric'
  : codeColumns.includes(column) ? 'work-code'
  : ['supplier', 'note', 'returnCodes'].includes(column) ? 'work-text work-wide' : undefined;

function cell(row: ReceiptRow, column: ReceiptColumn) {
  switch (column) {
    case 'createdAt':
    case 'completedAt':
    case 'updatedAt': return dateText(row[column]);
    case 'totalMinor':
    case 'merchandiseMinor':
    case 'discountMinor':
    case 'paidMinor': return receiptMoney(row[column]);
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
  const status = params.has('status') ? [...new Set(params.getAll('status').filter((value): value is ReceiptStatus => statuses.includes(value as ReceiptStatus)))].slice(0, 100) : ['DRAFT', 'COMPLETED'] as ReceiptStatus[];
  const creatorId = [...new Set(params.getAll('creatorId').filter(isReceiptId))].slice(0, 100);
  const receiverId = [...new Set(params.getAll('receiverId').filter(isReceiptId))].slice(0, 100);
  const focused = params.get('receipt');
  const openReceipt = isReceiptId(focused) ? focused : '';
  const filters: ReceiptFilters = {
    ...(quick ? { q: searchText(quick) } : {}), ...(status.length ? { status } : {}),
    ...(get('product') ? { product: searchText(get('product')) } : {}),
    ...(get('supplier') ? { supplier: searchText(get('supplier')) } : {}),
    ...(get('note') ? { note: searchText(get('note')) } : {}),
    ...(get('lineNote') ? { lineNote: searchText(get('lineNote')) } : {}),
    ...(get('from') ? { from: get('from') } : {}), ...(get('to') ? { to: get('to') } : {}),
    ...(creatorId.length ? { creatorId } : {}),
    ...(receiverId.length ? { receiverId } : {}),
    ...(get('starred') === '1' ? { starred: '1' } : {}),
  };
  const query = { ...filters, page, pageSize };
  const scope = JSON.stringify([access.accountId, filters]);
  const [selection, setSelection] = useState<{ scope: string; ids: Set<string> }>({ scope, ids: new Set() });
  const marked = selection.scope === scope ? selection.ids : new Set<string>();
  const [draftQuick, setDraftQuick] = useState(quick);
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const quickPending = searchText(draftQuick) !== quick;
  const listKey = ['receipt-directory', access.accountId] as const;
  const preferenceKey = ['receipt-columns', access.accountId, access.admin] as const;
  const list = useQuery({
    queryKey: [...listKey, query], queryFn: ({ signal }) => receiptApi.list(query, signal),
    refetchInterval: current => current.state.data?.items.some(row => row.documentStatus === 'PENDING') ? 2000 : false,
  });
  const prefs = useQuery({ queryKey: preferenceKey, queryFn: ({ signal }) => receiptApi.columns(signal) });
  const allowed = prefs.data?.columns.filter(column => receiptColumnAllowed(access.admin,column));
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
  function apply(values: Record<string, string | string[]>, resetPage = true) {
    if (resetPage) setSelection({ scope: '', ids: new Set() });
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        next.delete(key);
        if (Array.isArray(value)) {
          for (const item of value) next.append(key, item);
          if (key === 'status' && !value.length) next.set(key, 'all');
        } else if (value) next.set(key, value);
      }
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
  const advanced = (['product', 'supplier', 'note', 'lineNote'] as const).some(key => filters[key]);
  const panelFilters = [filters.status, filters.from || filters.to, filters.creatorId, filters.receiverId, filters.starred].filter(Boolean).length;
  const pages = Math.min(10000, Math.max(1, Math.ceil(total / pageSize)));
  const leading = access.admin ? 2 : 1;
  const moneyAt = columns.indexOf('totalMinor');
  return <div className="work-page">
    <header className="work-bar">
      <h1>Nhập hàng</h1>
      <WorkFilterButton open={filtersOpen} count={panelFilters} controls={section + '-filters'} onToggle={() => setFiltersOpen(open => !open)} />
      <WorkSearch label="Tìm theo mã phiếu nhập" placeholder="Theo mã phiếu nhập" value={draftQuick} onChange={setDraftQuick}
        fields={[{ name: 'product', label: 'Theo mã hoặc tên hàng', value: get('product') },
          { name: 'supplier', label: 'Theo mã hoặc tên nhà cung cấp', value: get('supplier') },
          { name: 'note', label: 'Theo ghi chú phiếu', value: get('note') },
          { name: 'lineNote', label: 'Theo ghi chú dòng', value: get('lineNote') }]}
        onSearch={values => apply(Object.fromEntries(Object.entries(values).map(([name, value]) => [name, searchText(value)])))} />
      <div className="work-bar-actions">
        {access.admin && <ReceiptExport ids={[...marked]} filters={filters}
          disabled={!prefs.isSuccess || quickPending || list.isPending || list.isError || (!marked.size && !total)} />}
        {prefs.isSuccess && <ReceiptColumnsControl columns={columns} admin={access.admin}
          onSaved={value => cache.setQueryData(preferenceKey, value)} />}
        {prefs.isError && <button type="button" className="button secondary" onClick={() => void prefs.refetch()}>Tải lại cấu hình cột</button>}
        {access.admin && <PurchaseSettingsLink />}
        {access.canCreate && <Link className="button" to={workspaceNewPath + (listSearch ? '?fromList=' + encodeURIComponent(listSearch) : '')}>
          <ListToolbarIcon name="plus" /> Lập phiếu nhập</Link>}
      </div>
    </header>
    {openReceipt && !rows.some(row => row.id === openReceipt) && !quickPending && <div className="work-external">
      <ReceiptDetails id={openReceipt} sectionId={section + openReceipt} access={access} listSearch={listSearch} refresh={refresh} />
    </div>}
    <div className="work-body">
      <aside className="work-filter" id={section + '-filters'} hidden={!filtersOpen} aria-label="Bộ lọc phiếu nhập">
        <CheckList label="Trạng thái" options={Object.entries(receiptStatus).map(([id, label]) => ({ id, label }))} value={status} onChange={value => apply({ status: value })} />
        <div className="work-filter-group">
          <label className="field">Ngày nhập từ<input aria-label="Ngày nhập từ" type="date" max={get('to') || undefined}
            value={get('from')} onChange={event => apply({ from: event.target.value })} /></label>
          <label className="field">Ngày nhập đến<input aria-label="Ngày nhập đến" type="date" min={get('from') || undefined}
            value={get('to')} onChange={event => apply({ to: event.target.value })} /></label>
          <p className="work-hint">Lọc ngày ghi nhận chỉ áp dụng cho phiếu đã nhập kho.</p>
        </div>
        {(['creators', 'receivers'] as const).map(kind => {
          const filter = kind === 'creators' ? 'creatorId' : 'receiverId';
          const label = kind === 'creators' ? 'Người tạo' : 'Người nhập';
          const people = list.data?.people?.[kind] ?? [];
          return <CheckList key={filter} label={label} options={people.map(person => ({ id: person.id, label: person.name + (person.active === false ? ' (Ngừng hoạt động)' : '') }))} value={kind === 'creators' ? creatorId : receiverId} onChange={value => apply({ [filter]: value })} />;
        })}
        <label className="work-choice"><input type="checkbox" checked={filters.starred === '1'}
          onChange={event => apply({ starred: event.target.checked ? '1' : '' })} /> Chỉ phiếu đánh dấu</label>
        {filterActive && <button type="button" className="button secondary" onClick={() => {
          setDraftQuick(''); setSelection({ scope, ids: new Set() }); setParams({ status: 'all' }, { replace: true });
        }}>Xóa bộ lọc</button>}
      </aside>
      <section className="work-frame" aria-label="Danh sách phiếu nhập">
        {marked.size > 0 && <div className="work-notice" data-tone="selected"><span role="status">Đã chọn {marked.size} phiếu</span>
          <button type="button" className="button secondary" onClick={() => setSelection({ scope, ids: new Set() })}>Bỏ chọn tất cả</button></div>}
        {advanced && <div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={() => apply({ product: '', supplier: '', note: '', lineNote: '' })}>Bỏ tìm nâng cao</button></div>}
        {favorite.error && <p className="work-notice" data-tone="error" role="alert">{favorite.error.message}</p>}
        {quickPending || list.isPending ? <p className="work-state" role="status">Đang tải danh sách…</p>
          : list.isError ? <WorkRetry onRetry={() => void list.refetch()}>{list.error.message}</WorkRetry> : <>
            <div className="work-scroll" role="region" aria-label="Bảng phiếu nhập" tabIndex={0}>
              <table className="work-table" data-cards=""><thead><tr>
                {access.admin && <th scope="col" className="work-check"><input type="checkbox" aria-label="Chọn cả trang" disabled={!rows.length}
                  checked={allSelected} ref={node => { if (node) node.indeterminate = someSelected && !allSelected; }}
                  onChange={() => editSelection(rows.map(row => row.id), !allSelected)} /></th>}
                <th scope="col" className="work-star"><span className="sr-only">Sao</span></th>
                {columns.map(column => <th scope="col" key={column} className={columnClass(column)}>{receiptColumns[column]}</th>)}
              </tr>
              {access.admin && rows.length > 0 && list.data.completedTotalMinor != null && <tr className="work-total">
                <td colSpan={leading + (moneyAt < 0 ? columns.length : moneyAt)}>Cần trả của phiếu đã nhập kho theo bộ lọc
                  {moneyAt < 0 && ': ' + receiptMoney(list.data.completedTotalMinor)}</td>
                {moneyAt >= 0 && <td className="numeric" data-label={receiptColumns.totalMinor}>{receiptMoney(list.data.completedTotalMinor)}</td>}
                {moneyAt >= 0 && moneyAt < columns.length - 1 && <td colSpan={columns.length - 1 - moneyAt} />}
              </tr>}</thead><tbody>{rows.map(row => <Fragment key={row.id}>
                <tr data-open={openReceipt === row.id || undefined}>
                  {access.admin && <td className="work-check"><input type="checkbox" aria-label={'Chọn ' + row.code} checked={marked.has(row.id)}
                    disabled={!marked.has(row.id) && marked.size >= 5000} onChange={event => editSelection([row.id], event.target.checked)} /></td>}
                  <td className="work-star"><button type="button" aria-pressed={row.starred} aria-label={(row.starred ? 'Bỏ đánh dấu ' : 'Đánh dấu ') + row.code}
                    disabled={favorite.isPending} onClick={() => favorite.mutate({ id: row.id, starred: !row.starred })}>{row.starred ? '★' : '☆'}</button></td>
                  {columns.map(column => column === toggleKey ? <th key={column} scope="row" className={columnClass(column)}>
                    <button type="button" className="work-row-button" aria-expanded={openReceipt === row.id}
                      aria-controls={openReceipt === row.id ? section + row.id : undefined}
                      aria-label={column === 'code' ? undefined : 'Xem phiếu ' + row.code}
                      onClick={() => goTo(row.id)}>{cell(row, column)}</button>
                  </th> : <td key={column} className={columnClass(column)} data-label={receiptColumns[column]}>{cell(row, column)}</td>)}
                </tr>
                {openReceipt === row.id && <tr><td colSpan={columns.length + leading} className="work-detail-cell">
                  <ReceiptDetails id={row.id} sectionId={section + row.id} access={access} listSearch={listSearch} refresh={refresh} />
                </td></tr>}
              </Fragment>)}</tbody></table>
              {!rows.length && <div className="work-state">{page > pages ? <><p>Trang này không còn phiếu.</p>
                <button type="button" className="button secondary" onClick={() => apply({ page: String(pages), receipt: '' }, false)}>Về trang cuối</button></>
                : <p>{filterActive ? 'Không tìm thấy phiếu nhập phù hợp.' : 'Chưa có phiếu nhập.'}</p>}</div>}
            </div>
            <ListPagination label="Phân trang phiếu nhập" itemLabel="phiếu" page={Math.min(page, pages)} pageCount={pages}
              pageSize={pageSize} pageSizes={receiptPageSizes} total={total}
              onPage={next => apply({ page: String(next), receipt: '' }, false)}
              onPageSize={size => apply({ pageSize: String(size), page: '', receipt: '' }, false)} />
          </>}
      </section>
    </div>
    {import.meta.env.DEV && access.canCreate && <Link to={receiptPath + '/legacy'} className="text-link">Lập nhanh theo luồng cũ</Link>}
  </div>;
}
