import { formatMoney, getRevenueReport, reportPeriods, revenueGroups, type ReportPeriod, type RevenueGrouping } from './dashboard-data.js';

type RevenuePanelProps = {
  period: ReportPeriod;
  grouping: RevenueGrouping;
  onPeriod: (period: ReportPeriod) => void;
  onGrouping: (grouping: RevenueGrouping) => void;
};

export function RevenuePanel({ period, grouping, onPeriod, onGrouping }: RevenuePanelProps) {
  const { points, total } = getRevenueReport(period, grouping);
  const peak = Math.max(...points.map(point => point.value));
  const peakPoints = points.filter(point => point.value === peak);
  const peakPoint = peakPoints[0];
  const peakLabel = peakPoints.length > 1
    ? `${peakPoints.length} mốc bằng nhau`
    : peakPoint && (grouping === 'day' ? `Ngày ${peakPoint.label}` : peakPoint.label);
  const step = Math.max(1, Math.ceil(peak / 3_000_000));
  const chartMax = step * 3_000_000;
  const tickInterval = Math.ceil(points.length / 7);
  const lastPointIndex = points.length - 1;
  const groupLabel = revenueGroups.find(group => group.value === grouping)?.label ?? 'Theo ngày';

  return (
    <section className="dashboard-panel dashboard-revenue-panel" aria-labelledby="dashboard-revenue">
      <div className="dashboard-panel-heading">
        <h2 id="dashboard-revenue">Doanh thu thuần</h2>
        <label className="dashboard-filter">
          <span className="sr-only">Kỳ báo cáo</span>
          <select value={period} onChange={event => onPeriod(event.target.value === 'previous' ? 'previous' : 'current')}>
            <option value="current">Tháng này</option>
            <option value="previous">Tháng trước</option>
          </select>
        </label>
      </div>
      <div className="dashboard-figure-heading">
        <div>
          <p className="dashboard-revenue-total" aria-live="polite">{formatMoney(total)}</p>
          <span className="dashboard-note">{reportPeriods[period].label}</span>
        </div>
        <p className="dashboard-revenue-peak">
          <span>Mốc cao nhất</span>
          <strong>{formatMoney(peak)}</strong>
          {peakLabel && <span>{peakLabel}</span>}
        </p>
      </div>
      <div className="dashboard-segments" role="group" aria-label="Nhóm doanh thu">
        {revenueGroups.map(group => (
          <button key={group.value} type="button" aria-pressed={grouping === group.value}
            onClick={() => onGrouping(group.value)}>{group.label}</button>
        ))}
      </div>
      <div className="dashboard-chart" role="img" aria-label={`Biểu đồ doanh thu ${groupLabel.toLowerCase()}, ${points.length} mốc`}>
        <div className="dashboard-chart-axis" aria-hidden="true">
          {[3, 2, 1, 0].map(level => <span key={level}>{level ? `${level * step} tr` : '0'}</span>)}
        </div>
        <div className="dashboard-chart-plot" aria-hidden="true">
          <div className="dashboard-chart-guides"><span /><span /><span /><span /></div>
          <div className="dashboard-chart-series" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}>
            {points.map((point, index) => {
              const showTick = grouping === 'day'
                ? index === lastPointIndex || (index % tickInterval === 0 && index < lastPointIndex - 1)
                : points.length < 9 || index % 2 === 0;
              return (
                <div className="dashboard-chart-column" key={point.label}>
                  <div className="dashboard-chart-bar" data-peak={point.value === peak}
                    style={{ height: `${100 * point.value / chartMax}%` }}
                    title={`${point.label} · ${formatMoney(point.value)}`} />
                  {showTick && <span className="dashboard-chart-tick">{point.label}</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <details className="dashboard-source-data">
        <summary>Xem số liệu biểu đồ</summary>
        <div className="dashboard-table-scroll">
          <table className="data-table">
            <caption className="sr-only">{groupLabel} · {reportPeriods[period].label}</caption>
            <thead><tr><th scope="col">Mốc thời gian</th><th scope="col">Doanh thu</th></tr></thead>
            <tbody>{points.map(point => (
              <tr key={point.label}><td>{point.label}</td><td>{formatMoney(point.value)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
