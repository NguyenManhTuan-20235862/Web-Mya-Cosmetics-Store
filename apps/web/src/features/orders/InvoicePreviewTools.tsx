import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { ListSearch } from '../../app/ListSearch.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { invoiceCheckGroups, invoiceSelectFilters, type InvoiceCheckKey, type InvoiceSelectKey } from './invoice-preview-data.js';
import { invoiceCreatePath } from './invoice-preview-paths.js';

const searchFields = [
  ['q', 'Theo mã hóa đơn'], ['item', 'Theo mã, tên hàng'], ['customer', 'Theo mã, tên, số điện thoại khách hàng'],
] as const;
const moreFields = [['returnCode', 'Theo mã trả hàng']] as const;
export type InvoiceSearchValues = Record<(typeof searchFields | typeof moreFields)[number][0], string>;
export const invoiceDateFilters = {
  issued: { mode: 'period', from: 'from', to: 'to', label: 'Thời gian', preset: 'Tháng này' },
  delivery: { mode: 'deliveryPeriod', from: 'deliveryFrom', to: 'deliveryTo', label: 'Thời gian giao hàng', preset: 'Toàn thời gian' },
} as const;
type DateFilter = typeof invoiceDateFilters[keyof typeof invoiceDateFilters];
export type InvoiceFilterKey = keyof InvoiceSearchValues | InvoiceCheckKey | InvoiceSelectKey | DateFilter['mode' | 'from' | 'to'];
type ReadFilter = (key: InvoiceFilterKey) => string;
type WriteFilter = (key: InvoiceFilterKey, value: string) => void;

const iconActions = [
  ['more', 'Thao tác khác'], ['columns', 'Hiển thị cột'], ['settings', 'Cài đặt'], ['help', 'Trợ giúp'],
] as const;

