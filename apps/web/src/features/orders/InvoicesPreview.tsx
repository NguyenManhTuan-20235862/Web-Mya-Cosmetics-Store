import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ListPagination, listPageSizes } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { InvoicePreviewDetail } from './InvoicePreviewDetail.js';
import { InvoicePreviewFilters, InvoicePreviewToolbar, invoiceDateFilters, type InvoiceFilterKey } from './InvoicePreviewTools.js';
import {
  formatInvoiceDate, formatInvoiceMoney as money, invoiceCheckGroups, invoicePreviewMonth, invoiceSelectFilters,
  invoiceStatuses, sampleInvoices, type InvoiceCheckKey, type SampleInvoice,
} from './invoice-preview-data.js';
import './invoices-preview.css';

const searchKeys = ['q', 'item', 'customer', 'returnCode'] as const;
const dateRanges = Object.values(invoiceDateFilters);
const filterKeys: readonly InvoiceFilterKey[] = [
  ...searchKeys,
  ...invoiceCheckGroups.map(group => group.key),
  ...invoiceSelectFilters.map(filter => filter.key),
  ...dateRanges.flatMap(range => [range.mode, range.from, range.to]),
];

function normalize(value: string) {
  return value.trim().toLocaleLowerCase('vi');
}

function matchesDate(date: string, from: string, to: string) {
  if (!from && !to) return true;
  return Boolean(date) && (!from || date >= from) && (!to || date <= to);
}

function defaultsFor(key: InvoiceCheckKey): readonly string[] {
  return invoiceCheckGroups.find(group => group.key === key)!.defaults;
}

function checkedValues(params: URLSearchParams, key: InvoiceCheckKey) {
  const values = params.get(key);
  return new Set(values === null ? defaultsFor(key) : values.split(',').filter(Boolean));
}

