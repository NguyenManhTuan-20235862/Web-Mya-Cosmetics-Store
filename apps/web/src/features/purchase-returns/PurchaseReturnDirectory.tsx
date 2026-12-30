import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { FilterDate } from '../../app/FilterDate.js';
import { rowClick } from '../../app/row-click.js';
import { FilterGroup } from '../products/CatalogFilters.js';
import { periodGroups, periodRange, reportPeriods, type ReportPeriod } from '../reports/report-periods.js';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { PurchaseSettingsLink } from '../purchase-settings/purchase-settings-link.js';
import { ReceiptRetry, useDocumentNote } from '../receiving/ReceiptDirectory.js';
import { receiptMoney, receiptPath, unitCost } from '../receiving/receipt-workspace.js';
import { CancelReturn, CompleteReturn, defaultReturnColumns, PrintReturn, ReturnColumnEditor, returnColumnLabels, ReturnExport } from './PurchaseReturnActions.js';
import { editPurchaseReturnPath, formatReturnDate, isUncertainReturn, newPurchaseReturnPath, purchaseReturns, returnPageSizes, returnStatus, returnUuid,
  type ReturnAccess, type ReturnColumn, type ReturnDetail, type ReturnFilters, type ReturnRow, type ReturnStatus } from './purchase-return.js';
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
/** Phiếu trả đổi trạng thái thì tồn, công nợ và các danh sách liên quan đều phải đọc lại. */
export function refreshReturns(client: QueryClient, accountId: string, id: string) {
  void client.invalidateQueries({ queryKey: returnQueries(accountId) });
  if (id) void client.invalidateQueries({ queryKey: returnDetailKey(accountId, id) });
  for (const name of ['receipt-directory', 'receipt-directory-detail', 'purchase-return-sources', 'purchase-return-source', 'supplier-purchase-return-history',
    'supplier-receipt-history', 'supplier-directory', 'ledger', 'products', 'cashbook']) void client.invalidateQueries({ queryKey: [name] });
}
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
  return <section className="work-detail work-doc" aria-label="Chi tiết phiếu trả" id={sectionId}>
    {detail.error && <ReceiptRetry error={detail.error} onRetry={() => void detail.refetch()} />}
    {row ? <ReturnDocument key={row.id + ':' + row.version} row={row} access={access} refresh={refresh} />
      : !detail.error && <p className="receipt-state" role="status">Đang tải phiếu trả…</p>}
  </section>;
}

function Info({ title, children }: { title: string; children: ReactNode }) {
  return <div><dt>{title}</dt><dd>{children}</dd></div>;
}

function ReturnLines({ row, access }: { row: ReturnDetail; access: ReturnAccess }) {
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const has = (text: string, term: string) => text.toLocaleLowerCase('vi').includes(trimReturnSearch(term).toLocaleLowerCase('vi'));
  const visible = row.lines.filter(line => has(line.sku, sku) && has(line.name, name));
  return <div className="work-inset work-doc-lines" role="region" aria-label="Dòng hàng trả" tabIndex={0}>
    <table className="work-table" data-cards="">
      <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col" className="numeric">Số lượng</th>
        {access.admin && <><th scope="col" className="numeric">Giá trả lại</th><th scope="col" className="numeric">Thành tiền</th></>}</tr>
      <tr className="work-doc-find">
        <td><input type="search" aria-label="Tìm mã hàng trong phiếu" placeholder="Tìm mã hàng" maxLength={100} value={sku} onChange={event => setSku(event.target.value)} /></td>
        <td><input type="search" aria-label="Tìm tên hàng trong phiếu" placeholder="Tìm tên hàng" maxLength={100} value={name} onChange={event => setName(event.target.value)} /></td>
        <td colSpan={access.admin ? 3 : 1} />
      </tr></thead>
      <tbody>{visible.map(line => <tr key={line.id}>
        <th scope="row" className="work-code">{access.canViewProduct && line.productId && line.currentSku
          ? <Link className="text-link" to={'/products?' + new URLSearchParams({ q: line.currentSku, inspect: line.productId })}>{line.sku}</Link> : line.sku}</th>
        <td className="work-wide work-line-name">{line.name}{line.unitName && ' (' + line.unitName + ')'}{line.note && <small className="receipt-line-note">{line.note}</small>}</td>
        <td className="numeric" data-label="Số lượng">{line.quantity}{line.quantityBase !== line.quantity && <small className="receipt-line-note">= {line.quantityBase} đơn vị cơ bản</small>}</td>
        {access.admin && <><td className="numeric" data-label="Giá trả lại">{unitCost(line.netMinor, line.quantity)}</td>
          <td className="numeric" data-label="Thành tiền"><strong>{receiptMoney(line.netMinor)}</strong></td></>}
      </tr>)}{!visible.length && <tr><td colSpan={access.admin ? 5 : 3} className="work-wide">{row.lines.length ? 'Không có hàng khớp với nội dung tìm.' : 'Không có dòng hàng để hiển thị.'}</td></tr>}</tbody>
    </table>
  </div>;
}

