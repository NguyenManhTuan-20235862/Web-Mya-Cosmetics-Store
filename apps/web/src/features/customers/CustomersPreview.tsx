import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ListPagination, listPageSizes } from '../../app/ListPagination.js';
import { ListSearch } from '../../app/ListSearch.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { CustomerPreviewDetail } from './CustomerPreviewDetail.js';
import { CustomerPreviewEditor, CustomerPreviewGroup } from './CustomerPreviewDialogs.js';
import { CustomerPreviewFilters, type UpdateCustomerParams } from './CustomerPreviewFilters.js';
import {
  customerCreators, customerPreviewDate, customerSearchFields, filterCustomers, money, sampleCustomerGroups, sampleCustomers,
  type CustomerFields, type CustomerListRow, type CustomerPreviewRecord, type CustomerSearch,
} from './customer-preview-data.js';
import './customers-preview.css';

type EditTarget = { type: 'new' | 'group' } | { type: 'edit' | 'tax'; code: string };
const iconActions = [['more', 'Thao tác khác'], ['columns', 'Hiển thị cột'], ['settings', 'Cài đặt'], ['help', 'Trợ giúp']] as const;

export default function CustomersPreview() {
  const [params, setParams] = useSearchParams();
  const [customers, setCustomers] = useState(sampleCustomers);
  const [groups, setGroups] = useState(sampleCustomerGroups);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [desktopFiltersHidden, setDesktopFiltersHidden] = useState(false);
  const [dialog, setDialog] = useState<EditTarget | null>(null);
  const nextCode = useRef(sampleCustomers.length + 1);
  const returnFocus = useRef<HTMLElement>(null);
  const filterId = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const results = filterCustomers(customers, params);
  const totals = results.reduce((sum, { customer, sales, net }) =>
    ({ debt: sum.debt + customer.debt, sales: sum.sales + sales, net: sum.net + net }), { debt: 0, sales: 0, net: 0 });
  const pageSize = listPageSizes.find(size => String(size) === params.get('pageSize')) ?? listPageSizes[0];
  const pageCount = Math.max(1, Math.ceil(results.length / pageSize));
  const requested = Number(params.get('page'));
  const page = Number.isSafeInteger(requested) ? Math.min(pageCount, Math.max(1, requested)) : 1;
  const visible = results.slice((page - 1) * pageSize, page * pageSize);
  const search = Object.fromEntries(customerSearchFields.map(([key]) => [key, params.get(key) ?? ''])) as CustomerSearch;
  const toggleLabel = desktopFiltersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc';
  const targetCustomer = dialog && 'code' in dialog ? customers.find(customer => customer.code === dialog.code) : undefined;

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

  const updateFilters: UpdateCustomerParams = changes => changeParams({ ...changes, page: null }, 'q' in changes);

  function openDialog(target: EditTarget) {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialog(target);
  }

  function saveCustomer(fields: CustomerFields, requestedCode: string) {
    if (targetCustomer) {
      setCustomers(current => current.map(customer => customer.code === targetCustomer.code ? { ...customer, ...fields } : customer));
    } else {
      const existingCodes = new Set(customers.map(customer => customer.code.toUpperCase()));
      let code = requestedCode.toUpperCase();
      if (code && existingCodes.has(code)) return 'Mã khách hàng đã được sử dụng.';
      while (!code || existingCodes.has(code)) {
        code = 'KH' + String(nextCode.current++).padStart(6, '0');
      }
      const newCustomer: CustomerPreviewRecord = {
        ...fields, code, created: customerPreviewDate, creator: customerCreators[0], active: true, debt: 0, transactions: [],
      };
      setCustomers(current => [newCustomer, ...current]);
      changeParams({ page: null });
    }
    setDialog(null);
  }

  function saveGroup(name: string) {
    if (groups.some(group => group.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'))) return false;
    setGroups(current => [...current, name]);
    setDialog(null);
    return true;
  }

  return (
    <div className="customer-preview list-layout viewport-workspace" data-desktop-filters-hidden={desktopFiltersHidden}>
      <header className="page-heading customer-page-heading"><h1>Khách hàng</h1><p>Dữ liệu mẫu</p></header>
      <div className="list-toolbar" data-preview="true">
        <ListSearch label="Tìm khách hàng" panelLabel="Tìm kiếm nâng cao khách hàng" fields={customerSearchFields}
          moreFields={[]} values={search} onQuery={value => updateFilters({ q: value || null })}
          onSearch={values => updateFilters(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim() || null])))} />
        <button type="button" className="button secondary list-filter-toggle" aria-controls={filterId} aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen(value => !value)}>Bộ lọc</button>
        <div className="list-toolbar-actions" role="group" aria-label="Thao tác khách hàng">
          <button type="button" className="button" onClick={() => openDialog({ type: 'new' })}>
            <ListToolbarIcon name="plus" /> Khách hàng
          </button>
          <button type="button" className="button secondary" disabled><ListToolbarIcon name="import" /> Import file</button>
          {iconActions.map(([icon, label]) => <button key={icon} type="button" className="button secondary list-toolbar-icon-button"
            aria-label={label} title={label} disabled><ListToolbarIcon name={icon} /></button>)}
        </div>
      </div>
      <div className="list-filter-slot">
        <button type="button" className="button secondary list-desktop-filter-toggle" aria-label={toggleLabel} title={toggleLabel}
          aria-controls={filterId} aria-expanded={!desktopFiltersHidden} onClick={() => setDesktopFiltersHidden(value => !value)}>
          <span className="list-filter-chevron" aria-hidden="true" />
        </button>
        <CustomerPreviewFilters id={filterId} open={filtersOpen} groups={groups} params={params} update={updateFilters}
          onCreateGroup={() => openDialog({ type: 'group' })} canReset={[...params.keys()].some(key => key !== 'page' && key !== 'pageSize')}
          onReset={() => setParams(params.has('pageSize') ? { pageSize: String(pageSize) } : {})} />
      </div>
      <section className="customer-results" aria-label="Danh sách khách hàng">
        <div className="table-scroll customer-scroll" ref={scroll} role="region" aria-label="Bảng khách hàng có thể cuộn" tabIndex={0}>
          <CustomerTable rows={visible} totals={totals} onEdit={(code, type) => openDialog({ code, type })}
            onToggleStatus={code => setCustomers(current => current.map(customer =>
              customer.code === code ? { ...customer, active: !customer.active } : customer))} />
          {!visible.length && <p className="customer-empty" role="status">Không có khách hàng phù hợp.</p>}
        </div>
        <ListPagination label="Phân trang khách hàng" itemLabel="khách hàng" page={page} pageCount={pageCount}
          pageSize={pageSize} total={results.length} onPage={value => changeParams({ page: value === 1 ? null : String(value) })}
          onPageSize={value => changeParams({ page: null, pageSize: value === listPageSizes[0] ? null : String(value) })} />
      </section>
      {dialog?.type === 'group' ? <CustomerPreviewGroup onSave={saveGroup} onClose={() => setDialog(null)} returnFocus={returnFocus} />
        : dialog && <CustomerPreviewEditor customer={targetCustomer} groups={groups} taxOnly={dialog.type === 'tax'}
          onSave={saveCustomer} onClose={() => setDialog(null)} returnFocus={returnFocus} />}
    </div>
  );
}

