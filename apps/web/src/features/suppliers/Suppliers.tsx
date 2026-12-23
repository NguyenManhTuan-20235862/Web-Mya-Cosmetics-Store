import { SupplierDebt, debtMoney } from './SupplierDebt.js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { useSearchParams } from 'react-router';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { PurchaseSettingsLink } from '../purchase-settings/purchase-settings-link.js';
import { SupplierEditor, SupplierGroupEditor } from './SupplierEditor.js';
import { supplierCode, supplierKeys, supplierResult, useSupplierGroups, type PageSize, type Supplier, type SupplierKeys } from './supplier-directory.js';
import { allowedColumns, columnLabels, columnValue, defaultColumns, SupplierColumnsControl, SupplierExport, useSupplierColumns, type Column } from './SupplierListControls.js';
import { SupplierReceiptHistory } from './SupplierReceiptHistory.js';
import './suppliers.css';

export const suppliersPath = '/purchase/suppliers';

const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const dateText = (value: string | null) => value ? dateFormat.format(new Date(value)) : '—';
const pageSizes = [10, 20, 50, 100] as const;
const cleanSearch = (text: string) => text.trim().normalize('NFC').slice(0, 100);
type Edit = { record?: Supplier; invoiceFocus?: boolean; opener: HTMLElement | null };

