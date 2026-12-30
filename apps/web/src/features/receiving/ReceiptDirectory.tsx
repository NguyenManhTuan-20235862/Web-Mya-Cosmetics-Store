import { FilterDate } from '../../app/FilterDate.js';
import { rowClick } from '../../app/row-click.js';
import { formatVndDecimal } from '../../shared/vnd-format.js';
import { Fragment, useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSubmitOnce } from '../attributes/catalog-form.js';
import { FilterGroup } from '../products/CatalogFilters.js';
import { priceSettingsPath } from '../products/PriceListSettings.js';
import { periodGroups, periodRange, reportPeriods, type ReportPeriod } from '../reports/report-periods.js';
import { ReceiptCancelDialog, ReceiptColumnsControl, ReceiptComplete, ReceiptExport, receiptColumns, receiptDefaultColumns, receiptColumnAllowed, receiptMoneyColumns } from './ReceiptActions.js';
import { isReceiptId, receiptApi, receiptDateTime, receiptMoney, receiptPath, receiptPageSizes, receiptStatus, workspaceEditPath, workspaceNewPath,
  type ReceiptColumn, type ReceiptDetail, type ReceiptFilters, type ReceiptLine, type ReceiptRow, type ReceiptStatus } from './receipt-workspace.js';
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
  if (row.documentStatus === 'READY' && row.documentId) return <a className="button secondary" target="_blank" rel="noreferrer"
    href={'/api/v1/documents/' + encodeURIComponent(row.documentId) + '/pdf'}><ListToolbarIcon name="print" /> Mở PDF</a>;
  if (row.documentStatus === 'PENDING') return <span role="status">Đang tạo PDF…</span>;
  if (row.documentStatus === 'FAILED') return <span className="status-error">Tạo PDF thất bại</span>;
  return null;
}
function Info({ title, children }: { title: string; children: ReactNode }) {
  return <div><dt>{title}</dt><dd>{children}</dd></div>;
}

/** Ghi chú sửa ngay trong chi tiết; phần còn lại của phiếu đã nhập không đổi. */
function useReceiptNote(row: ReceiptDetail, onSaved: () => void) {
  const [value, setValue] = useState(row.note);
  const once = useSubmitOnce();
  const save = useMutation({ mutationFn: () => receiptApi.note(row.id, row.version, value), onSuccess: onSaved });
  const changed = !!row.canEditNote && value !== row.note;
  return { value, setValue, save, changed, submit: () => { if (changed && !save.isPending) once(() => save.mutateAsync()); } };
}

/** Giảm giá và giá nhập sau giảm của một dòng đã nhập; thiếu số đã chốt thì để trống. */
function lineCost(line: ReceiptLine) {
  const draftDiscount = Number(line.discountValue) > 0 ? line.discountType === 'PERCENT' ? line.discountValue + '%' : formatVndDecimal(line.discountValue!) : '—';
  if (line.lineTotalMinor == null) return { discount: draftDiscount, net: '—' };
  const scaled = line.quantity > 0 && Number.isInteger(line.quantity) ? BigInt(line.lineTotalMinor) * 1_000_000n / BigInt(line.quantity) : null;
  return {
    discount: line.lineDiscountMinor == null || line.receiptDiscountMinor == null ? draftDiscount
      : receiptMoney((BigInt(line.lineDiscountMinor) + BigInt(line.receiptDiscountMinor)).toString()),
    net: scaled === null ? '—' : formatVndDecimal(scaled / 1_000_000n + '.' + String(scaled % 1_000_000n).padStart(6, '0')),
  };
}

