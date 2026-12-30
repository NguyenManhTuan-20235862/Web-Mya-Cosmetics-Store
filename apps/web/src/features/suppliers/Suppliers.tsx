import {PartyImport} from '../common-files/PartyImport.js';
import { SupplierDebt, debtMoney } from './SupplierDebt.js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { useSearchParams } from 'react-router';
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { FilterDate } from '../../app/FilterDate.js';
import { rowClick } from '../../app/row-click.js';
import { WorkFilterButton, WorkSearch } from '../../app/WorkSearch.js';
import { periodGroups, periodRange, type ReportPeriod } from '../reports/report-periods.js';
import { MoneyInput } from '../../app/MoneyInput.js';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { PurchaseSettingsLink } from '../purchase-settings/purchase-settings-link.js';
import { SupplierEditor, SupplierGroupEditor } from './SupplierEditor.js';
import { supplierCode, supplierKeys, supplierResult, useSupplierGroups, type PageSize, type Supplier, type SupplierKeys } from './supplier-directory.js';
import { allowedColumns, columnLabels, columnValue, defaultColumns, isMoneyColumn, SupplierColumnsControl, SupplierExport, useSupplierColumns, type Column } from './SupplierListControls.js';
import { SupplierReceiptHistory } from './SupplierReceiptHistory.js';
import '../../app/filter-box.css';
import './suppliers.css';

export const suppliersPath = '/purchase/suppliers';

const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const dateText = (value: string | null) => value ? dateFormat.format(new Date(value)) : '—';
const pageSizes = [10, 20, 50, 100] as const;
const noRanges = { grossMinVnd: '', grossMaxVnd: '', debtMinVnd: '', debtMaxVnd: '' };
const rangeGroups = [['Tổng mua', 'grossMinVnd', 'grossMaxVnd'], ['Nợ hiện tại', 'debtMinVnd', 'debtMaxVnd']] as const;
const cleanSearch = (text: string) => text.trim().normalize('NFC').slice(0, 100);
type Edit = { record?: Supplier; invoiceFocus?: boolean; opener: HTMLElement | null };