export function InvoicePreviewToolbar({ filterId, filtersOpen, onToggle, values, onQuery, onSearch }: {
  filterId: string; filtersOpen: boolean; onToggle: () => void; values: InvoiceSearchValues;
  onQuery: (value: string) => void; onSearch: (values: InvoiceSearchValues) => void;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const { search } = useLocation();
  const createMenu = useRef<HTMLDivElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!createOpen) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !createMenu.current?.contains(event.target)) setCreateOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [createOpen]);

  return (
    <div className="list-toolbar" data-preview="true">
      <ListSearch label="Tìm hóa đơn" panelLabel="Tìm kiếm nâng cao hóa đơn" fields={searchFields} moreFields={moreFields}
        values={values} onQuery={onQuery} onSearch={onSearch} />
      <button type="button" className="button secondary list-filter-toggle" aria-controls={filterId}
        aria-expanded={filtersOpen} onClick={onToggle}>Bộ lọc</button>
      <div className="list-toolbar-actions" role="group" aria-label="Thao tác hóa đơn">
        <div className="invoice-create-menu" ref={createMenu} onKeyDown={event => {
          if (createOpen && event.key === 'Escape') {
            event.preventDefault();
            setCreateOpen(false);
            createButton.current?.focus();
          }
        }}>
          <button ref={createButton} type="button" className="button" aria-expanded={createOpen} aria-controls={menuId}
            onClick={() => setCreateOpen(open => !open)}>
            <ListToolbarIcon name="plus" /> Tạo mới <ListToolbarIcon name="chevron" />
          </button>
          <div id={menuId} className="list-toolbar-popover invoice-create-options" hidden={!createOpen}>
            <Link to={{ pathname: invoiceCreatePath, search }} className="button secondary">Tạo hóa đơn bán</Link>
          </div>
        </div>
        <button type="button" className="button secondary" disabled><ListToolbarIcon name="import" /> Import file</button>
        <button type="button" className="button secondary" disabled>
          <ListToolbarIcon name="export" /> Xuất file <ListToolbarIcon name="chevron" />
        </button>
        {iconActions.map(([icon, label]) => (
          <button key={icon} type="button" className="button secondary list-toolbar-icon-button" aria-label={label} title={label} disabled>
            <ListToolbarIcon name={icon} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function InvoicePreviewFilters({ id, open, read, checked, canReset, onChange, onCheck, onReset }: {
  id: string; open: boolean; read: ReadFilter; checked: (key: InvoiceCheckKey) => ReadonlySet<string>; canReset: boolean;
  onChange: WriteFilter; onCheck: (key: InvoiceCheckKey, option: string, enabled: boolean) => void; onReset: () => void;
}) {
  const [shippingStatus, partner, ...otherSelects] = invoiceSelectFilters;
  return (
    <aside id={id} className="list-filter-panel invoice-filter-panel" aria-label="Bộ lọc hóa đơn" data-expanded={open}>
      <InvoiceDateRange filter={invoiceDateFilters.issued} read={read} onChange={onChange} />
      {invoiceCheckGroups.map(({ key, label, options }) => (
        <fieldset className="invoice-filter-group" key={key}>
          <legend>{label}</legend>
          {Object.entries(options).map(([option, caption]) => (
            <label className="invoice-filter-choice" key={option}>
              <input type="checkbox" checked={checked(key).has(option)}
                onChange={event => onCheck(key, option, event.currentTarget.checked)} />
              {caption}
            </label>
          ))}
        </fieldset>
      ))}
      <InvoiceSelect filter={shippingStatus} read={read} onChange={onChange} />
      <InvoiceSelect filter={partner} read={read} onChange={onChange} />
      <InvoiceDateRange filter={invoiceDateFilters.delivery} read={read} onChange={onChange} />
      {otherSelects.map(filter => <InvoiceSelect key={filter.key} filter={filter} read={read} onChange={onChange} />)}
      {canReset && <button type="button" className="button secondary" onClick={onReset}>Xóa bộ lọc</button>}
    </aside>
  );
}

function InvoiceSelect({ filter, read, onChange }: {
  filter: typeof invoiceSelectFilters[number]; read: ReadFilter; onChange: WriteFilter;
}) {
  const id = useId();
  const value = read(filter.key);
  return (
    <div className="field">
      <div className="invoice-filter-label">
        <label htmlFor={id}>{filter.label}</label>
        {filter.key === 'channel' && <button type="button" className="invoice-channel-create" disabled>Tạo mới</button>}
      </div>
      <select id={id} value={value} data-placeholder={!value} onChange={event => onChange(filter.key, event.target.value)}>
        <option value="">{filter.hint}</option>
        {filter.options.map(option => <option key={option} value={option}>{option}</option>)}
      </select>
    </div>
  );
}

function InvoiceDateRange({ filter, read, onChange }: { filter: DateFilter; read: ReadFilter; onChange: WriteFilter }) {
  const group = useId();
  const custom = read(filter.mode) === 'custom' || Boolean(read(filter.from) || read(filter.to));
  return (
    <fieldset className="invoice-filter-group">
      <legend>{filter.label}</legend>
      <label className="list-date-choice">
        <input type="radio" name={group} checked={!custom} onChange={() => onChange(filter.mode, '')} />
        <span className="list-date-control">{filter.preset} <span aria-hidden="true">›</span></span>
      </label>
      <label className="list-date-choice">
        <input type="radio" name={group} checked={custom} onChange={() => onChange(filter.mode, 'custom')} />
        <span className="list-date-control">Tùy chỉnh <span className="list-calendar-mark" aria-hidden="true" /></span>
      </label>
      {custom && (
        <div className="invoice-filter-dates">
          <label className="field">Từ ngày
            <input type="date" value={read(filter.from)} onChange={event => onChange(filter.from, event.target.value)} />
          </label>
          <label className="field">Đến ngày
            <input type="date" value={read(filter.to)} onChange={event => onChange(filter.to, event.target.value)} />
          </label>
        </div>
      )}
    </fieldset>
  );
}
