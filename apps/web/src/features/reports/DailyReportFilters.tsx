import { defaultReportDay, reportChannels, reportCreators, reportPayments, reportStaff } from './report-preview-data.js';

export function DailyReportFilters({ id, open, params, update, reset }: {
  id: string; open: boolean; params: URLSearchParams;
  update: (key: string, value: string, replace?: boolean) => void; reset: () => void;
}) {
  const day = params.get('day') || defaultReportDay;
  const custom = params.get('range') === 'custom';
  const from = params.get('from') || day;
  const to = params.get('to') || day;
  return <aside id={id} className="list-filter-panel report-filter-panel" aria-label="Bộ lọc báo cáo" data-expanded={open}>
    <fieldset>
      <legend>Kiểu hiển thị</legend>
      <span className="report-mode">Báo cáo</span>
      <div className="field report-orientation">
        <select aria-label="Hướng hiển thị" value={params.get('orientation') === 'landscape' ? 'landscape' : 'portrait'}
          onChange={event => update('orientation', event.target.value === 'portrait' ? '' : 'landscape')}>
          <option value="portrait">Hiển thị dọc</option><option value="landscape">Hiển thị ngang</option>
        </select>
      </div>
    </fieldset>
    <label className="field">Mối quan tâm
      <select aria-label="Mối quan tâm"><option>Bán hàng</option></select>
    </label>
    <fieldset>
      <legend>Thời gian</legend>
      <div className="list-date-choice">
        <input type="radio" name={id + '-period'} aria-label="Theo ngày" checked={!custom} onChange={() => update('range', '')} />
        <label className="field">
          <span className="sr-only">Ngày báo cáo</span>
          <input type="date" value={day} onChange={event => update('day', event.currentTarget.value)} />
        </label>
      </div>
      <div className="report-time-range">
        <label className="field">Từ giờ<input type="time" value={params.get('since') ?? ''} max={params.get('until') || undefined}
          onChange={event => update('since', event.currentTarget.value)} /></label>
        <label className="field">Đến giờ<input type="time" value={params.get('until') ?? ''} min={params.get('since') || undefined}
          onChange={event => update('until', event.currentTarget.value)} /></label>
      </div>
      <label className="list-date-choice">
        <input type="radio" name={id + '-period'} checked={custom} onChange={() => update('range', 'custom')} />
        <span className="list-date-control">Tùy chỉnh <span className="list-calendar-mark" aria-hidden="true" /></span>
      </label>
      {custom && <div className="report-custom-range">
        <label className="field">Từ ngày<input type="date" value={from} max={to} onChange={event => update('from', event.currentTarget.value)} /></label>
        <label className="field">Đến ngày<input type="date" value={to} min={from} onChange={event => update('to', event.currentTarget.value)} /></label>
      </div>}
    </fieldset>
    <label className="field">Khách hàng
      <input type="search" placeholder="Theo mã, tên, số điện thoại" maxLength={100} value={params.get('customer') ?? ''}
        onChange={event => update('customer', event.currentTarget.value, true)} />
    </label>
    <ReportSelect label="Nhân viên" hint="Chọn nhân viên" name="staff" options={reportStaff} params={params} update={update} />
    <ReportSelect label="Người tạo" hint="Chọn người tạo" name="creator" options={reportCreators} params={params} update={update} />
    <ReportSelect label="Phương thức thanh toán" hint="Chọn phương thức thanh toán" name="payment" options={reportPayments} params={params} update={update} />
    <ReportSelect label="Phương thức bán hàng" hint="Chọn phương thức bán hàng" name="channel" options={reportChannels} params={params} update={update} />
    {params.size > 0 && <button type="button" className="button secondary" onClick={reset}>Xóa bộ lọc</button>}
  </aside>;
}

function ReportSelect({ label, hint, name, options, params, update }: {
  label: string; hint: string; name: string; options: readonly string[]; params: URLSearchParams; update: (key: string, value: string) => void;
}) {
  return <label className="field">{label}
    <select aria-label={label} value={params.get(name) ?? ''} onChange={event => update(name, event.currentTarget.value)}>
      <option value="">{hint}</option>{options.map(option => <option key={option}>{option}</option>)}
    </select>
  </label>;
}