function ReturnDocument({ row, access, refresh }: { row: ReturnDetail; access: ReturnAccess; refresh: () => void }) {
  const noteForm = useId();
  const note = useDocumentNote(row, value => purchaseReturns.note(row.id, row.version, value.trim()), refresh);
  const canComplete = access.canComplete && row.canComplete;
  return <>
    <h2 className="work-doc-tab"><span>Thông tin</span></h2>
    <div className="work-detail-head"><h3>{row.code}</h3><Status status={row.status} /></div>
    <dl className="work-doc-facts">
      <Info title="Người tạo:">{row.createdByName || '—'}</Info>
      {row.completedAt ? <><Info title="Người trả:">{row.returnedByName || '—'}</Info><Info title="Ngày trả:">{formatReturnDate(row.completedAt)}</Info></>
        : <Info title="Ngày tạo:">{formatReturnDate(row.createdAt)}</Info>}
    </dl>
    <dl className="work-doc-facts">
      <Info title="Tên NCC:">{access.canViewSupplier && row.supplierId
        ? <Link className="text-link" to={'/purchase/suppliers?' + idString('profile', row.supplierId)}>{row.supplier}</Link> : row.supplier}</Info>
      <Info title="Phiếu nhập gốc:"><Link className="text-link" to={receiptPath + '?' + idString('receipt', row.receiptId)}>{row.receiptCode}</Link></Info>
      {row.cancelReason && <Info title="Lý do hủy:">{row.cancelReason}</Info>}
    </dl>
    <ReturnLines row={row} access={access} />
    <div className="work-doc-summary">
      <form id={noteForm} className="work-doc-note" onSubmit={event => { event.preventDefault(); note.submit(); }}>
        <textarea aria-label="Ghi chú phiếu" placeholder={row.canEditNote ? 'Ghi chú' : 'Chưa có ghi chú'} maxLength={500} readOnly={!row.canEditNote} disabled={note.save.isPending}
          value={note.value} onChange={event => note.setValue(event.target.value)} />
        {note.save.error && <p role="alert" className="status-error">{note.save.error.message}</p>}
      </form>
      <dl className="work-totals" aria-label="Tổng toàn phiếu">
        <Info title="Số lượng mặt hàng">{row.itemCount ?? row.lines.length}</Info>
        <Info title="Tổng số lượng">{row.quantityTotal ?? '—'}</Info>
        {access.admin && <Info title="NCC cần trả">{receiptMoney(row.totalMinor)}</Info>}
      </dl>
    </div>
    <div className="work-detail-actions work-doc-foot">
      {row.canCancel && <CancelReturn row={row} onDone={refresh} />}
      {row.status !== 'CANCELLED' && access.canCreate && <Link className="button secondary"
        to={newPurchaseReturnPath + '?' + idString('copy', row.id)}><ListToolbarIcon name="copy" /> Sao chép</Link>}
      {access.admin && <ReturnExport ids={[row.id]} filters={{}} />}
      <div className="work-doc-foot-end">
        {canComplete && <CompleteReturn row={row} onDone={refresh} />}
        {row.canEdit && access.canCreate && <Link className={canComplete ? 'button secondary' : 'button'} to={editPurchaseReturnPath(row.id)}><ListToolbarIcon name="pencil" /> Mở phiếu</Link>}
        {row.canEditNote && <button type="submit" form={noteForm} className="button secondary" title="Lưu ghi chú" disabled={!note.changed || note.save.isPending}>
          <ListToolbarIcon name="save" /> {note.save.isPending ? 'Đang lưu…' : 'Lưu'}</button>}
        {row.status === 'RETURNED' && access.canPrint && (row.documentStatus === 'READY'
          ? <a className="button secondary" href={'/api/v1/purchase-returns/' + encodeURIComponent(row.id) + '/pdf'}
            target="_blank" rel="noreferrer"><ListToolbarIcon name="print" /> Mở PDF</a>
          : row.documentStatus === 'PENDING' ? <span role="status">Đang tạo PDF…</span>
            : row.documentStatus === 'FAILED' ? <span role="status">Không tạo được PDF.</span>
              : <PrintReturn row={row} admin={access.admin} />)}
      </div>
    </div>
  </>;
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
  const status = params.has('status') ? [...new Set(params.getAll('status').filter((value): value is ReturnStatus => statuses.includes(value as ReturnStatus)))]
    : ['DRAFT', 'RETURNED'] as ReturnStatus[];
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
    refreshReturns(client, access.accountId, open);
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
          if (key === 'status' && !text.length) next.set(key, 'all');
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
  const period = !filters.from && !filters.to ? '' : Object.hasOwn(reportPeriods, get('period')) ? get('period') as ReportPeriod : 'custom';
  const leading = Number(access.admin) + 1;
  const moneyAt = columns.indexOf('totalMinor');
  const goTo = (id: string) => apply({ return: open === id ? '' : id }, false);
  const clear = () => { setSelected(new Set()); setQuick(''); setParams({ status: 'all' }, { replace: true }); };
  return <div className="work-page filter-page receipt-directory">
    <header className="work-bar">
      <h1>Trả hàng nhập</h1>
      <WorkFilterButton open={filtersOpen} count={panelFilters} controls={uid + '-filters'} onToggle={() => setFiltersOpen(value => !value)} />
      <WorkSearch label="Tìm theo mã phiếu trả" placeholder="Theo mã phiếu trả" value={quick} onChange={setQuick}
        basic={4} fields={[{ name: 'q', label: 'Theo mã phiếu trả', value: get('q') }, { name: 'source', label: 'Theo mã nhập hàng', value: get('source') },
          { name: 'product', label: 'Theo mã, tên hàng', value: get('product') },
          { name: 'supplier', label: 'Theo mã, tên NCC', value: get('supplier') },
          { name: 'note', label: 'Theo ghi chú', value: get('note') },
          { name: 'lineNote', label: 'Theo ghi chú hàng hóa', value: get('lineNote') }]}
        onSearch={values => { setQuick(values.q ?? ''); apply(Object.fromEntries(Object.entries(values).map(([name, text]) => [name, trimReturnSearch(text)]))); }} />
      <div className="work-bar-actions">
        {access.canCreate && <Link className="button secondary work-create" to={newPurchaseReturnPath}><ListToolbarIcon name="plus" /> Trả hàng nhập</Link>}
        {access.admin && <ReturnExport ids={[...selected]} filters={filters}
          disabled={typing || data.isPending || data.isError || !prefs.isSuccess || (!total && !selected.size)} />}
        {prefs.isSuccess && <ReturnColumnEditor columns={columns} admin={access.admin} onSaved={saved => client.setQueryData(columnKey(access), saved)} />}
        {prefs.isError && <button className="button secondary" type="button" onClick={() => void prefs.refetch()}>Tải lại cấu hình cột</button>}
        {access.admin && <PurchaseSettingsLink />}
      </div>
    </header>
    {open && !rows.some(row => row.id === open) && !typing && <div className="work-external">
      <ReturnDetails id={open} access={access} sectionId={uid + open} refresh={refresh} />
    </div>}
    <div className="work-body">
      <aside className="work-filter" id={uid + '-filters'} hidden={!filtersOpen} aria-label="Bộ lọc trả hàng nhập">
        <fieldset><legend>Trạng thái</legend>
          {statuses.map(id => <label key={id} className="work-choice"><input type="checkbox" checked={status.includes(id)}
            onChange={event => apply({ status: event.target.checked ? [...status, id] : status.filter(item => item !== id) })} /> {returnStatus[id]}</label>)}
        </fieldset>
        <FilterDate label="Thời gian" groups={periodGroups} preset={period} from={filters.from ?? ''} to={filters.to ?? ''}
          isValid={(from, to) => (!!from || !!to) && (!from || !to || from <= to)}
          onPreset={key => apply(key ? { period: key, ...periodRange(key as Exclude<ReportPeriod, 'custom'>) } : { period: '', from: '', to: '' })}
          onRange={(from, to) => apply({ from, to, period: 'custom' })} />
        {(filters.from || filters.to) && <p className="work-hint">Tính theo ngày trả, nên phiếu tạm không hiện.</p>}
        {([['Người tạo', 'creatorId', 'creators', creatorId], ['Người trả', 'receiverId', 'receivers', receiverId]] as const).map(([label, filter, kind, chosen]) =>
          <FilterGroup key={filter} label={label} selected={chosen} onApply={ids => apply({ [filter]: ids })}
            choices={(data.data?.people?.[kind] ?? []).map(person => ({ id: person.id, name: person.name + (person.active === false ? ' (Ngừng hoạt động)' : '') }))} />)}
        <label className="work-choice receipt-starred-filter"><input type="checkbox" checked={filters.starred === '1'}
          onChange={event => apply({ starred: event.target.checked ? '1' : '' })} /> Chỉ phiếu đánh dấu</label>
        {filtered && <button type="button" className="button secondary" onClick={clear}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} title={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
        aria-expanded={filtersOpen} aria-controls={uid + '-filters'} data-active={!filtersOpen && panelFilters > 0 || undefined}
        onClick={() => setFiltersOpen(value => !value)}><ListToolbarIcon name={filtersOpen ? 'chevronLeft' : 'chevronRight'} /></button>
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
                <th scope="col" className="work-star"><button type="button" aria-label="Chỉ phiếu đánh dấu" title="Chỉ phiếu đánh dấu" aria-pressed={!!filters.starred}
                  onClick={() => apply({ starred: filters.starred ? '' : '1' })}>{filters.starred ? '★' : '☆'}</button></th>
                {columns.map(column => <th scope="col" key={column} className={columnClass(column)}>{returnColumnLabels[column]}</th>)}
              </tr>
              {access.admin && rows.length > 0 && data.data.completedTotalMinor != null && <tr className="work-total">
                <td colSpan={leading + (moneyAt < 0 ? columns.length : moneyAt)}>Tổng phiếu đã trả hàng
                  {moneyAt < 0 && ': ' + receiptMoney(data.data.completedTotalMinor)}</td>
                {moneyAt >= 0 && <td className="numeric" data-label={returnColumnLabels.totalMinor}>{receiptMoney(data.data.completedTotalMinor)}</td>}
                {moneyAt >= 0 && moneyAt < columns.length - 1 && <td colSpan={columns.length - 1 - moneyAt} />}
              </tr>}</thead><tbody>{rows.map(row => <Fragment key={row.id}>
                <tr data-open={open === row.id || undefined} onClick={rowClick(() => goTo(row.id))}>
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
                      onClick={() => goTo(row.id)}>{value(row, column)}</button>
                  </th> : <td key={column} className={columnClass(column)} data-label={returnColumnLabels[column]}>{value(row, column)}</td>)}
                </tr>
                {open === row.id && <tr><td className="work-detail-cell" colSpan={columns.length + leading}>
                  <ReturnDetails id={row.id} access={access} sectionId={uid + row.id} refresh={refresh} />
                </td></tr>}
              </Fragment>)}</tbody></table>
              {!rows.length && <div className="work-state">{page > pages ? <><p>Trang này không còn phiếu.</p>
                <button type="button" className="button secondary" onClick={() => apply({ page: String(pages), return: '' }, false)}>Về trang cuối</button></>
                : filtered ? <><p><strong>Không tìm thấy phiếu trả phù hợp.</strong></p>
                  <button type="button" className="button secondary" onClick={clear}>Xem tất cả phiếu</button></> : <p>Chưa có phiếu trả hàng nhập.</p>}</div>}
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
