import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { DailyReportFilters } from './DailyReportFilters.js';
import { defaultReportDay, reportDateText, reportNumber, reportPageSize, reportPeriod, salesReportRows, type SalesReportRow } from './report-preview-data.js';
import './reports-preview.css';

const paperWidths = { portrait: 832, landscape: 1088 } as const;
const columns = ['Mã giao dịch', 'Thời gian', 'SL', 'Doanh thu', 'Thu khác', 'VAT', 'Làm tròn', 'Phí trả hàng', 'Thực thu'] as const;

export default function ReportsPreview() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersHidden, setFiltersHidden] = useState(false);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState<number | 'fit' | 'auto'>('auto');
  const [viewportWidth, setViewportWidth] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const filterId = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLElement>(null);

  const rows = salesReportRows(params);
  const orientation = params.get('orientation') === 'landscape' ? 'landscape' : 'portrait';
  const count = Math.max(1, Math.ceil(rows.length / reportPageSize));
  const current = Math.min(page, count);
  const visible = rows.slice((current - 1) * reportPageSize, current * reportPageSize);
  const fitZoom = viewportWidth ? Math.min(1.75, Math.max(.25, (viewportWidth - 32) / paperWidths[orientation])) : 1;
  const scale = typeof zoom === 'number' ? zoom : zoom === 'fit' ? fitZoom : Math.max(.6, Math.min(1, fitZoom));

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => setViewportWidth(entries[0]?.contentRect.width ?? element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => { if (viewport.current) viewport.current.scrollTop = 0; }, [current, params]);
  useEffect(() => {
    const changed = () => setFullscreen(document.fullscreenElement === viewer.current);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);

  function update(key: string, value: string, replace = false) {
    setPage(1);
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace });
  }

  function movePage(next: number) {
    setPage(Math.min(count, Math.max(1, next)));
  }

  function toggleFullscreen() {
    const element = viewer.current;
    if (!element) return;
    const request = document.fullscreenElement === element ? document.exitFullscreen() : element.requestFullscreen();
    void request.catch(() => undefined);
  }

  return <div className="report-preview viewport-workspace list-layout" data-desktop-filters-hidden={filtersHidden}>
    <header className="page-heading report-heading">
      <div><h1>Báo cáo cuối ngày</h1><p>Dữ liệu mẫu</p></div>
      <button className="button secondary report-filter-toggle" type="button" aria-expanded={filtersOpen} aria-controls={filterId}
        onClick={() => setFiltersOpen(value => !value)}>Bộ lọc</button>
    </header>
    <div className="list-filter-slot">
      <button className="button secondary list-desktop-filter-toggle" type="button" aria-controls={filterId}
        aria-label={filtersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc'} aria-expanded={!filtersHidden} onClick={() => setFiltersHidden(value => !value)}>
        <span className="list-filter-chevron" aria-hidden="true" />
      </button>
      <DailyReportFilters id={filterId} open={filtersOpen} params={params} update={update} reset={() => { setPage(1); setParams({}); }} />
    </div>
    <section className="report-viewer" aria-label="Bản xem trước báo cáo" ref={viewer}>
      <div className="report-toolbar" role="group" aria-label="Điều khiển báo cáo">
        <div className="report-toolbar-group">
          <Tool label="Quay lại" disabled><ListToolbarIcon name="back" /></Tool>
          <Tool label="Tiến tới" disabled><span className="report-icon-reverse"><ListToolbarIcon name="back" /></span></Tool>
          <Tool label="Tải lại báo cáo" onClick={() => { movePage(1); viewport.current?.scrollTo({ top: 0, left: 0 }); }}><ListToolbarIcon name="refresh" /></Tool>
        </div>
        <div className="report-toolbar-group report-paging">
          <Tool label="Trang đầu" disabled={current === 1} onClick={() => movePage(1)}><span className="report-icon-reverse"><ListToolbarIcon name="doubleChevron" /></span></Tool>
          <Tool label="Trang trước" disabled={current === 1} onClick={() => movePage(current - 1)}><span className="report-icon-left"><ListToolbarIcon name="chevron" /></span></Tool>
          <ReportPageNumber key={current + ':' + count} page={current} onPage={movePage} />
          <span className="report-page-count">/ {count}</span>
          <Tool label="Trang sau" disabled={current === count} onClick={() => movePage(current + 1)}><span className="report-icon-right"><ListToolbarIcon name="chevron" /></span></Tool>
          <Tool label="Trang cuối" disabled={current === count} onClick={() => movePage(count)}><ListToolbarIcon name="doubleChevron" /></Tool>
        </div>
        <div className="report-toolbar-group">
          <Tool label="Thiết lập trang in" disabled><ListToolbarIcon name="note" /></Tool>
          <Tool label="Tải xuống báo cáo" disabled><ListToolbarIcon name="export" /></Tool>
          <Tool label="In báo cáo" disabled><ListToolbarIcon name="print" /></Tool>
        </div>
        <div className="report-toolbar-group">
          <Tool label="Phóng to" disabled={scale >= 1.75} onClick={() => setZoom(Math.min(1.75, Math.round((scale + .1) * 100) / 100))}>
            <ListToolbarIcon name="zoomIn" />
          </Tool>
          <Tool label="Thu nhỏ" disabled={scale <= .25} onClick={() => setZoom(Math.max(.25, Math.round((scale - .1) * 100) / 100))}>
            <ListToolbarIcon name="zoomOut" />
          </Tool>
          <Tool label="Vừa chiều rộng" pressed={zoom === 'fit'} onClick={() => setZoom(value => value === 'fit' ? 'auto' : 'fit')}>
            <ListToolbarIcon name="fitWidth" />
          </Tool>
          <Tool label="Toàn màn hình" pressed={fullscreen} disabled={!document.fullscreenEnabled} onClick={toggleFullscreen}>
            <ListToolbarIcon name="fullscreen" />
          </Tool>
        </div>
      </div>
      <div className="report-viewport" ref={viewport} tabIndex={0} role="region" aria-label="Trang báo cáo có thể cuộn">
        <div className="report-paper-frame">
          <ReportPaper orientation={orientation} scale={scale} rows={visible} period={reportPeriod(params)} />
        </div>
      </div>
    </section>
  </div>;
}