function ReceiptLines({ row, access }: { row: ReceiptDetail; access: ReceiptAccess }) {
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const has = (text: string, term: string) => text.toLocaleLowerCase('vi').includes(searchText(term).toLocaleLowerCase('vi'));
  const visible = row.lines.filter(line => has(line.sku, sku) && has(line.name, name));
  return <div className="work-inset work-doc-lines" role="region" tabIndex={0} aria-label="Dòng hàng trong phiếu">
    <table className="work-table" data-cards="">
      <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col" className="numeric">Số lượng</th>
        {access.admin && <><th scope="col" className="numeric">Đơn giá</th><th scope="col" className="numeric">Giảm giá</th>
          <th scope="col" className="numeric">Giá nhập</th><th scope="col" className="numeric">Thành tiền</th></>}</tr>
      <tr className="work-doc-find">
        <td><input type="search" aria-label="Tìm mã hàng trong phiếu" placeholder="Tìm mã hàng" maxLength={100} value={sku} onChange={event => setSku(event.target.value)} /></td>
        <td><input type="search" aria-label="Tìm tên hàng trong phiếu" placeholder="Tìm tên hàng" maxLength={100} value={name} onChange={event => setName(event.target.value)} /></td>
        {access.admin ? <td colSpan={5} className="numeric">{access.canEditPrice && <Link className="text-link receipt-price-link" to={priceSettingsPath}><ListToolbarIcon name="tag" /> Thiết lập giá</Link>}</td> : <td />}
      </tr></thead>
      <tbody>{visible.map(line => {
        const cost = lineCost(line);
        return <tr key={line.id}><th scope="row" className="work-code">{access.canViewProducts && line.productId && line.currentSku
          ? <Link className="text-link" to={'/products?' + new URLSearchParams({ q: line.currentSku, inspect: line.productId })}>{line.sku}</Link> : line.sku}</th>
          <td className="work-wide work-line-name">{line.name}{line.unitName && ' (' + line.unitName + ')'}{line.note && <small className="receipt-line-note">{line.note}</small>}</td>
          <td className="numeric" data-label="Số lượng">{line.quantity}</td>
          {access.admin && <><td className="numeric" data-label="Đơn giá">{formatVndDecimal(line.unitPriceMinor)}</td><td className="numeric" data-label="Giảm giá">{cost.discount}</td>
            <td className="numeric" data-label="Giá nhập">{cost.net}</td><td className="numeric" data-label="Thành tiền"><strong>{receiptMoney(line.lineTotalMinor)}</strong></td></>}</tr>;
      })}{!visible.length && <tr><td colSpan={access.admin ? 7 : 3} className="work-wide">Không có hàng khớp với nội dung tìm.</td></tr>}</tbody>
    </table>
  </div>;
}

function ReceiptDetails({ id, sectionId, access, listSearch, refresh }: {
  id: string; sectionId: string; access: ReceiptAccess; listSearch: string; refresh: () => void;
}) {
  const detail = useQuery({
    queryKey: ['receipt-directory-detail', access.accountId, id],
    queryFn: ({ signal }) => receiptApi.read(id, signal),
    refetchInterval: query => query.state.data?.documentStatus === 'PENDING' ? 2000 : false,
  });
  return <section aria-label="Chi tiết phiếu nhập" className="work-detail work-doc" id={sectionId}>
    {detail.isError ? <ReceiptRetry error={detail.error} onRetry={() => void detail.refetch()} />
      : !detail.data ? <p className="receipt-state" role="status">Đang tải chi tiết phiếu nhập…</p>
      : <ReceiptDocument key={detail.data.id + ':' + detail.data.version} row={detail.data} access={access} listSearch={listSearch} refresh={refresh} />}
  </section>;
}