function Retry({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return <div className="supplier-state">
    <p className="status-error" role="alert">{error.message}</p>
    <button type="button" className="button secondary" onClick={onRetry}>Thử lại</button>
  </div>;
}

function Field({ label, value, wide }: { label: string; value: string | null | undefined; wide?: boolean }) {
  return <div className={wide ? 'work-wide' : undefined}><dt>{label}</dt><dd data-empty={!value || undefined}>{value || 'Chưa có'}</dd></div>;
}

function SupplierDetails({ id, accountId, keys, canManage, canViewReceipts, canViewReturns, debtEnabled, onEdit, sectionId }: {
  id: string; accountId: string; keys: SupplierKeys; canManage: boolean; canViewReceipts: boolean; canViewReturns: boolean; debtEnabled:boolean; sectionId: string;
  onEdit: (record: Supplier, invoice: boolean, opener: HTMLElement) => void;
}) {
  const detail = useQuery({
    queryKey: keys.detail(id), retry: false,
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/suppliers/{id}', { params: { path: { id } }, signal }),
      'Không tải được hồ sơ nhà cung cấp.'),
  });
  const row = detail.data;
  const hasInvoice = Boolean(row?.companyName || row?.taxCode || row?.identityNumber);
  const tabs = ['Thông tin', 'Lịch sử nhập/trả hàng', 'Nợ cần trả nhà cung cấp'];
  const [tab, setTab] = useState(0);
  const tabId = (index: number) => sectionId + '-tab-' + index;
  const panelId = (index: number) => sectionId + '-panel-' + index;
  return <section id={sectionId} className="supplier-detail" aria-label="Chi tiết nhà cung cấp">
    <div role="tablist" className="supplier-tabs" aria-label="Hồ sơ nhà cung cấp">
      {tabs.map((label, index) => <button key={label} type="button" role="tab" id={tabId(index)}
        aria-controls={panelId(index)} aria-selected={tab === index} tabIndex={tab === index ? 0 : -1}
        onClick={() => setTab(index)} onKeyDown={event => {
          const next = event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
            : event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'Home' ? 0
            : event.key === 'End' ? tabs.length - 1 : undefined;
          if (next === undefined) return;
          event.preventDefault(); setTab(next); document.getElementById(tabId(next))?.focus();
        }}>{label}</button>)}
    </div>
    <div role="tabpanel" id={panelId(0)} aria-labelledby={tabId(0)} hidden={tab !== 0} tabIndex={0}>
        {detail.isError && <Retry error={detail.error} onRetry={() => void detail.refetch()} />}
        {detail.isPending && <p className="supplier-state" role="status">Đang tải hồ sơ…</p>}
        {row && !detail.isError && <div className="supplier-profile">
          <div className="supplier-title"><h3>{row.name}</h3><span>{supplierCode(row)}</span></div>
          <dl className="supplier-meta">
            {canManage && <div><dt>Người tạo:</dt><dd>{row.createdByName || 'Chưa có'}</dd></div>}
            <div><dt>Ngày tạo:</dt><dd>{dateText(row.createdAt)}</dd></div>
            <div><dt>Nhóm nhà cung cấp:</dt><dd>{row.groupName ?? 'Chưa có'}</dd></div>
          </dl>
          {canManage && <>
            <dl className="supplier-fields">
              <Field label="Điện thoại" value={row.phone} /><Field label="Email" value={row.email} />
              <Field wide label="Địa chỉ" value={[row.address, row.ward, row.province].filter(Boolean).join(', ')} />
              {hasInvoice && <><Field label="Tên công ty" value={row.companyName} /><Field label="Mã số thuế" value={row.taxCode} />
                <Field label="Số CCCD/CMND" value={row.identityNumber} /></>}
            </dl>
            <button className="text-link" type="button" disabled={detail.isFetching}
              onClick={event => onEdit(row, true, event.currentTarget)}>{hasInvoice ? 'Sửa thông tin xuất hóa đơn' : 'Thêm thông tin xuất hóa đơn'}</button>
            <p className="supplier-note" data-empty={!row.notes || undefined}><ListToolbarIcon name="note" /><span>{row.notes || 'Chưa có ghi chú'}</span></p>
            <div className="supplier-foot"><button className="button" type="button" disabled={detail.isFetching}
              onClick={event => onEdit(row, false, event.currentTarget)}><ListToolbarIcon name="pencil" /> Chỉnh sửa</button></div>
          </>}
        </div>}
    </div>
    <div role="tabpanel" id={panelId(1)} aria-labelledby={tabId(1)} hidden={tab !== 1} tabIndex={0}>
        {tab === 1 && (canViewReceipts ? <SupplierReceiptHistory id={id} accountId={accountId} canViewReturns={canViewReturns} />
        : <p className="supplier-state">Bạn không có quyền xem lịch sử phiếu nhập.</p>)}
    </div>
    <div role="tabpanel" id={panelId(2)} aria-labelledby={tabId(2)} hidden={tab !== 2} tabIndex={0}>
      {tab===2&&debtEnabled?<SupplierDebt id={id} accountId={accountId}/>:<p className="supplier-state">{canManage
        ? 'Chưa có sổ công nợ nhà cung cấp được kết nối.'
        : 'Chưa hỗ trợ xem công nợ theo quyền của bạn.'}</p>}
    </div>
  </section>;
}