export default function InvoicesPreview() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [desktopFiltersHidden, setDesktopFiltersHidden] = useState(false);
  const filterId = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const read = (key: InvoiceFilterKey) => params.get(key) ?? '';
  const searchValues = { q: read('q'), item: read('item'), customer: read('customer'), returnCode: read('returnCode') };
  const query = normalize(searchValues.q);
  const item = normalize(searchValues.item);
  const customer = normalize(searchValues.customer);
  const phone = /^[\d\s+().-]+$/.test(customer) ? customer.replace(/\D/g, '') : '';
  const returnCode = normalize(searchValues.returnCode);
  const delivery = checkedValues(params, 'delivery');
  const status = checkedValues(params, 'status');
  const returns = checkedValues(params, 'returns');
  const checked = { delivery, status, returns };
  const from = read('from');
  const to = read('to');
  const useCustomPeriod = read('period') === 'custom' || Boolean(from || to);
  const deliveryFrom = read('deliveryFrom');
  const deliveryTo = read('deliveryTo');
  const selects = invoiceSelectFilters.map(({ key }) => [key, read(key)] as const).filter(([, value]) => Boolean(value));
  const filtered = sampleInvoices.filter(invoice =>
    delivery.has(invoice.delivery) && status.has(invoice.status) && returns.has(invoice.returnCode ? 'returned' : 'none') &&
    (useCustomPeriod ? matchesDate(invoice.date, from, to) : invoice.date.startsWith(invoicePreviewMonth)) &&
    matchesDate(invoice.deliveryDate, deliveryFrom, deliveryTo) &&
    selects.every(([key, value]) => invoice[key] === value) &&
    normalize(invoice.code).includes(query) && normalize(invoice.returnCode).includes(returnCode) &&
    (!item || invoice.items.some(line => normalize(`${line.sku} ${line.name}`).includes(item))) &&
    (!customer || normalize(`${invoice.customer.code} ${invoice.customer.name}`).includes(customer) ||
      (Boolean(phone) && invoice.customer.phone.replace(/\D/g, '').includes(phone))));
  const pageSize = listPageSizes.find(size => String(size) === params.get('pageSize')) ?? listPageSizes[0];
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const requested = Number(params.get('page'));
  const page = Number.isSafeInteger(requested) ? Math.min(pageCount, Math.max(1, requested)) : 1;
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const subtotal = filtered.reduce((sum, invoice) => sum + invoice.subtotal, 0);
  const toggleLabel = desktopFiltersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc';

  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [params]);

  function changeParams(changes: Partial<Record<InvoiceFilterKey | 'page' | 'pageSize', string | null>>, replace = false) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      return next;
    }, { replace });
  }

  function changeFilter(key: InvoiceFilterKey, value: string) {
    const preset = !value && dateRanges.find(range => range.mode === key);
    if (preset) {
      changeParams({ [preset.mode]: null, [preset.from]: null, [preset.to]: null, page: null });
    } else {
      changeParams({ [key]: value || null, page: null }, key === 'q');
    }
  }

  function changeChecked(key: InvoiceCheckKey, option: string, enabled: boolean) {
    const values = new Set(checked[key]);
    if (enabled) values.add(option);
    else values.delete(option);
    const defaults = defaultsFor(key);
    const isDefault = values.size === defaults.length && defaults.every(value => values.has(value));
    changeParams({ [key]: isDefault ? null : Array.from(values).join(','), page: null });
  }

  function clearFilters() {
    const changes = Object.fromEntries(filterKeys.map(key => [key, null]));
    changeParams({ ...changes, page: null });
  }

  return (
    <div className="invoice-preview list-layout viewport-workspace" data-desktop-filters-hidden={desktopFiltersHidden}>
      <header className="page-heading invoice-page-heading"><h1>Hóa đơn</h1><p>Dữ liệu mẫu</p></header>
      <InvoicePreviewToolbar filterId={filterId} filtersOpen={filtersOpen} onToggle={() => setFiltersOpen(open => !open)}
        values={searchValues} onQuery={value => changeFilter('q', value)}
        onSearch={values => {
          const changes = Object.fromEntries(searchKeys.map(key => [key, values[key].trim() || null]));
          changeParams({ ...changes, page: null });
        }} />
      <div className="list-filter-slot">
        <button type="button" className="button secondary list-desktop-filter-toggle" aria-label={toggleLabel}
          title={toggleLabel} aria-controls={filterId} aria-expanded={!desktopFiltersHidden}
          onClick={() => setDesktopFiltersHidden(hidden => !hidden)}>
          <span className="list-filter-chevron" aria-hidden="true" />
        </button>
        <InvoicePreviewFilters id={filterId} open={filtersOpen} read={read} checked={key => checked[key]}
          canReset={filterKeys.some(key => params.has(key))} onChange={changeFilter} onCheck={changeChecked} onReset={clearFilters} />
      </div>
      <section className="invoice-results" aria-label="Danh sách hóa đơn">
        <div className="table-scroll invoice-scroll" ref={scroll} role="region" aria-label="Bảng hóa đơn có thể cuộn" tabIndex={0}>
          <InvoiceTable rows={visible} subtotal={subtotal} />
          {!visible.length && <p className="invoice-message" role="status">Không có hóa đơn phù hợp.</p>}
        </div>
        <ListPagination label="Phân trang hóa đơn" itemLabel="hóa đơn" page={page} pageCount={pageCount}
          pageSize={pageSize} total={filtered.length} onPage={next => changeParams({ page: next === 1 ? null : String(next) })}
          onPageSize={size => changeParams({ page: null, pageSize: size === listPageSizes[0] ? null : String(size) })} />
      </section>
    </div>
  );
}