function CustomerTable({ rows, totals, onEdit, onToggleStatus }: {
  rows: CustomerListRow[]; totals: { debt: number; sales: number; net: number };
  onEdit: (code: string, type: 'edit' | 'tax') => void; onToggleStatus: (code: string) => void;
}) {
  const [selected, setSelected] = useState(() => new Set<string>());
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const detailId = useId();
  const selectedCount = rows.filter(({ customer }) => selected.has(customer.code)).length;
  const allSelected = rows.length > 0 && selectedCount === rows.length;

  function selectRows(codes: string[], selected: boolean) {
    setSelected(previous => {
      const next = new Set(previous);
      for (const code of codes) {
        if (selected) next.add(code);
        else next.delete(code);
      }
      return next;
    });
  }
  const toggleDetail = (code: string) => setExpandedCode(value => value === code ? null : code);
  return (
    <table className="data-table customer-table">
      <colgroup><col className="customer-check-col" /><col className="customer-code-col" /><col /><col className="customer-phone-col" />
        <col className="customer-money-col" span={2} /><col className="customer-net-col" /></colgroup>
      <thead><tr>
        <th scope="col" className="customer-check-cell"><label className="customer-check">
          <input type="checkbox" checked={allSelected} disabled={!rows.length} aria-label="Chọn tất cả khách hàng trên trang"
            ref={input => { if (input) input.indeterminate = selectedCount > 0 && !allSelected; }}
            onChange={event => selectRows(rows.map(({ customer }) => customer.code), event.currentTarget.checked)} />
        </label></th>
        <th scope="col">Mã khách hàng</th><th scope="col">Tên khách hàng</th><th scope="col">Điện thoại</th>
        <th scope="col" className="numeric">Nợ hiện tại</th><th scope="col" className="numeric">Tổng bán</th>
        <th scope="col" className="numeric">Tổng bán trừ trả hàng</th>
      </tr></thead>
      {rows.length > 0 && <tbody className="customer-table-total"><tr>
        <th scope="row" colSpan={4} aria-label="Tổng các khách hàng trong danh sách" />
        <td className="numeric">{money(totals.debt)}</td><td className="numeric">{money(totals.sales)}</td><td className="numeric">{money(totals.net)}</td>
      </tr></tbody>}
      {rows.map(({ customer, sales, net }) => {
        const expanded = expandedCode === customer.code;
        return (
          <tbody key={customer.code} data-expanded={expanded}>
            <tr className="customer-row" data-checked={selected.has(customer.code)} onClick={event => {
              if (event.target instanceof Element && !event.target.closest('button, input, label')) toggleDetail(customer.code);
            }}>
              <td className="customer-check-cell"><label className="customer-check">
                <input type="checkbox" aria-label={`Chọn ${customer.code}`} checked={selected.has(customer.code)}
                  onChange={event => selectRows([customer.code], event.currentTarget.checked)} />
              </label></td>
              <td><button type="button" className="customer-code" aria-expanded={expanded} aria-controls={expanded ? detailId : undefined}
                onClick={() => toggleDetail(customer.code)}>{customer.code}</button></td>
              <td className="customer-name">{customer.name}</td><td>{customer.phone}</td>
              <td className="numeric">{money(customer.debt)}</td><td className="numeric">{money(sales)}</td><td className="numeric">{money(net)}</td>
            </tr>
            {expanded && <tr><td className="customer-detail-cell" colSpan={7}>
              <CustomerPreviewDetail id={detailId} customer={customer}
                onEdit={() => onEdit(customer.code, 'edit')} onInvoice={() => onEdit(customer.code, 'tax')}
                onToggleStatus={() => onToggleStatus(customer.code)} />
            </td></tr>}
          </tbody>
        );
      })}
    </table>
  );
}