function ReceiptDocument({ row, access, listSearch, refresh }: { row: ReceiptDetail; access: ReceiptAccess; listSearch: string; refresh: () => void }) {
  const noteForm = useId();
  const note = useReceiptNote(row, refresh);
  const copyParams = new URLSearchParams({ copy: row.id });
  if (listSearch) copyParams.set('fromList', listSearch);
  const canComplete = access.canComplete && row.canComplete;
  return <>
    <h2 className="work-doc-tab"><span>Thông tin</span></h2>
    <div className="work-detail-head"><h3>{row.code}</h3><span className="receipt-status" data-status={row.status}>{receiptStatus[row.status]}</span></div>
    <dl className="work-doc-facts">
      <Info title="Người tạo:">{row.createdByName || '—'}</Info>
      <Info title="Người nhập:">{row.receiverName || '—'}</Info>
      {row.completedAt ? <Info title="Ngày nhập:">{dateText(row.completedAt)}</Info> : <Info title="Ngày tạo:">{dateText(row.createdAt)}</Info>}
    </dl>
    <dl className="work-doc-facts">
      <Info title="Tên NCC:">{access.canSelectSupplier && row.supplierId
        ? <Link to={'/purchase/suppliers?profile=' + encodeURIComponent(row.supplierId)} className="text-link">{row.supplier ?? 'Xem nhà cung cấp'}</Link>
        : row.supplier || 'Chưa chọn'}</Info>
      {row.completedAt && <Info title="Ngày tạo:">{dateText(row.createdAt)}</Info>}
      {access.admin && row.cashVoucherCode && <Info title="Phiếu chi:">{row.cashVoucherCode}</Info>}
      {row.cancelReason && <Info title="Lý do hủy:">{row.cancelReason}</Info>}
    </dl>
    <ReceiptLines row={row} access={access} />
    <div className="work-doc-summary">
      <form id={noteForm} className="work-doc-note" onSubmit={event => { event.preventDefault(); note.submit(); }}>
        <textarea aria-label="Ghi chú phiếu" placeholder={row.canEditNote ? 'Ghi chú' : 'Chưa có ghi chú'} maxLength={500} readOnly={!row.canEditNote} disabled={note.save.isPending}
          value={note.value} onChange={event => note.setValue(event.target.value)} />
        {note.save.error && <p role="alert" className="status-error">{note.save.error.message}</p>}
      </form>
      <dl className="work-totals" aria-label="Tổng toàn phiếu">
        <Info title="Số lượng mặt hàng">{row.itemCount}</Info>
        {access.admin && row.merchandiseMinor != null ? <Info title={'Tổng tiền hàng (' + row.quantityTotal + ')'}>{receiptMoney(row.merchandiseMinor)}</Info>
          : <Info title="Tổng số lượng">{row.quantityTotal}</Info>}
        {access.admin && <>
          {row.discountMinor != null && <Info title="Giảm giá">{receiptMoney(row.discountMinor)}</Info>}
          <Info title="Tổng cộng">{receiptMoney(row.totalMinor)}</Info>
          {row.paidMinor != null && <Info title="Tiền đã trả NCC">{receiptMoney(row.paidMinor)}</Info>}
        </>}
      </dl>
    </div>
    <div className="work-detail-actions work-doc-foot">
      {row.canCancel && <ReceiptCancelDialog row={row} onSaved={refresh} />}
      {access.canCreate && row.status !== 'CANCELLED' && <Link className="button secondary" to={workspaceNewPath + '?' + copyParams}><ListToolbarIcon name="copy" /> Sao chép</Link>}
      {access.admin && <ReceiptExport ids={[row.id]} filters={{}} />}
      <div className="work-doc-foot-end">
        {canComplete && <ReceiptComplete row={row} onDone={refresh} />}
        {row.canEdit && <Link className={canComplete ? 'button secondary' : 'button'} to={workspaceEditPath(row.id) + (listSearch ? '?fromList=' + encodeURIComponent(listSearch) : '')}>
          <ListToolbarIcon name="pencil" /> Mở phiếu</Link>}
        {row.canEditNote && <button type="submit" form={noteForm} className="button secondary" title="Lưu ghi chú" disabled={!note.changed || note.save.isPending}>
          <ListToolbarIcon name="save" /> {note.save.isPending ? 'Đang lưu…' : 'Lưu'}</button>}
        {access.canStartPurchaseReturn && row.workspace && row.status === 'COMPLETED' && row.supplierId &&
          <Link className="button secondary" to={newPurchaseReturnPath + '?' + new URLSearchParams({ receipt: row.id })}><ListToolbarIcon name="export" /> Trả hàng nhập</Link>}
        {access.canPrint && <ReceiptPrint row={row} />}
      </div>
    </div>
  </>;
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
  const period = !filters.from && !filters.to ? '' : Object.hasOwn(reportPeriods, get('period')) ? get('period') as ReportPeriod : 'custom';
  const leading = access.admin ? 2 : 1;
  const moneyAt = columns.indexOf('totalMinor');
  return <div className="work-page filter-page receipt-directory">
    <header className="work-bar">
      <h1>Nhập hàng</h1>
      <WorkFilterButton open={filtersOpen} count={panelFilters} controls={section + '-filters'} onToggle={() => setFiltersOpen(open => !open)} />
      <WorkSearch label="Tìm theo mã phiếu nhập" placeholder="Theo mã phiếu nhập" value={draftQuick} onChange={setDraftQuick}
        basic={3} fields={[{ name: 'q', label: 'Theo mã phiếu nhập', value: quick }, { name: 'product', label: 'Theo mã, tên hàng', value: get('product') },
          { name: 'supplier', label: 'Theo mã, tên NCC', value: get('supplier') },
          { name: 'note', label: 'Theo ghi chú', value: get('note') },
          { name: 'lineNote', label: 'Theo ghi chú hàng hóa', value: get('lineNote') }]}
        onSearch={values => { setDraftQuick(values.q ?? ''); apply(Object.fromEntries(Object.entries(values).map(([name, value]) => [name, searchText(value)]))); }} />
      <div className="work-bar-actions">
        {access.canCreate && <Link className="button secondary work-create" to={workspaceNewPath + (listSearch ? '?fromList=' + encodeURIComponent(listSearch) : '')}>
          <ListToolbarIcon name="plus" /> Nhập hàng</Link>}
        {access.admin && <ReceiptExport ids={[...marked]} filters={filters}
          disabled={!prefs.isSuccess || quickPending || list.isPending || list.isError || (!marked.size && !total)} />}
        {prefs.isSuccess && <ReceiptColumnsControl columns={columns} admin={access.admin}
          onSaved={value => cache.setQueryData(preferenceKey, value)} />}
        {prefs.isError && <button type="button" className="button secondary" onClick={() => void prefs.refetch()}>Tải lại cấu hình cột</button>}
        {access.admin && <PurchaseSettingsLink />}
      </div>
    </header>
    {openReceipt && !rows.some(row => row.id === openReceipt) && !quickPending && <div className="work-external">
      <ReceiptDetails id={openReceipt} sectionId={section + openReceipt} access={access} listSearch={listSearch} refresh={refresh} />
    </div>}
    <div className="work-body">
      <aside className="work-filter" id={section + '-filters'} hidden={!filtersOpen} aria-label="Bộ lọc phiếu nhập">
        <fieldset><legend>Trạng thái</legend>
          {statuses.map(id => <label key={id} className="work-choice"><input type="checkbox" checked={status.includes(id)}
            onChange={event => apply({ status: event.target.checked ? [...status, id] : status.filter(value => value !== id) })} /> {receiptStatus[id]}</label>)}
        </fieldset>
        <FilterDate label="Thời gian" groups={periodGroups} preset={period} from={filters.from ?? ''} to={filters.to ?? ''}
          isValid={(from, to) => (!!from || !!to) && (!from || !to || from <= to)}
          onPreset={key => apply(key ? { period: key, ...periodRange(key as Exclude<ReportPeriod, 'custom'>) } : { period: '', from: '', to: '' })}
          onRange={(from, to) => apply({ from, to, period: 'custom' })} />
        {(filters.from || filters.to) && <p className="work-hint">Tính theo ngày nhập, nên phiếu tạm không hiện.</p>}
        {([['Người tạo', 'creatorId', 'creators', creatorId], ['Người nhập', 'receiverId', 'receivers', receiverId]] as const).map(([label, filter, kind, value]) =>
          <FilterGroup key={filter} label={label} selected={value} onApply={ids => apply({ [filter]: ids })}
            choices={(list.data?.people?.[kind] ?? []).map(person => ({ id: person.id, name: person.name + (person.active === false ? ' (Ngừng hoạt động)' : '') }))} />)}
        <label className="work-choice receipt-starred-filter"><input type="checkbox" checked={filters.starred === '1'}
          onChange={event => apply({ starred: event.target.checked ? '1' : '' })} /> Chỉ phiếu đánh dấu</label>
        {filterActive && <button type="button" className="button secondary" onClick={() => {
          setDraftQuick(''); setSelection({ scope, ids: new Set() }); setParams({ status: 'all' }, { replace: true });
        }}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} title={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
        aria-expanded={filtersOpen} aria-controls={section + '-filters'} data-active={!filtersOpen && panelFilters > 0 || undefined}
        onClick={() => setFiltersOpen(open => !open)}><ListToolbarIcon name={filtersOpen ? 'chevronLeft' : 'chevronRight'} /></button>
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
                <th scope="col" className="work-star"><button type="button" aria-label="Chỉ phiếu đánh dấu" title="Chỉ phiếu đánh dấu" aria-pressed={!!filters.starred}
                  onClick={() => apply({ starred: filters.starred ? '' : '1' })}>{filters.starred ? '★' : '☆'}</button></th>
                {columns.map(column => <th scope="col" key={column} className={columnClass(column)}>{receiptColumns[column]}</th>)}
              </tr>
              {access.admin && rows.length > 0 && list.data.completedTotalMinor != null && <tr className="work-total">
                <td colSpan={leading + (moneyAt < 0 ? columns.length : moneyAt)}>Tổng phiếu đã nhập hàng
                  {moneyAt < 0 && ': ' + receiptMoney(list.data.completedTotalMinor)}</td>
                {moneyAt >= 0 && <td className="numeric" data-label={receiptColumns.totalMinor}>{receiptMoney(list.data.completedTotalMinor)}</td>}
                {moneyAt >= 0 && moneyAt < columns.length - 1 && <td colSpan={columns.length - 1 - moneyAt} />}
              </tr>}</thead><tbody>{rows.map(row => <Fragment key={row.id}>
                <tr data-open={openReceipt === row.id || undefined} onClick={rowClick(() => goTo(row.id))}>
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