function InvoiceTable({ rows, subtotal }: { rows: SampleInvoice[]; subtotal: number }) {
  const [selected, setSelected] = useState(() => new Set<string>());
  const [starred, setStarred] = useState(() => new Set<string>());
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const detailId = useId();
  const selectedCount = rows.filter(row => selected.has(row.code)).length;
  const allSelected = rows.length > 0 && selectedCount === rows.length;

  function selectRows(codes: string[], check: boolean) {
    setSelected(previous => {
      const next = new Set(previous);
      for (const code of codes) {
        if (check) next.add(code);
        else next.delete(code);
      }
      return next;
    });
  }

  function toggleStar(code: string) {
    setStarred(previous => {
      const next = new Set(previous);
      if (!next.delete(code)) next.add(code);
      return next;
    });
  }

  function toggleDetails(code: string) {
    setExpandedCode(previous => previous === code ? null : code);
  }

  return (
    <table className="data-table invoice-table">
      <colgroup>
        <col className="invoice-control-col" span={2} />
        <col className="invoice-code-col" /><col className="invoice-time-col" /><col className="invoice-code-col" span={2} />
        <col /><col className="invoice-money-col" span={2} /><col className="invoice-status-col" />
      </colgroup>
      <thead><tr>
        <th scope="col" className="invoice-row-control">
          <label className="invoice-check">
            <input type="checkbox" aria-label="Chọn tất cả hóa đơn trên trang" checked={allSelected} disabled={!rows.length}
              ref={input => { if (input) input.indeterminate = selectedCount > 0 && !allSelected; }}
              onChange={event => selectRows(rows.map(row => row.code), event.currentTarget.checked)} />
          </label>
        </th>
        <th scope="col" className="invoice-row-control" aria-label="Đánh dấu sao"><ListToolbarIcon name="star" /></th>
        <th scope="col">Mã hóa đơn</th><th scope="col">Thời gian</th><th scope="col">Mã trả hàng</th>
        <th scope="col">Mã KH</th><th scope="col">Khách hàng</th><th scope="col" className="numeric">Tổng tiền hàng</th>
        <th scope="col" className="numeric">Giảm giá</th><th scope="col">Trạng thái</th>
      </tr></thead>
      {rows.length > 0 && (
        <tbody className="invoice-table-total"><tr>
          <th scope="row" colSpan={7} aria-label="Tổng tiền hàng của các hóa đơn hiện tại" />
          <td className="numeric">{money(subtotal)}</td><td colSpan={2} />
        </tr></tbody>
      )}
      {rows.map(invoice => {
        const expanded = expandedCode === invoice.code;
        return (
          <tbody key={invoice.code} data-expanded={expanded}>
            <tr className="invoice-row" data-checked={selected.has(invoice.code)} onClick={event => {
              if (event.target instanceof Element && !event.target.closest('button, input, label')) toggleDetails(invoice.code);
            }}>
              <td className="invoice-row-control"><label className="invoice-check">
                <input type="checkbox" aria-label={`Chọn ${invoice.code}`} checked={selected.has(invoice.code)}
                  onChange={event => selectRows([invoice.code], event.currentTarget.checked)} />
              </label></td>
              <td className="invoice-row-control">
                <button type="button" className="invoice-star" aria-label={`Đánh dấu sao ${invoice.code}`}
                  aria-pressed={starred.has(invoice.code)} onClick={() => toggleStar(invoice.code)}>
                  <ListToolbarIcon name="star" />
                </button>
              </td>
              <td><button type="button" className="invoice-code" aria-expanded={expanded}
                aria-controls={expanded ? detailId : undefined} onClick={() => toggleDetails(invoice.code)}>{invoice.code}</button></td>
              <td><time dateTime={`${invoice.date}T${invoice.time}:00+07:00`}>
                {formatInvoiceDate(new Date(invoice.date))} {invoice.time}
              </time></td>
              <td>{invoice.returnCode || '—'}</td><td>{invoice.customer.code}</td><td>{invoice.customer.name}</td>
              <td className="numeric">{money(invoice.subtotal)}</td><td className="numeric">{money(invoice.discount)}</td>
              <td><span className="invoice-status" data-status={invoice.status}>{invoiceStatuses[invoice.status]}</span></td>
            </tr>
            {expanded && <tr><td className="invoice-detail-cell" colSpan={10}><InvoicePreviewDetail invoice={invoice} id={detailId} /></td></tr>}
          </tbody>
        );
      })}
    </table>
  );
}