function Tool({ label, children, onClick, disabled, pressed }: {
  label: string; children: React.ReactNode; onClick?: () => void; disabled?: boolean; pressed?: boolean;
}) {
  return <button type="button" className="report-tool" aria-label={label} title={label} disabled={disabled}
    aria-pressed={pressed} onClick={onClick}><span aria-hidden="true">{children}</span></button>;
}

function ReportPageNumber({ page, onPage }: { page: number; onPage: (page: number) => void }) {
  const [value, setValue] = useState(String(page));
  return <input className="report-page-number" type="text" inputMode="numeric" aria-label="Số trang báo cáo" value={value}
    onChange={event => setValue(event.currentTarget.value)} onBlur={() => {
      if (/^\d+$/.test(value) && Number.isSafeInteger(Number(value))) onPage(Number(value));
      setValue(String(page));
    }} onKeyDown={event => {
      if (event.key === 'Enter') event.currentTarget.blur();
      if (event.key === 'Escape') setValue(String(page));
    }} />;
}

function ReportPaper({ orientation, scale, rows, period }: {
  orientation: keyof typeof paperWidths; scale: number; rows: SalesReportRow[]; period: ReturnType<typeof reportPeriod>;
}) {
  const { from, to } = period;
  const periodLabel = from === to ? reportDateText(from) : reportDateText(from) + ' – ' + reportDateText(to);
  const name = 'Báo cáo cuối ngày về bán hàng';
  return <article className="report-paper" aria-label={name} data-orientation={orientation} style={{ width: paperWidths[orientation], zoom: scale }}>
    <p className="report-generated">Ngày lập <time dateTime={defaultReportDay + 'T00:45'}>{reportDateText(defaultReportDay)} 00:45</time></p>
    <header className="report-paper-header">
      <h2>{name}</h2>
      <dl>
        <div><dt>Ngày bán</dt><dd>{periodLabel}</dd></div>
        <div><dt>Ngày thanh toán</dt><dd>{periodLabel}</dd></div>
        <div><dt>Chi nhánh</dt><dd>Chi nhánh trung tâm</dd></div>
      </dl>
    </header>
    <table className="data-table report-table" aria-label="Giao dịch bán hàng">
      <colgroup><col className="report-code-col" /><col className="report-date-col" /><col className="report-qty-col" />
        <col span={6} /></colgroup>
      <thead><tr>{columns.map((column, index) => <th scope="col" key={column} className={index >= 2 ? 'numeric' : undefined}>{column}</th>)}</tr></thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={columns.length} className="report-empty">Báo cáo không có dữ liệu</td></tr>}
        {rows.map(row => <tr key={row.code}>
          <td>{row.code}</td><td>{reportDateText(row.date)} {row.time}</td>
          <td className="numeric">{reportNumber(row.quantity)}</td><td className="numeric">{reportNumber(row.revenue)}</td>
          {[0, 1, 2, 3].map(column => <td key={column} className="numeric">0</td>)}
          <td className="numeric">{reportNumber(row.net)}</td>
        </tr>)}
      </tbody>
    </table>
  </article>;
}

