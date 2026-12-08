import { useId, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { useSearchParams } from 'react-router';
import { ListPagination, listPageSizes } from '../../app/ListPagination.js';
import { ListSearch } from '../../app/ListSearch.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { CashbookFilters, type UpdateCashFilters } from './CashbookFilters.js';
import { CashVoucherDetail } from './CashVoucherDetail.js';
import { CashCancelDialog, CashVoucherEditor } from './CashVoucherEditor.js';
import {
  cashDateText, cashFund, cashMoney, cashPeriod, cashResults, cashSearchFields, cashStaff, funds, sampleVouchers,
  signedValue, type CashVoucher, type VoucherDraft, type VoucherKind,
} from './cashbook-preview-data.js';
import './cashbook-preview.css';

const iconActions = [['columns', 'Hiển thị cột'], ['settings', 'Cài đặt'], ['help', 'Trợ giúp']] as const;
const columns = ['Mã phiếu', 'Thời gian', 'Loại thu chi', 'Người nộp/nhận', 'Giá trị'] as const;
type DialogTarget = { type: 'create'; kind: VoucherKind } | { type: 'edit' | 'cancel'; code: string };

export default function CashbookPreview() {
  const [params, setParams] = useSearchParams();
  const [vouchers, setVouchers] = useState(sampleVouchers);
  const [dialog, setDialog] = useState<DialogTarget | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersHidden, setFiltersHidden] = useState(false);
  const filterId = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const codeSequence = useRef(1);
  const fund = cashFund(params);
  const { rows, opening, income, expense, balance } = cashResults(vouchers, params);
  const pageSize = listPageSizes.find(size => String(size) === params.get('pageSize')) ?? listPageSizes[0];
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);
  const target = dialog && 'code' in dialog ? vouchers.find(voucher => voucher.code === dialog.code) : undefined;
  const search = { q: params.get('q') ?? '', note: params.get('note') ?? '' };

  useLayoutEffect(() => { if (scroll.current) scroll.current.scrollTop = 0; }, [params]);

  function changeParams(changes: Record<string, string | null>, replace = false) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      return next;
    }, { replace });
  }
  const updateFilters: UpdateCashFilters = (changes, replace) => changeParams({ ...changes, page: null }, replace);

  function openDialog(value: DialogTarget, trigger: HTMLElement) {
    opener.current = trigger;
    setDialog(value);
  }

  function saveVoucher(draft: VoucherDraft) {
    if (target) {
      setVouchers(current => current.map(voucher => voucher.code === target.code ? { ...voucher, ...draft, code: voucher.code } : voucher));
    } else {
      const existing = new Set(vouchers.map(voucher => voucher.code));
      let code = draft.code.toUpperCase();
      if (existing.has(code)) return 'Mã phiếu đã được sử dụng.';
      const prefix = draft.kind === 'receipt' ? 'PT' : 'PC';
      while (!code || existing.has(code)) code = prefix + String(codeSequence.current++).padStart(6, '0');
      setVouchers(current => [{ ...draft, code, creator: cashStaff[0], debt: 'none', status: 'paid' }, ...current]);
      const keep = new URLSearchParams();
      if (fund !== 'cash') keep.set('fund', fund);
      if (params.has('pageSize')) keep.set('pageSize', String(pageSize));
      const { from, to } = cashPeriod(params);
      const day = draft.date.slice(0, 10);
      if ((from && day < from) || (to && day > to)) keep.set('period', 'all');
      else for (const key of ['period', 'from', 'to']) {
        const value = params.get(key);
        if (value) keep.set(key, value);
      }
      setParams(keep);
    }
    setDialog(null);
  }

  const dialogCallbacks = { onClose: () => setDialog(null), opener, fallback: createButton };

  return <div className="cashbook-preview list-layout viewport-workspace" data-desktop-filters-hidden={filtersHidden}>
    <header className="page-heading cash-heading">
      <h1>{fund === 'all' ? 'Sổ quỹ tổng hợp' : 'Sổ quỹ ' + funds[fund].toLocaleLowerCase('vi')}</h1>
      <p>Dữ liệu mẫu</p>
    </header>
    <div className="list-toolbar" data-preview="true">
      <ListSearch label="Tìm phiếu" panelLabel="Tìm kiếm nâng cao sổ quỹ" fields={cashSearchFields} moreFields={[]}
        values={search} onQuery={q => updateFilters({ q: q || null }, true)}
        onSearch={values => updateFilters({ q: values.q.trim() || null, note: values.note.trim() || null })} />
      <button className="button secondary list-filter-toggle" type="button" aria-controls={filterId} aria-expanded={filtersOpen}
        onClick={() => setFiltersOpen(value => !value)}>Bộ lọc</button>
      <div className="list-toolbar-actions" role="group" aria-label="Thao tác sổ quỹ">
        <button className="button" type="button" ref={createButton}
          onClick={event => openDialog({ type: 'create', kind: 'receipt' }, event.currentTarget)}><ListToolbarIcon name="plus" /> Phiếu thu</button>
        <button className="button secondary" type="button"
          onClick={event => openDialog({ type: 'create', kind: 'expense' }, event.currentTarget)}><ListToolbarIcon name="plus" /> Phiếu chi</button>
        <button className="button secondary" type="button" disabled title="Xuất file chỉ hiển thị trong bản xem thử"><ListToolbarIcon name="export" /> Xuất file</button>
        {iconActions.map(([icon, label]) => <button key={icon} className="button secondary list-toolbar-icon-button" type="button"
          aria-label={label} title={label} disabled><ListToolbarIcon name={icon} /></button>)}
      </div>
    </div>
    <div className="list-filter-slot">
      <button className="button secondary list-desktop-filter-toggle" type="button" aria-controls={filterId}
        aria-label={filtersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc'} aria-expanded={!filtersHidden} onClick={() => setFiltersHidden(value => !value)}>
        <span className="list-filter-chevron" aria-hidden="true" />
      </button>
      <CashbookFilters id={filterId} open={filtersOpen} fund={fund} params={params} update={updateFilters}
        onReset={() => setParams(params.has('pageSize') ? { pageSize: String(pageSize) } : {})} />
    </div>
    <div className="cash-results">
      <section className="cash-summary" aria-label="Tổng hợp sổ quỹ">
        <dl>
          {([['Quỹ đầu kỳ', opening, 'opening'], ['Tổng thu', income, 'income'], ['Tổng chi', expense, 'expense'], ['Tồn quỹ', balance, 'balance']] as const)
            .map(([label, value, key]) => <div key={key} data-value={key}><dt>{label}</dt><dd>{cashMoney(value)}</dd></div>)}
        </dl>
      </section>
      <section className="cash-list" aria-label="Kết quả tìm phiếu">
        <CashTable rows={visible} scroll={scroll}
          onEdit={(code, trigger) => openDialog({ type: 'edit', code }, trigger)}
          onCancel={(code, trigger) => openDialog({ type: 'cancel', code }, trigger)} />
        <ListPagination page={page} pageCount={pageCount} pageSize={pageSize} total={rows.length} label="Phân trang sổ quỹ" itemLabel="phiếu"
          onPage={value => changeParams({ page: value === 1 ? null : String(value) })}
          onPageSize={value => changeParams({ page: null, pageSize: value === listPageSizes[0] ? null : String(value) })} />
      </section>
    </div>
    {dialog?.type === 'create' && (
      <CashVoucherEditor {...dialogCallbacks} kind={dialog.kind} fund={fund === 'all' ? 'cash' : fund} showFund={fund === 'all'} onSave={saveVoucher} />
    )}
    {dialog?.type === 'edit' && target && (
      <CashVoucherEditor {...dialogCallbacks} kind={target.kind} fund={target.fund} showFund={false} voucher={target} onSave={saveVoucher} />
    )}
    {dialog?.type === 'cancel' && target && <CashCancelDialog {...dialogCallbacks} voucher={target} onConfirm={() => {
      setVouchers(current => current.map(voucher => voucher.code === target.code ? { ...voucher, status: 'canceled' } : voucher));
      setDialog(null);
    }} />}
  </div>;
}

