import { Link } from 'react-router';
import { ListSearch } from '../../app/ListSearch.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { creators, receiptStatuses, type ReceiptStatus } from './receiving-preview-data.js';

export const receiptFilterKeys = ['q', 'item', 'supplier', 'status', 'period', 'creator', 'invoice', 'receiver', 'from', 'to'] as const;
export type ReceiptFilterKey = typeof receiptFilterKeys[number];
type ReadFilter = (key: ReceiptFilterKey) => string;
type WriteFilter = (key: ReceiptFilterKey, value: string) => void;

const advancedFields = [
  ['q', 'Theo mã phiếu nhập'], ['item', 'Theo mã, tên hàng'], ['supplier', 'Theo mã, tên NCC'],
] as const;
const moreFields = [['invoice', 'Theo số hóa đơn đầu vào']] as const;
type SearchValues = Record<'q' | 'item' | 'supplier' | 'invoice', string>;
const extraActions = [['columns', 'Hiển thị cột'], ['settings', 'Cài đặt'], ['help', 'Trợ giúp']] as const;

export function ReceiptPreviewToolbar({ createPath, search, filterId, filtersOpen, value, onToggle, onQuery, onSearch }: {
  createPath: string;
  search: string;
  filterId: string;
  filtersOpen: boolean;
  value: ReadFilter;
  onToggle: () => void;
  onQuery: (value: string) => void;
  onSearch: (value: SearchValues) => void;
}) {
  return (
    <div className="list-toolbar" data-preview="true">
      <ListSearch label="Tìm phiếu nhập" panelLabel="Tìm kiếm nâng cao phiếu nhập" fields={advancedFields}
        moreFields={moreFields} values={{ q: value('q'), item: value('item'), supplier: value('supplier'), invoice: value('invoice') }}
        onQuery={onQuery} onSearch={onSearch} />
      <button type="button" className="button secondary list-filter-toggle" aria-controls={filterId}
        aria-expanded={filtersOpen} onClick={onToggle}>Bộ lọc</button>
      <div className="list-toolbar-actions" role="group" aria-label="Thao tác phiếu nhập">
        <Link className="button" to={{ pathname: createPath, search }}>
          <ListToolbarIcon name="plus" /> Tạo phiếu nhập
        </Link>
        <button type="button" className="button secondary" disabled>
          <ListToolbarIcon name="export" /> Xuất file <ListToolbarIcon name="chevron" />
        </button>
        {extraActions.map(([icon, label]) => (
          <button type="button" key={icon} className="button secondary list-toolbar-icon-button" aria-label={label} title={label} disabled>
            <ListToolbarIcon name={icon} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ReceiptPreviewFilters({ id, open, value, status, onFilter, onStatus, onReset, canReset }: {
  id: string;
  open: boolean;
  value: ReadFilter;
  status: ReadonlySet<string>;
  onFilter: WriteFilter;
  onStatus: (status: ReceiptStatus, checked: boolean) => void;
  onReset: () => void;
  canReset: boolean;
}) {
  const custom = value('period') === 'custom' || Boolean(value('from') || value('to'));
  return (
    <aside id={id} className="list-filter-panel receipt-preview-filters" aria-label="Bộ lọc phiếu nhập" data-expanded={open}>
      <fieldset className="receipt-filter-group">
        <legend>Trạng thái</legend>
        {(Object.keys(receiptStatuses) as ReceiptStatus[]).map(key => (
          <label key={key} className="receipt-status-choice">
            <input type="checkbox" checked={status.has(key)} onChange={event => onStatus(key, event.target.checked)} />
            {receiptStatuses[key]}
          </label>
        ))}
      </fieldset>
      <fieldset className="receipt-filter-group">
        <legend>Thời gian</legend>
        <label className="list-date-choice">
          <input type="radio" name={`${id}-period`} checked={!custom} onChange={() => onFilter('period', '')} />
          <span className="list-date-control">Tháng này <span aria-hidden="true">›</span></span>
        </label>
        <label className="list-date-choice">
          <input type="radio" name={`${id}-period`} checked={custom} onChange={() => onFilter('period', 'custom')} />
          <span className="list-date-control">Tùy chỉnh <span className="list-calendar-mark" aria-hidden="true" /></span>
        </label>
        {custom && (
          <div className="receipt-filter-date-range">
            <label className="field">Từ ngày<input type="date" value={value('from')} onChange={event => onFilter('from', event.target.value)} /></label>
            <label className="field">Đến ngày<input type="date" value={value('to')} onChange={event => onFilter('to', event.target.value)} /></label>
          </div>
        )}
      </fieldset>
      <label className="field">Người tạo
        <select value={value('creator')} onChange={event => onFilter('creator', event.target.value)}>
          <option value="">Chọn người tạo</option>
          {creators.map(item => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label className="field">Số hóa đơn đầu vào
        <input type="search" placeholder="Theo số hóa đơn đầu vào" value={value('invoice')} maxLength={100}
          onChange={event => onFilter('invoice', event.target.value)} />
      </label>
      <label className="field">Người nhập
        <select value={value('receiver')} onChange={event => onFilter('receiver', event.target.value)}>
          <option value="">Chọn người nhập</option>
          {creators.map(item => <option key={item}>{item}</option>)}
        </select>
      </label>
      {canReset && <button type="button" className="button secondary" onClick={onReset}>Xóa bộ lọc</button>}
    </aside>
  );
}