export function Suppliers({ accountId, canManage, canViewReceipts, canViewReturns, debtEnabled=false }: { accountId: string; canManage: boolean; canViewReceipts: boolean; canViewReturns: boolean; debtEnabled?:boolean }) {
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const profile = params.get('profile');
  const externalProfile = profile && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu.test(profile) ? profile : undefined;
  const keys = supplierKeys(accountId, canManage);
  const groups = useSupplierGroups(keys);
  const preference = useSupplierColumns(accountId, canManage, debtEnabled);
  const permitted = allowedColumns(canManage, debtEnabled);
  const configured = preference.data?.columns.filter(column => permitted.includes(column));
  const visible = configured?.length ? configured : defaultColumns(canManage, debtEnabled);
  const detailColumn: Column = visible.includes('name') ? 'name' : visible[0]!;
  const baseId = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const groupButton = useRef<HTMLButtonElement>(null);
  const [draftQuick, setDraftQuick] = useState('');
  const [quick, setQuick] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const [notes, setNotes] = useState('');
  const [groupId, setGroupId] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [selected, setSelected] = useState('');
  const [marked, setMarked] = useState<Set<string>>(() => new Set());
  const [editor, setEditor] = useState<Edit | null>(null);
  const [groupOpen, setGroupOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const [period, setPeriod] = useState('');
  const [from,setFrom]=useState(''),[to,setTo]=useState('');
  const [ranges,setRanges]=useState(noRanges);
  const [draftRanges,setDraftRanges]=useState(ranges);
  const [rangeError,setRangeError]=useState('');
  const filtered = { ...(quick && { q: quick }), ...(canManage && notes && { notes }), ...(groupId && { groupId }),
    ...(debtEnabled && { ...(from && {from}), ...(to && {to}), ...Object.fromEntries(Object.entries(ranges).filter(([,v])=>v!=='')) }) };
  const filter = { page, pageSize, ...filtered };
  const list = useQuery({
    queryKey: keys.list(filter), retry: false,
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/suppliers', { params: { query: filter }, signal }),
      'Không tải được danh sách nhà cung cấp.'),
  });
  const finance=useQuery({queryKey:['supplier-finance',accountId,filter],enabled:debtEnabled,retry:false,
    queryFn:async({signal})=>supplierResult(await api.GET('/api/v1/supplier-finance',{params:{query:filter},signal}),'Không tải được số mua và công nợ.')});
  const financeRows=new Map(finance.data?.items.map(row=>[row.id,row]));
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const text = cleanSearch(draftQuick);
      if (text !== quick) {
        setQuick(text); setPage(1);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draftQuick, quick]);

  function applyPeriod(preset: string, start: string, end: string) { setPeriod(preset); setFrom(start); setTo(end); resetPage(); }
  function clearFilters() {
    setQuick(''); setDraftQuick(''); setNotes(''); setGroupId(''); setRanges(noRanges); setDraftRanges(noRanges); setRangeError('');
    applyPeriod('', '', '');
  }
  function resetPage() { setPage(1); setSelected(''); setMarked(new Set()); setAnnouncement(''); }
  function closeEditor(reload: boolean) {
    const last = editor;
    setEditor(null);
    // An edit button is disabled while its detail refetches. Restore the
    // actual opener after the refresh, not just the profile's row trigger.
    const refreshed = reload && last?.record ? cache.invalidateQueries({ queryKey: keys.detail(last.record.id) }) : Promise.resolve();
    void refreshed.finally(() => requestAnimationFrame(() => {
      if (last?.opener?.isConnected && !(last.opener as HTMLButtonElement).disabled) last.opener.focus();
      else if (last?.record) document.getElementById(baseId + '-trigger-' + last.record.id)?.focus();
      else addButton.current?.focus();
    }));
  }
  function saveComplete(supplier: Supplier) {
    cache.setQueryData(keys.detail(supplier.id), supplier);
    void cache.invalidateQueries({ queryKey: keys.lists });
    void cache.invalidateQueries({queryKey:['supplier-finance',accountId]});
    void cache.invalidateQueries({ queryKey: ['product-supplier-picker'] });
    void cache.invalidateQueries({ queryKey: ['receiving-suppliers', accountId] });
    const wasEdit = Boolean(editor?.record);
    closeEditor(false);
    if (!wasEdit) clearFilters();
    setAnnouncement(wasEdit ? 'Đã lưu hồ sơ nhà cung cấp.' : 'Đã tạo ' + supplier.name + ' · ' + supplierCode(supplier) + '.');
  }

  /** Số cột chữ liền nhau kể từ `start`, để dòng tổng gộp thành một ô và không bẻ chữ. */
  const textRun = (start: number) => { const end = visible.findIndex((key, index) => index > start && isMoneyColumn(key)); return (end < 0 ? visible.length : end) - start; };
  const quickPending = cleanSearch(draftQuick) !== quick;
  const items = list.isError || quickPending ? [] : list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.min(10_000, Math.max(1, Math.ceil(total / pageSize)));
  const columns = visible.length + (canManage ? 1 : 0);
  const allMarked = items.length > 0 && items.every(row => marked.has(row.id));
  const markedOnPage = items.some(row => marked.has(row.id));
  const limit = 5000;
  const activeFilters = [groupId, debtEnabled && (from || to), debtEnabled && (ranges.grossMinVnd || ranges.grossMaxVnd),
    debtEnabled && (ranges.debtMinVnd || ranges.debtMaxVnd)].filter(Boolean).length;
  const hasFilters = Boolean(quick || notes || activeFilters);
  /** Áp dụng khi rời ô hoặc nhấn Enter; khoảng sai thì giữ kết quả cũ và báo ngay dưới ô. */
  function applyRanges() {
    const wrong = rangeGroups.find(([, min, max]) => [draftRanges[min], draftRanges[max]].some(v => v !== '' && !/^(0|-?[1-9][0-9]{0,17})$/u.test(v)) ||
      (draftRanges[min] && draftRanges[max] && BigInt(draftRanges[min]) > BigInt(draftRanges[max])));
    setRangeError(wrong?.[0] ?? '');
    if (wrong || JSON.stringify(draftRanges) === JSON.stringify(ranges)) return;
    setRanges(draftRanges); resetPage();
  }
  const rangeFields = ([name, min, max]: typeof rangeGroups[number], children?: ReactNode) => <fieldset key={name}>
    <legend>{name}</legend>
    {children && <span className="supplier-filter-sub">Giá trị</span>}
    <div className="supplier-range" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) applyRanges(); }}
      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); applyRanges(); } }}>{([[min, 'Từ'], [max, 'Tới']] as const).map(([key, edge]) => <label key={key}><span>{edge}</span>
      <MoneyInput aria-label={name + ' ' + edge.toLocaleLowerCase('vi') + ' (₫)'} placeholder="Nhập giá trị" signed={key.startsWith('debt')} value={draftRanges[key]}
        aria-invalid={rangeError === name || undefined} onValueChange={next => { setRangeError(''); setDraftRanges(old => ({ ...old, [key]: next })); }} /></label>)}</div>
    {rangeError === name && <p role="alert" className="status-error">Nhập số tiền hợp lệ; Từ không lớn hơn Tới.</p>}
    {children}
  </fieldset>;
  const value = (row: Supplier, column: Column) => isMoneyColumn(column)
    ? (financeRows.has(row.id) ? debtMoney(financeRows.get(row.id)![column]) : '—') : columnValue(row, column);

  function markPage() {
    setMarked(previous => {
      const next = new Set(previous);
      for (const row of items) {
        if (allMarked) next.delete(row.id);
        else if (next.size < limit) next.add(row.id);
      }
      return next;
    });
  }

  return <div className="supplier-page work-page filter-page">
    <header className="work-bar">
      <h1>Nhà cung cấp</h1>
      <WorkFilterButton open={filtersOpen} count={activeFilters} controls={baseId + '-filters'} onToggle={() => setFiltersOpen(open => !open)} />
      <WorkSearch label="Tìm nhà cung cấp" placeholder={canManage ? 'Theo mã, tên, số điện thoại' : 'Theo mã, tên'} value={draftQuick}
        onChange={next => { setDraftQuick(next); if (cleanSearch(next) !== cleanSearch(draftQuick)) resetPage(); }}
        fields={canManage ? [{ name: 'q', label: 'Theo mã, tên, số điện thoại', value: draftQuick }, { name: 'notes', label: 'Theo ghi chú', value: notes }] : []}
        onSearch={values => {
          setDraftQuick(values.q ?? ''); setQuick(cleanSearch(values.q ?? ''));
          if (values.notes !== undefined) setNotes(cleanSearch(values.notes));
          resetPage();
        }} />
      <div className="work-bar-actions">
        {canManage && <button ref={addButton} className="button secondary work-create" type="button"
          onClick={event => { setAnnouncement(''); setEditor({ opener: event.currentTarget }); }}>
          <ListToolbarIcon name="plus" /> Nhà cung cấp
        </button>}
        {canManage && <PartyImport kind="suppliers" onImported={()=>{void cache.invalidateQueries({queryKey:keys.lists});void cache.invalidateQueries({queryKey:['supplier-finance',accountId]});void cache.invalidateQueries({queryKey:['product-supplier-picker']});void cache.invalidateQueries({queryKey:['receiving-suppliers',accountId]});void cache.invalidateQueries({queryKey:['report-filter-options',accountId]});}}/>}
        {canManage && <SupplierExport ids={[...marked]} filters={filtered}
          disabled={!preference.isSuccess || list.isError || list.isPending || quickPending || (debtEnabled && (finance.isPending || finance.isError)) || (!marked.size && !total)} />}
        {preference.isPending && <span className="sr-only" role="status">Đang tải cấu hình cột…</span>}
        {preference.isError && <button className="button secondary" type="button"
          onClick={() => void preference.refetch()}>Tải lại cấu hình cột</button>}
        {preference.isSuccess && <SupplierColumnsControl columns={visible} accountId={accountId} canManage={canManage} finance={debtEnabled} />}
        {canManage && <PurchaseSettingsLink />}
      </div>
    </header>
    {externalProfile && <section className="work-external" aria-label="Hồ sơ từ phiếu nhập">
      <button type="button" className="button secondary" onClick={() => setParams(previous => {
        const next = new URLSearchParams(previous); next.delete('profile'); return next;
      }, { replace: true })}>Đóng hồ sơ</button>
      <SupplierDetails id={externalProfile} accountId={accountId} keys={keys} canManage={canManage}
        canViewReceipts={canViewReceipts} canViewReturns={canViewReturns} debtEnabled={debtEnabled} sectionId={baseId + '-external'}
        onEdit={(record, invoiceFocus, opener) => { setAnnouncement(''); setEditor({ record, invoiceFocus, opener }); }} />
    </section>}
    <div className="work-body">
      <aside className="work-filter" id={baseId + '-filters'} hidden={!filtersOpen} aria-label="Bộ lọc nhà cung cấp">
        <div className="work-filter-group supplier-filter-group">
          <label className="field"><span id={baseId + '-group-label'}>Nhóm nhà cung cấp</span>
            <select aria-labelledby={baseId + '-group-label'} value={groupId} disabled={!groups.data} onChange={event => { setGroupId(event.target.value); resetPage(); }}>
              <option value="">Tất cả các nhóm</option>
              {groups.data?.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
          </label>
          {canManage && <button ref={groupButton} className="text-link" type="button" aria-label="Tạo mới nhóm nhà cung cấp"
            onClick={() => setGroupOpen(true)}>Tạo mới</button>}
          {groups.isPending && <p role="status">Đang tải nhóm…</p>}
          {groups.isError && <><p className="status-error">Không tải được nhóm.</p>
            <button className="button secondary" type="button" onClick={() => void groups.refetch()}>Tải lại nhóm</button></>}
        </div>
        {debtEnabled && <>
          {rangeFields(rangeGroups[0], <FilterDate label="Thời gian" groups={periodGroups} preset={period} from={from} to={to}
            isValid={(start, end) => (!!start || !!end) && (!start || !end || start <= end)}
            onPreset={key => { const range = key ? periodRange(key as Exclude<ReportPeriod, 'custom'>) : { from: '', to: '' }; applyPeriod(key, range.from, range.to); }}
            onRange={(start, end) => applyPeriod('custom', start, end)} />)}
          {rangeFields(rangeGroups[1])}
        </>}
        {hasFilters && <button type="button" className="button secondary" onClick={clearFilters}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} title={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
        aria-expanded={filtersOpen} aria-controls={baseId + '-filters'} data-active={!filtersOpen && activeFilters > 0 || undefined}
        onClick={() => setFiltersOpen(open => !open)}><ListToolbarIcon name={filtersOpen ? 'chevronLeft' : 'chevronRight'} /></button>
      <section className="work-frame" aria-label="Danh sách nhà cung cấp">
        {canManage && marked.size > 0 && <div className="work-notice" data-tone="selected">
          <span role="status">Đã chọn {marked.size} nhà cung cấp{marked.size === limit ? ' (tối đa)' : ''}</span>
          <button className="button secondary" type="button" onClick={() => setMarked(new Set())}>Bỏ chọn tất cả</button>
        </div>}
        {notes && <div className="work-notice">
          <span>Đang lọc theo ghi chú: {notes}</span>
          <button className="button secondary" type="button" onClick={() => { setNotes(''); resetPage(); }}>Bỏ lọc ghi chú</button>
        </div>}
        {finance.isError && <div className="work-notice" data-tone="error">
          <p role="alert">{finance.error.message}</p>
          <button className="button secondary" type="button" onClick={() => void finance.refetch()}>Tải lại số tiền</button>
        </div>}
        <p role="status" className={announcement ? 'work-notice' : 'sr-only'} data-tone="success">{announcement}</p>
        {quickPending || list.isPending ? <p className="work-state" role="status">Đang tải nhà cung cấp…</p> :
          list.isError ? <div className="work-state">
            <p className="status-error" role="alert">{list.error.message}</p>
            <button type="button" className="button secondary" onClick={() => void list.refetch()}>Thử lại</button>
          </div> :
          <>
            <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng nhà cung cấp">
              <table className="work-table supplier-list" data-cards="">
                <thead>
                  <tr>
                    {canManage && <th scope="col" className="work-check"><input type="checkbox"
                      aria-label="Chọn tất cả dòng trên trang" checked={allMarked}
                      ref={node => { if (node) node.indeterminate = markedOnPage && !allMarked; }}
                      disabled={!items.length || (!allMarked && marked.size === limit)} onChange={markPage} /></th>}
                    {visible.map(column => <th key={column} scope="col" className={isMoneyColumn(column) ? 'numeric' : undefined}>{columnLabels[column]}</th>)}
                  </tr>
                  {debtEnabled && visible.some(isMoneyColumn) && <tr className="work-total">
                    {canManage && <td className="work-check" />}
                    {visible.map((column, index) => isMoneyColumn(column)
                      ? <td key={column} className="numeric" data-label={columnLabels[column]}>{finance.data ? debtMoney(finance.data.totals[column]) : '—'}</td>
                      : index > 0 && !isMoneyColumn(visible[index - 1]!) ? null
                      : <td key={column} colSpan={textRun(index)}>{index === visible.findIndex(key => !isMoneyColumn(key)) && <>Tổng theo bộ lọc <span className="supplier-hint">Chưa đối soát số dư đầu kỳ.</span></>}</td>)}
                  </tr>}
                </thead>
                <tbody>{items.map(row => {
                  const open = selected === row.id;
                  const detailId = baseId + '-detail-' + row.id;
                  return <Fragment key={row.id}>
                    <tr data-open={open || undefined} onClick={rowClick(() => setSelected(open ? '' : row.id))}>
                      {canManage && <td className="work-check"><input type="checkbox" aria-label={'Chọn ' + row.name}
                        checked={marked.has(row.id)} disabled={!marked.has(row.id) && marked.size === limit}
                        onChange={event => {
                          const checked = event.target.checked;
                          setMarked(previous => {
                            const next = new Set(previous);
                            if (checked && next.size < limit) next.add(row.id);
                            if (!checked) next.delete(row.id);
                            return next;
                          });
                        }} /></td>}
                      {visible.map(column => column === detailColumn
                        ? <th key={column} scope="row"><button type="button" className="work-row-button" id={baseId + '-trigger-' + row.id}
                          aria-label={column === 'name' ? undefined : 'Xem hồ sơ ' + row.name}
                          aria-expanded={open} aria-controls={open ? detailId : undefined}
                          onClick={() => setSelected(open ? '' : row.id)}>
                          {value(row, column)}
                        </button></th>
                        : <td key={column} className={isMoneyColumn(column) ? 'numeric' : ['code', 'phone', 'createdAt', 'taxCode', 'identityNumber'].includes(column) ? 'work-code' : undefined} data-label={columnLabels[column]}>
                          {value(row, column)}
                        </td>)}
                    </tr>
                    {open && <tr><td colSpan={columns} className="work-detail-cell">
                      <SupplierDetails id={row.id} accountId={accountId} keys={keys} canManage={canManage} canViewReceipts={canViewReceipts} canViewReturns={canViewReturns} debtEnabled={debtEnabled} sectionId={detailId}
                        onEdit={(record, invoiceFocus, opener) => { setAnnouncement(''); setEditor({ record, invoiceFocus, opener }); }} />
                    </td></tr>}
                  </Fragment>;
                })}</tbody>
              </table>
              {!items.length && <div className="work-state">{total && page > pages
                ? <><p>Trang này không còn dữ liệu.</p>
                  <button type="button" className="button secondary" onClick={() => setPage(pages)}>Về trang cuối</button></>
                : <p>{hasFilters ? 'Không tìm thấy nhà cung cấp phù hợp.' : 'Chưa có nhà cung cấp.'}</p>}</div>}
            </div>
            <ListPagination label="Phân trang nhà cung cấp" itemLabel="nhà cung cấp" page={Math.min(page, pages)} pageCount={pages}
              pageSize={pageSize} pageSizes={pageSizes} total={total}
              onPage={next => { setPage(next); setSelected(''); }}
              onPageSize={size => { setPageSize(size as PageSize); setPage(1); setSelected(''); }} />
          </>}
      </section>
    </div>
    {editor && canManage && <SupplierEditor keys={keys} restoreFocus
      {...(editor.record ? { record: editor.record } : {})} invoiceFocus={editor.invoiceFocus ?? false}
      onClose={() => closeEditor(true)} onSaved={saveComplete} />}
    {groupOpen && canManage && <SupplierGroupEditor keys={keys} onClose={() => setGroupOpen(false)} onSaved={group => {
      setGroupOpen(false); resetPage(); setGroupId(group.id);
      setAnnouncement('Đã tạo nhóm ' + group.name + '.');
      requestAnimationFrame(() => groupButton.current?.focus());
    }} />}
  </div>;
}