function CashTable({ rows, scroll, onEdit, onCancel }: {
  rows: CashVoucher[]; scroll: Ref<HTMLDivElement>; onEdit: (code: string, trigger: HTMLElement) => void; onCancel: (code: string, trigger: HTMLElement) => void;
}) {
  const [checked, setChecked] = useState(() => new Set<string>());
  const [favorites, setFavorites] = useState(() => new Set<string>());
  const [expanded, setExpanded] = useState<string | null>(null);
  const detailId = useId();
  const checkedCount = rows.filter(row => checked.has(row.code)).length;
  const allChecked = rows.length > 0 && checkedCount === rows.length;
  const toggleDetail = (code: string) => setExpanded(current => current === code ? null : code);

  function select(codes: string[], active: boolean) {
    setChecked(current => {
      const next = new Set(current);
      for (const code of codes) {
        if (active) next.add(code);
        else next.delete(code);
      }
      return next;
    });
  }

  return <div ref={scroll} className="table-scroll cash-table-scroll" tabIndex={0} role="region" aria-label="Bảng sổ quỹ có thể cuộn">
    <table className="data-table cash-table" aria-label="Danh sách phiếu thu chi">
      <colgroup><col className="cash-icon-col" /><col className="cash-icon-col" /><col className="cash-code-col" />
        <col className="cash-time-col" /><col /><col className="cash-partner-col" /><col className="cash-value-col" /></colgroup>
      <thead><tr>
        <th scope="col" className="cash-cell-icon"><label className="cash-check">
          <input type="checkbox" aria-label="Chọn tất cả phiếu trên trang" checked={allChecked} disabled={!rows.length}
            ref={input => { if (input) input.indeterminate = checkedCount > 0 && !allChecked; }}
            onChange={event => select(rows.map(row => row.code), event.currentTarget.checked)} />
        </label></th>
        <th scope="col" className="cash-cell-icon" aria-label="Đánh dấu"><ListToolbarIcon name="star" /></th>
        {columns.map(column => <th key={column} scope="col" className={column === 'Giá trị' ? 'numeric' : undefined}>{column}</th>)}
      </tr></thead>
      {!rows.length && <tbody><tr><td colSpan={columns.length + 2} className="cash-empty">Không có phiếu phù hợp.</td></tr></tbody>}
      {rows.map(voucher => {
        const { code } = voucher;
        const opened = expanded === code;
        return <tbody key={code} data-expanded={opened}>
          <tr className="cash-row" data-checked={checked.has(code)} onClick={event => {
            if (event.target instanceof Element && !event.target.closest('button, input, label')) toggleDetail(code);
          }}>
            <td className="cash-cell-icon"><label className="cash-check">
              <input type="checkbox" aria-label={'Chọn ' + code} checked={checked.has(code)}
                onChange={event => select([code], event.currentTarget.checked)} />
            </label></td>
            <td className="cash-cell-icon"><button type="button" className="cash-star" aria-label={'Đánh dấu ' + code}
              aria-pressed={favorites.has(code)} onClick={() => setFavorites(current => {
                const next = new Set(current);
                if (next.has(code)) next.delete(code);
                else next.add(code);
                return next;
              })}><ListToolbarIcon name="star" /></button></td>
            <td><button className="cash-code" type="button" aria-expanded={opened} aria-controls={opened ? detailId : undefined}
              onClick={() => toggleDetail(code)}>{code}</button></td>
            <td>{cashDateText(voucher.date)}</td><td className="cash-wrap">{voucher.category}</td>
            <td className="cash-wrap">{voucher.partner.name}</td><td className="numeric">{cashMoney(signedValue(voucher))}</td>
          </tr>
          {opened && <tr><td colSpan={columns.length + 2} className="cash-detail-cell">
            <CashVoucherDetail id={detailId} voucher={voucher} onEdit={trigger => onEdit(code, trigger)} onCancel={trigger => onCancel(code, trigger)} />
          </td></tr>}
        </tbody>;
      })}
    </table>
  </div>;
}

