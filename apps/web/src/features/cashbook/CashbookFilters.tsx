import { cashChoices, cashPeriodLabels, cashStaff, categories, debtTypes, funds, partnerTypes, voucherKinds, voucherStatuses, type Fund } from './cashbook-preview-data.js';

export type UpdateCashFilters = (changes: Record<string, string | null>, replace?: boolean) => void;

type FilterProps = {
  id: string; open: boolean; fund: Fund; params: URLSearchParams; update: UpdateCashFilters; onReset: () => void;
};

export function CashbookFilters({ id, open, fund, params, update, onReset }: FilterProps) {
  const period = params.get('period') ?? 'month';
  const custom = period === 'custom';
  const selectedPeriod = period === 'previous' || period === 'all' ? period : 'month';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const setChoice = (key: string, value: string) => update({ [key]: value || null });
  const selectPeriod = (value: string) => update({ period: value === 'month' ? null : value, from: null, to: null });
  return <aside id={id} className="list-filter-panel cash-filter-panel" aria-label="Bộ lọc sổ quỹ" data-expanded={open}>
    <fieldset>
      <legend>Quỹ tiền</legend>
      {Object.entries(funds).map(([key, label]) => <label className="cash-filter-choice" key={key}>
        <input type="radio" name={id + 'fund'} checked={fund === key} onChange={() => update({ fund: key === 'cash' ? null : key })} />
        {label}
      </label>)}
    </fieldset>
    <fieldset>
      <legend>Thời gian</legend>
      <div className="list-date-choice">
        <input type="radio" name={id + 'period'} aria-label="Theo kỳ" checked={!custom} onChange={() => selectPeriod(selectedPeriod)} />
        <select className="list-date-control cash-filter-period" aria-label="Kỳ xem sổ quỹ" value={selectedPeriod}
          onChange={event => selectPeriod(event.currentTarget.value)}>
          {Object.entries(cashPeriodLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select>
      </div>
      <label className="list-date-choice">
        <input type="radio" name={id + 'period'} checked={custom} onChange={() => selectPeriod('custom')} />
        <span className="list-date-control">Tùy chỉnh <span className="list-calendar-mark" aria-hidden="true" /></span>
      </label>
      {custom && <>
        <label className="field">Từ ngày<input type="date" value={from} max={to || undefined} onChange={event => setChoice('from', event.target.value)} /></label>
        <label className="field">Đến ngày<input type="date" value={to} min={from || undefined} onChange={event => setChoice('to', event.target.value)} /></label>
      </>}
    </fieldset>
    <CashCheckboxes label="Loại chứng từ" field="kind" options={voucherKinds} defaults={[]} params={params} update={update} />
    <CashFilterSelect id={id + 'category'} label="Loại thu chi" value={params.get('category') ?? ''} placeholder="Chọn loại thu chi"
      options={[...categories.receipt, ...categories.expense]} onChange={value => setChoice('category', value)} />
    <CashCheckboxes label="Trạng thái" field="status" options={voucherStatuses} defaults={['paid']} params={params} update={update} />
    <fieldset>
      <legend>Hạch toán kết quả kinh doanh</legend>
      <div className="cash-filter-chips">
        {([['', 'Tất cả'], ['true', 'Có'], ['false', 'Không']] as const).map(([value, label]) => (
          <button type="button" className="button secondary" aria-pressed={(params.get('accounted') ?? '') === value}
            key={label} onClick={() => setChoice('accounted', value)}>{label}</button>
        ))}
      </div>
    </fieldset>
    <CashFilterSelect id={id + 'creator'} label="Người tạo" value={params.get('creator') ?? ''} placeholder="Chọn người tạo"
      options={cashStaff} onChange={value => setChoice('creator', value)} />
    <CashFilterSelect id={id + 'employee'} label="Nhân viên" value={params.get('employee') ?? ''} placeholder="Chọn nhân viên"
      options={cashStaff} onChange={value => setChoice('employee', value)} />
    <fieldset>
      <legend>Người nộp/nhận</legend>
      <div className="field"><select aria-label="Đối tượng nộp/nhận" value={params.get('partnerType') ?? ''}
        onChange={event => setChoice('partnerType', event.target.value)}>
        <option value="">Tất cả</option>
        {Object.entries(partnerTypes).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select></div>
      <div className="field"><input aria-label="Tên, mã người nộp/nhận" placeholder="Tên, mã người nộp/nhận" value={params.get('partner') ?? ''}
        onChange={event => update({ partner: event.target.value || null }, true)} /></div>
      <div className="field"><input type="tel" aria-label="Số điện thoại người nộp/nhận" placeholder="Số điện thoại" value={params.get('phone') ?? ''}
        onChange={event => update({ phone: event.target.value || null }, true)} /></div>
    </fieldset>
    <CashCheckboxes label="Công nợ đối tác" field="debt" options={debtTypes} defaults={Object.keys(debtTypes)} params={params} update={update} />
    {[...params.keys()].some(key => key !== 'page' && key !== 'pageSize') &&
      <button type="button" className="button secondary" onClick={onReset}>Xóa bộ lọc</button>}
  </aside>;
}

function CashCheckboxes({ label, field, options, defaults, params, update }: {
  label: string; field: string; options: Record<string, string>; defaults: readonly string[];
  params: URLSearchParams; update: UpdateCashFilters;
}) {
  const selected = cashChoices(params, field, defaults);
  return <fieldset><legend>{label}</legend>
    {Object.entries(options).map(([key, caption]) => <label key={key} className="cash-filter-choice">
      <input type="checkbox" checked={selected.includes(key)} onChange={event => {
        const next = event.currentTarget.checked ? [...selected, key] : selected.filter(value => value !== key);
        const isDefault = defaults.length === next.length && defaults.every(value => next.includes(value));
        update({ [field]: isDefault ? null : next.join(',') });
      }} />{caption}
    </label>)}
  </fieldset>;
}

function CashFilterSelect({ id, label, value, placeholder, options, onChange }: {
  id: string; label: string; value: string; placeholder: string; options: readonly string[]; onChange: (value: string) => void;
}) {
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{placeholder}</option>{options.map(option => <option key={option}>{option}</option>)}
    </select>
  </div>;
}

