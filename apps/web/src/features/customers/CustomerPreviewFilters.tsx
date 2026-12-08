import { useId } from 'react';
import { customerAreas, customerCreators, customerGenders, customerTypes, type CustomerDateField } from './customer-preview-data.js';

export type UpdateCustomerParams = (changes: Record<string, string | null>) => void;
type FilterProps = { params: URLSearchParams; update: UpdateCustomerParams };

function DateRange({ field, label, params, update }: FilterProps & { field: CustomerDateField; label: string }) {
  const id = useId();
  const modeKey = field + 'Mode', startKey = field + 'From', endKey = field + 'To';
  const from = params.get(startKey) ?? '', to = params.get(endKey) ?? '';
  const custom = params.get(modeKey) === 'custom' || Boolean(from || to);
  return (
    <fieldset className="customer-filter-group">
      <legend>{label}</legend>
      <label className="list-date-choice">
        <input type="radio" name={id} checked={!custom}
          onChange={() => update({ [modeKey]: null, [startKey]: null, [endKey]: null })} />
        <span className="list-date-control">Toàn thời gian <span aria-hidden="true">›</span></span>
      </label>
      <label className="list-date-choice">
        <input type="radio" name={id} checked={custom} onChange={() => update({ [modeKey]: 'custom' })} />
        <span className="list-date-control">Tùy chỉnh <span className="list-calendar-mark" aria-hidden="true" /></span>
      </label>
      {custom && <div className="customer-date-values">
        <label className="field">Từ ngày<input type="date" value={from} max={to || undefined}
          onChange={event => update({ [startKey]: event.target.value || null })} /></label>
        <label className="field">Đến ngày<input type="date" value={to} min={from || undefined}
          onChange={event => update({ [endKey]: event.target.value || null })} /></label>
      </div>}
    </fieldset>
  );
}

function Choices({ label, field, options, defaultValue = '', params, update }: FilterProps & {
  label: string; field: string; options: Record<string, string>; defaultValue?: string;
}) {
  const value = params.get(field) ?? defaultValue;
  return (
    <fieldset className="customer-filter-group">
      <legend>{label}</legend>
      <div className="customer-filter-choices">
        {Object.entries(options).map(([key, name]) => (
          <button key={key} type="button" className="button secondary" aria-pressed={value === key}
            onClick={() => update({ [field]: key === defaultValue ? null : key })}>{name}</button>
        ))}
      </div>
    </fieldset>
  );
}

function NumberRange({ field, label, params, update }: FilterProps & { field: 'sales' | 'debt'; label: string }) {
  return (
    <div className="customer-number-range" role="group" aria-label={label}>
      {([['Min', 'Từ'], ['Max', 'Tới']] as const).map(([suffix, caption]) => {
        const key = field + suffix;
        return (
          <label key={key} className="customer-number-field"><span>{caption}</span>
            <input type="number" min={0} step={1} inputMode="numeric" placeholder="Nhập giá trị"
              aria-label={`${label} ${caption.toLowerCase()}`} value={params.get(key) ?? ''}
              onChange={event => update({ [key]: event.target.value && event.target.valueAsNumber >= 0 ? event.target.value : null })} />
          </label>
        );
      })}
    </div>
  );
}

export function CustomerPreviewFilters({ id, open, groups, canReset, onCreateGroup, onReset, params, update }: FilterProps & {
  id: string; open: boolean; groups: string[]; canReset: boolean; onCreateGroup: () => void; onReset: () => void;
}) {
  const groupId = useId();
  return (
    <aside id={id} className="list-filter-panel customer-filter-panel" aria-label="Bộ lọc khách hàng" data-expanded={open}>
      <div className="field">
        <div className="customer-filter-heading">
          <label htmlFor={groupId}>Nhóm khách hàng</label>
          <button type="button" className="customer-text-button" onClick={onCreateGroup}>Tạo mới</button>
        </div>
        <select id={groupId} value={params.get('group') ?? ''} onChange={event => update({ group: event.target.value || null })}>
          <option value="">Tất cả các nhóm</option>{groups.map(group => <option key={group}>{group}</option>)}
        </select>
      </div>
      <DateRange field="created" label="Ngày tạo" params={params} update={update} />
      <label className="field">Người tạo
        <select value={params.get('creator') ?? ''} onChange={event => update({ creator: event.target.value || null })}>
          <option value="">Chọn người tạo</option>{customerCreators.map(creator => <option key={creator}>{creator}</option>)}
        </select>
      </label>
      <Choices label="Loại khách hàng" field="type" options={{ '': 'Tất cả', ...customerTypes }} params={params} update={update} />
      <Choices label="Giới tính" field="gender" options={{ '': 'Tất cả', ...customerGenders }} params={params} update={update} />
      <DateRange field="birthday" label="Sinh nhật" params={params} update={update} />
      <DateRange field="last" label="Ngày giao dịch cuối" params={params} update={update} />
      <fieldset className="customer-filter-group">
        <legend>Tổng bán</legend>
        <span className="customer-filter-caption">Giá trị</span>
        <NumberRange field="sales" label="Tổng bán" params={params} update={update} />
        <DateRange field="sales" label="Thời gian" params={params} update={update} />
      </fieldset>
      <fieldset className="customer-filter-group">
        <legend>Nợ hiện tại</legend>
        <NumberRange field="debt" label="Nợ hiện tại" params={params} update={update} />
      </fieldset>
      <label className="field">Khu vực giao hàng
        <select value={params.get('area') ?? ''} onChange={event => update({ area: event.target.value || null })}>
          <option value="">Chọn Tỉnh/TP – Quận/Huyện</option>{customerAreas.map(area => <option key={area}>{area}</option>)}
        </select>
      </label>
      <Choices label="Trạng thái" field="status" defaultValue="active" params={params} update={update}
        options={{ all: 'Tất cả', active: 'Đang hoạt động', inactive: 'Ngừng hoạt động' }} />
      {canReset && <button type="button" className="button secondary" onClick={onReset}>Xóa bộ lọc</button>}
    </aside>
  );
}
