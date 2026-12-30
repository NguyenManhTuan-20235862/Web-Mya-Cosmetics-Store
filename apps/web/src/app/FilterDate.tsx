import { useId, useState } from 'react';
import { FilterPopover } from './FilterPopover.js';
import { ListToolbarIcon } from './ListToolbarIcon.js';

export type DatePresetGroup = { title: string; items: readonly (readonly [key: string, label: string])[] };
type Range = { from: string; to: string };

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const monthOf = (day: string) => day.slice(0, 7);
const shiftMonth = (month: string, by: number) => {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year!, number! - 1 + by, 1)).toISOString().slice(0, 7);
};
const shortDay = (day: string) => day ? day.slice(8) + '/' + day.slice(5, 7) + '/' + day.slice(2, 4) : '…';
/** Hai mốc cùng năm thì chỉ ghi năm một lần để vừa cột lọc. */
const rangeText = (from: string, to: string) => (from && from.slice(0, 4) === to.slice(0, 4) ? shortDay(from).slice(0, 5) : shortDay(from)) + ' – ' + shortDay(to);
const fullDay = (day: string) => day.split('-').reverse().join('/');
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** Bộ lọc thời gian: hàng trên chọn khoảng có sẵn, hàng dưới chọn hai mốc trên lịch. */
export function FilterDate({ label, groups, preset, from, to, isValid, onPreset, onRange, allTime = true, invalidText = 'Khoảng ngày không hợp lệ.' }: {
  label: string; groups: readonly DatePresetGroup[];
  /** Khoảng đang áp dụng; `''` là toàn thời gian, `custom` là hai mốc tự chọn. */
  preset: string; from: string; to: string;
  isValid: (from: string, to: string) => boolean;
  /** Tắt khi nơi dùng bắt buộc có khoảng ngày; nút tròn hàng trên khi đó chọn khoảng đầu tiên. */
  allTime?: boolean; invalidText?: string;
  onPreset: (key: string) => void; onRange: (from: string, to: string) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<Range>({ from, to });
  const custom = preset === 'custom';
  const chosen = groups.flatMap(group => group.items).find(([key]) => key === preset);
  const first = allTime ? ['', 'Toàn thời gian'] as const : groups[0]!.items[0]!;
  return <fieldset className="filter-date">
    <legend id={id}>{label}</legend>
    <div className="filter-date-row">
      <input type="radio" name={id} aria-label={label + ': khoảng có sẵn'} checked={!custom} onChange={() => onPreset(first[0])} />
      <FilterPopover label={label} placement="beside" value={custom ? first[1] : chosen?.[1] ?? first[1]}
        icon={<ListToolbarIcon name="chevronRight" />}>
        {close => <div className="filter-presets">
          {groups.map((group, index) => <div key={group.title} role="group" aria-label={group.title}>
            <strong>{group.title}</strong>
            {[...group.items, ...(allTime && index === groups.length - 1 ? [['', 'Toàn thời gian'] as const] : [])].map(([key, text]) =>
              <button key={key} type="button" className="filter-pill" aria-pressed={preset === key} onClick={() => { close(); onPreset(key); }}>{text}</button>)}
          </div>)}
        </div>}
      </FilterPopover>
    </div>
    <div className="filter-date-row">
      <input type="radio" name={id} aria-label={label + ': tùy chỉnh'} checked={custom}
        onChange={event => event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('.filter-box')?.click()} />
      <FilterPopover label={label + ' tùy chỉnh'} placement="beside" value={custom && (from || to) ? rangeText(from, to) : 'Tùy chỉnh'}
        icon={<ListToolbarIcon name="calendar" />}
        onOpen={() => setDraft(from || to ? { from, to } : { from: today(), to: today() })}>
        {close => <RangePicker value={draft} onChange={setDraft} valid={isValid(draft.from, draft.to)} invalidText={invalidText} onCancel={close}
          onApply={() => { close(); onRange(draft.from, draft.to); }} />}
      </FilterPopover>
    </div>
  </fieldset>;
}

export function RangePicker({ value, onChange, valid, invalidText = 'Khoảng ngày không hợp lệ.', onCancel, onApply }: {
  value: Range; invalidText?: string; onChange: (value: Range) => void; valid: boolean; onCancel: () => void; onApply: () => void;
}) {
  const [left, setLeft] = useState(monthOf(value.from || value.to));
  const [right, setRight] = useState(monthOf(value.to || value.from));
  function change(next: Range) {
    onChange(next);
    const start = monthOf(next.from || next.to), end = monthOf(next.to || next.from);
    if (valid && start && end) { setLeft(start); setRight(end < start ? start : end); }
  }
  return <form className="filter-range" onSubmit={event => { event.preventDefault(); if (valid) onApply(); }}>
    <div className="filter-range-head">
      <label>Từ ngày: <input type="date" value={value.from} onChange={event => change({ ...value, from: event.target.value })} /></label>
      <span aria-hidden="true">-</span>
      <label>Đến ngày: <input type="date" value={value.to} onChange={event => change({ ...value, to: event.target.value })} /></label>
    </div>
    <div className="filter-range-months">
      <Month month={left} value={value} canNext={left < right} onMonth={setLeft}
        onPick={day => change({ from: day, to: value.to && value.to < day ? day : value.to })} />
      <Month month={right} value={value} min={value.from} canPrevious={right > left} onMonth={setRight}
        onPick={day => change({ ...value, to: day })} />
    </div>
    {!valid && <p className="status-error" role="alert">{invalidText}</p>}
    <div className="filter-range-foot">
      <button type="button" className="text-link" onClick={() => change({ from: today(), to: today() })}>Hôm nay</button>
      <button type="button" className="button secondary" onClick={onCancel}>Bỏ qua</button>
      <button type="submit" className="button" disabled={!valid}>Áp dụng</button>
    </div>
  </form>;
}

/** Ngày trên lịch chỉ dành cho chuột và chạm; bàn phím nhập ở hai ô ngày phía trên. */
function Month({ month, value, min = '', canPrevious = true, canNext = true, onMonth, onPick }: {
  month: string; value: Range; min?: string; canPrevious?: boolean; canNext?: boolean;
  onMonth: (month: string) => void; onPick: (day: string) => void;
}) {
  const [year, number] = month.split('-').map(Number);
  const first = Date.UTC(year!, number! - 1, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year!, number!, 0)).getUTCDate();
  const days = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, index) =>
    new Date(first + (index - lead) * 86_400_000).toISOString().slice(0, 10));
  const title = 'Tháng ' + number + ' ' + year;
  return <div className="filter-month" role="group" aria-label={title}>
    <div className="filter-month-head">
      <button type="button" aria-label="Tháng trước" disabled={!canPrevious} onClick={() => onMonth(shiftMonth(month, -1))}><ListToolbarIcon name="chevronLeft" /></button>
      <span>{title}</span>
      <button type="button" aria-label="Tháng sau" disabled={!canNext} onClick={() => onMonth(shiftMonth(month, 1))}><ListToolbarIcon name="chevronRight" /></button>
    </div>
    <div className="filter-month-days">
      {weekdays.map(day => <span key={day} className="filter-weekday">{day}</span>)}
      {days.map(day => monthOf(day) !== month || day < min
        ? <span key={day} className="filter-day-out" aria-hidden="true">{Number(day.slice(8))}</span>
        : <button key={day} type="button" tabIndex={-1} aria-label={fullDay(day)} aria-pressed={day === value.from || day === value.to}
          data-between={day > value.from && day < value.to || undefined} onClick={() => onPick(day)}>{Number(day.slice(8))}</button>)}
    </div>
  </div>;
}