function Retry({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return <div className="supplier-state">
    <p className="status-error" role="alert">{error.message}</p>
    <button type="button" className="button secondary" onClick={onRetry}>Thử lại</button>
  </div>;
}

function Line({ term, value }: { term: string; value?: string | null | undefined }) {
  return <div><dt>{term}</dt><dd>{value || '—'}</dd></div>;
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
  const tabs = ['Thông tin', 'Lịch sử nhập/trả hàng', 'Nợ cần trả NCC'];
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
          <dl>
            <Line term="Tên nhà cung cấp" value={row.name} />
            <Line term="Mã nhà cung cấp" value={supplierCode(row)} />
            <Line term="Nhóm nhà cung cấp" value={row.groupName ?? 'Không có nhóm'} />
            <Line term="Ngày tạo" value={dateText(row.createdAt)} />
            {canManage && <>
              <Line term="Điện thoại" value={row.phone} />
              <Line term="Email" value={row.email} />
              <Line term="Địa chỉ" value={row.address} />
              <Line term="Ghi chú" value={row.notes} />
            </>}
          </dl>
          {canManage && <div className="supplier-invoice">
            <h3>Thông tin xuất hóa đơn</h3>
            <dl><Line term="Tên công ty" value={row.companyName} /><Line term="Mã số thuế" value={row.taxCode} />
              <Line term="Số CCCD/CMND" value={row.identityNumber} /></dl>
            <div className="supplier-actions">
              <button className="button secondary" type="button" disabled={detail.isFetching}
                onClick={event => onEdit(row, false, event.currentTarget)}>Chỉnh sửa</button>
              <button className="button secondary" type="button" disabled={detail.isFetching}
                onClick={event => onEdit(row, true, event.currentTarget)}>
                {row.companyName || row.taxCode || row.identityNumber ? 'Sửa thông tin xuất hóa đơn' : 'Thêm thông tin xuất hóa đơn'}
              </button>
            </div>
          </div>}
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
  const preference = useSupplierColumns(accountId, canManage);
  const permitted = allowedColumns(canManage);
  const configured = preference.data?.columns.filter(column => permitted.includes(column));
  const visible = configured?.length ? configured : defaultColumns(canManage);
  const detailColumn: Column = visible.includes('name') ? 'name' : visible[0]!;
  const baseId = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const groupButton = useRef<HTMLButtonElement>(null);
  const [draftQuick, setDraftQuick] = useState('');
  const [quick, setQuick] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [draftNotes, setDraftNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [groupId, setGroupId] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [selected, setSelected] = useState('');
  const [marked, setMarked] = useState<Set<string>>(() => new Set());
  const [editor, setEditor] = useState<Edit | null>(null);
  const [groupOpen, setGroupOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const [from,setFrom]=useState(''),[to,setTo]=useState('');
  const filter = { page, pageSize, ...(quick && { q: quick }), ...(canManage && notes && { notes }), ...(groupId && { groupId }) };
  const list = useQuery({
    queryKey: keys.list(filter), retry: false,
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/suppliers', { params: { query: filter }, signal }),
      'Không tải được danh sách nhà cung cấp.'),
  });
  const finance=useQuery({queryKey:['supplier-finance',accountId,filter,from,to],enabled:debtEnabled&&(!from||!to||from<=to),retry:false,
    queryFn:async({signal})=>supplierResult(await api.GET('/api/v1/supplier-finance',{params:{query:{...filter,...(from?{from}:{}),...(to?{to}:{})}},signal}),'Không tải được số mua và công nợ.')});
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

  function resetPage() { setPage(1); setSelected(''); setMarked(new Set()); setAnnouncement(''); }
  function closeEditor(reload: boolean) {
    const last = editor;
    setEditor(null);
    if (reload && last?.record) void cache.invalidateQueries({ queryKey: keys.detail(last.record.id) });
    requestAnimationFrame(() => {
      if (last?.opener?.isConnected && !(last.opener as HTMLButtonElement).disabled) last.opener.focus();
      else if (last?.record) document.getElementById(baseId + '-trigger-' + last.record.id)?.focus();
      else addButton.current?.focus();
    });
  }
  function saveComplete(supplier: Supplier) {
    cache.setQueryData(keys.detail(supplier.id), supplier);
    void cache.invalidateQueries({ queryKey: keys.lists });
    void cache.invalidateQueries({ queryKey: ['product-supplier-picker'] });
    void cache.invalidateQueries({ queryKey: ['receiving-suppliers', accountId] });
    const wasEdit = Boolean(editor?.record);
    closeEditor(false);
    if (!wasEdit) {
      setQuick(''); setDraftQuick(''); setNotes(''); setDraftNotes(''); setGroupId(''); resetPage();
    }
    setAnnouncement(wasEdit ? 'Đã lưu hồ sơ nhà cung cấp.' : 'Đã tạo ' + supplier.name + ' · ' + supplierCode(supplier) + '.');
  }

  const quickPending = cleanSearch(draftQuick) !== quick;
  const items = list.isError || quickPending ? [] : list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.min(10_000, Math.max(1, Math.ceil(total / pageSize)));
  const columns = visible.length + (canManage ? 1 : 0)+(debtEnabled?3:0);
  const allMarked = items.length > 0 && items.every(row => marked.has(row.id));
  const markedOnPage = items.some(row => marked.has(row.id));
  const filtered = { ...(quick && { q: quick }), ...(notes && { notes }), ...(groupId && { groupId }) };
  const limit = 5000;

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

  return <div className="supplier-page">
    <header className="supplier-header">
      <div><p className="supplier-eyebrow">Mua hàng</p><h1>Nhà cung cấp</h1><p className="supplier-hint">Danh bạ đối tác cung cấp hàng cho cửa hàng.</p></div>
      {canManage && <button ref={addButton} className="button" type="button"
        onClick={event => { setAnnouncement(''); setEditor({ opener: event.currentTarget }); }}>
        <span aria-hidden="true">＋</span> Thêm nhà cung cấp
      </button>}
    </header>
    {externalProfile && <section className="card" aria-label="Hồ sơ từ phiếu nhập">
      <button type="button" className="button secondary" onClick={() => setParams(previous => {
        const next = new URLSearchParams(previous); next.delete('profile'); return next;
      }, { replace: true })}>Đóng hồ sơ</button>
      <SupplierDetails id={externalProfile} accountId={accountId} keys={keys} canManage={canManage}
        canViewReceipts={canViewReceipts} canViewReturns={canViewReturns} debtEnabled={debtEnabled} sectionId={baseId + '-external'}
        onEdit={(record, invoiceFocus, opener) => { setAnnouncement(''); setEditor({ record, invoiceFocus, opener }); }} />
    </section>}
    <div className="supplier-layout">
      <aside className="card supplier-filter" aria-label="Bộ lọc nhà cung cấp">
        <h2>Bộ lọc</h2>
        <label className="field"><span id={baseId + '-group-label'}>Lọc theo nhóm</span>
          <select aria-labelledby={baseId + '-group-label'} value={groupId} disabled={!groups.data} onChange={event => { setGroupId(event.target.value); resetPage(); }}>
            <option value="">Tất cả nhóm</option>
            {groups.data?.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </label>
        {groups.isPending && <p role="status">Đang tải nhóm…</p>}
        {groups.isError && <div><p className="status-error">Không tải được nhóm.</p>
          <button className="button secondary" type="button" onClick={() => void groups.refetch()}>Tải lại nhóm</button>
        </div>}
        {canManage && <button ref={groupButton} className="button secondary" type="button"
          onClick={() => setGroupOpen(true)}>Tạo nhóm nhà cung cấp</button>}
      </aside>
      <section className="card supplier-results" aria-label="Danh sách nhà cung cấp">
        <form className="supplier-search" role="search" onSubmit={event => {
          event.preventDefault();
          setQuick(cleanSearch(draftQuick));
          setNotes(advanced ? cleanSearch(draftNotes) : notes);
          resetPage();
        }}>
          <label className="field">Tìm nhà cung cấp
            <input type="search" maxLength={100} placeholder={canManage ? 'Theo mã, tên, số điện thoại' : 'Theo mã, tên'}
              value={draftQuick} onChange={event => {
                const next = event.target.value;
                setDraftQuick(next);
                if (cleanSearch(next) !== cleanSearch(draftQuick)) resetPage();
              }} />
          </label>
          {canManage && <button className="button secondary" type="button" aria-expanded={advanced} aria-controls={baseId + '-advanced'}
            onClick={() => setAdvanced(open => !open)}>Tìm nâng cao</button>}
          {canManage && <div className="supplier-advanced" id={baseId + '-advanced'} hidden={!advanced}>
            <label className="field">Theo ghi chú<input type="text" maxLength={100} value={draftNotes}
              onChange={event => setDraftNotes(event.target.value)} /></label>
            <button className="button" type="submit">Tìm kiếm</button>
          </div>}
        </form>
        <div className="supplier-list-tools">
          <div className="supplier-actions">
            {preference.isPending && <span role="status">Đang tải cấu hình cột…</span>}
            {preference.isError && <button className="button secondary" type="button"
              onClick={() => void preference.refetch()}>Tải lại cấu hình cột</button>}
            {canManage && <PurchaseSettingsLink />}
            {preference.isSuccess && <SupplierColumnsControl columns={visible} accountId={accountId} canManage={canManage} />}
            {canManage && <SupplierExport ids={[...marked]} filters={filtered}
              disabled={!preference.isSuccess || list.isError || list.isPending || quickPending || (!marked.size && !total)} />}
          </div>
          {canManage && marked.size > 0 && <div className="supplier-actions">
            <span role="status">Đã chọn {marked.size} nhà cung cấp{marked.size === limit ? ' (tối đa)' : ''}</span>
            <button className="button secondary" type="button" onClick={() => setMarked(new Set())}>Bỏ chọn tất cả</button>
          </div>}
        </div>
        {notes && <div className="supplier-active-filter">
          <span>Đang lọc theo ghi chú</span>
          <button className="button secondary" type="button" onClick={() => { setNotes(''); setDraftNotes(''); resetPage(); }}>Bỏ lọc ghi chú</button>
        </div>}
        {debtEnabled&&<div className="supplier-actions">
          <label>Từ ngày mua<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
          <label>Đến ngày mua<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
          {finance.data&&<p>Tổng lọc: mua {debtMoney(finance.data.totals.grossVnd)} · mua ròng {debtMoney(finance.data.totals.netVnd)} · nợ ghi nhận {debtMoney(finance.data.totals.debtVnd)}</p>}
          <p>Chưa đối soát số dư đầu kỳ.</p>{finance.isError&&<p role="alert">{finance.error.message}</p>}
        </div>}
        <p role="status" className={announcement ? 'supplier-announcement' : 'sr-only'}>{announcement}</p>
        {quickPending || list.isPending ? <p className="supplier-state" role="status">Đang tải nhà cung cấp…</p> :
          list.isError ? <Retry error={list.error} onRetry={() => void list.refetch()} /> :
          <>
            <div className="supplier-table-scroll" tabIndex={0} role="region" aria-label="Bảng nhà cung cấp">
              <table className="supplier-table">
                <thead><tr>
                  {canManage && <th scope="col" className="supplier-check"><input type="checkbox"
                    aria-label="Chọn tất cả dòng trên trang" checked={allMarked}
                    ref={node => { if (node) node.indeterminate = markedOnPage && !allMarked; }}
                    disabled={!items.length || (!allMarked && marked.size === limit)} onChange={markPage} /></th>}
                  {visible.map(column => <th key={column} scope="col">{columnLabels[column]}</th>)}{debtEnabled&&<><th>Tổng mua</th><th>Mua trừ trả hàng</th><th>Nợ ghi nhận</th></>}
                </tr></thead>
                <tbody>{items.map(row => {
                  const open = selected === row.id;
                  const detailId = baseId + '-detail-' + row.id;
                  return <Fragment key={row.id}>
                    <tr data-open={open || undefined}>
                      {canManage && <td className="supplier-check"><input type="checkbox" aria-label={'Chọn ' + row.name}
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
                        ? <th key={column} scope="row"><button type="button" className="supplier-row-button" id={baseId + '-trigger-' + row.id}
                          aria-label={column === 'name' ? undefined : 'Xem hồ sơ ' + row.name}
                          aria-expanded={open} aria-controls={open ? detailId : undefined}
                          onClick={() => setSelected(open ? '' : row.id)}>
                          <span aria-hidden="true">{open ? '▾' : '▸'}</span>{columnValue(row, column)}
                        </button></th>
                        : <td key={column} className={column === 'code' && row.code ? 'supplier-code' : undefined}>
                          {columnValue(row, column)}
                        </td>)}
                      {debtEnabled&&<>{(['grossVnd','netVnd','debtVnd'] as const).map(field=><td key={field}>{financeRows.has(row.id)?debtMoney(financeRows.get(row.id)![field]):'—'}</td>)}</>}
                    </tr>
                    {open && <tr><td colSpan={columns} className="supplier-detail-cell">
                      <SupplierDetails id={row.id} accountId={accountId} keys={keys} canManage={canManage} canViewReceipts={canViewReceipts} canViewReturns={canViewReturns} debtEnabled={debtEnabled} sectionId={detailId}
                        onEdit={(record, invoiceFocus, opener) => { setAnnouncement(''); setEditor({ record, invoiceFocus, opener }); }} />
                    </td></tr>}
                  </Fragment>;
                })}</tbody>
              </table>
            </div>
            {!items.length && <p className="supplier-state">{total && page > pages
              ? 'Trang này không còn dữ liệu. Quay về trang trước.'
              : quick || notes || groupId ? 'Không tìm thấy nhà cung cấp phù hợp.' : 'Chưa có nhà cung cấp.'}</p>}
            <div className="supplier-pagination" aria-label="Phân trang nhà cung cấp">
              <span>{items.length ? 'Đang xem ' + ((page - 1) * pageSize + 1) + '–' + ((page - 1) * pageSize + items.length) + ' / ' : 'Tổng: '}{total} nhà cung cấp</span>
              <div className="supplier-actions">
                <label><span id={baseId + '-page-size-label'}>Số dòng mỗi trang</span> <select aria-labelledby={baseId + '-page-size-label'} value={pageSize} onChange={event => {
                  setPageSize(Number(event.target.value) as PageSize); setPage(1); setSelected('');
                }}>
                  {pageSizes.map(size => <option key={size} value={size}>{size}</option>)}
                </select></label>
                <button type="button" className="button secondary" disabled={page <= 1}
                  onClick={() => { setPage(current => Math.max(1, Math.min(pages, current - 1))); setSelected(''); }}>Trang trước</button>
                <button type="button" className="button secondary" disabled={page >= pages}
                  onClick={() => { setPage(current => Math.min(pages, current + 1)); setSelected(''); }}>Trang sau</button>
              </div>
            </div>
          </>}
      </section>
    </div>
    {editor && canManage && <SupplierEditor keys={keys}
      {...(editor.record ? { record: editor.record } : {})} invoiceFocus={editor.invoiceFocus ?? false}
      onClose={() => closeEditor(true)} onSaved={saveComplete} />}
    {groupOpen && canManage && <SupplierGroupEditor keys={keys} onClose={() => setGroupOpen(false)} onSaved={group => {
      setGroupOpen(false); resetPage(); setGroupId(group.id);
      setAnnouncement('Đã tạo nhóm ' + group.name + '.');
      requestAnimationFrame(() => groupButton.current?.focus());
    }} />}
  </div>;
}
