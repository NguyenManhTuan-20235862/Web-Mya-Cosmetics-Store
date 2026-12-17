import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { listProductCatalogPage } from '../products/product-catalog.js';
import {
  activities, attendance, customers, demoDate, formatMoney, formatNumber, getRanking,
  products, staff, today,
  type RankingEntry, type RankingMetric, type ReportPeriod, type RevenueGrouping,
} from './dashboard-data.js';
import { RevenuePanel } from './RevenuePanel.js';
import './dashboard.css';

export function Dashboard({ canViewData = true, stockAccountId, stocktakeAccountId }: { canViewData?: boolean; stockAccountId?: string; stocktakeAccountId?: string }) {
  const [params, setParams] = useSearchParams();
  const groupParam = params.get('group');
  const grouping: RevenueGrouping = groupParam === 'hour' || groupParam === 'weekday' ? groupParam : 'day';
  const period: ReportPeriod = params.get('period') === 'previous' ? 'previous' : 'current';

  function applyFilter(key: 'period' | 'group', value: string | null) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { preventScrollReset: true });
  }

  return (
    <div className="dashboard">
      <header className="dashboard-heading">
        <div>
          <h1>Tổng quan</h1>
          <p>Bán hàng và kho trung tâm</p>
        </div>
        <div className="dashboard-date">
          <span>Dữ liệu mẫu</span>
          <time dateTime={demoDate.iso}>{demoDate.label}</time>
        </div>
      </header>

      {stockAccountId && <LowStockCard accountId={stockAccountId} />}
      {stocktakeAccountId && <StocktakeActivity accountId={stocktakeAccountId} />}

      {!canViewData ? <p role="status">Bạn chưa được cấp quyền xem dữ liệu tổng quan.</p> : (

      <div className="dashboard-body">
        <section className="dashboard-today" aria-labelledby="dashboard-today">
          <h2 id="dashboard-today" className="dashboard-section-title">Kết quả bán hàng hôm nay</h2>
          <dl className="dashboard-metrics">
            <div className="dashboard-metric dashboard-metric-featured">
              <dt>Doanh thu thuần</dt>
              <dd>{formatMoney(today.revenue)}</dd>
            </div>
            <div className="dashboard-metric">
              <dt>Hóa đơn bán</dt>
              <dd>{formatNumber(today.invoices)} <span>hóa đơn</span></dd>
            </div>
            <div className="dashboard-metric">
              <dt>Giá trị trả hàng</dt>
              <dd>{formatMoney(today.refundAmount)}</dd>
              <dd className="dashboard-metric-note">{formatNumber(today.returns)} phiếu trả</dd>
            </div>
          </dl>
        </section>

        <RevenuePanel period={period} grouping={grouping}
          onPeriod={value => applyFilter('period', value === 'current' ? null : value)}
          onGrouping={value => applyFilter('group', value === 'day' ? null : value)} />
        <ActivityPanel />

        <div className="dashboard-grid dashboard-rankings">
          <RankingPanel id="popular-products" title="Top 10 sản phẩm bán chạy" entries={products}
            period={period} quantityLabel="Theo số lượng" itemName="sản phẩm" />
          <RankingPanel id="popular-customers" title="Top 10 khách mua nhiều nhất" entries={customers}
            period={period} quantityLabel="Theo số lượt mua" itemName="khách hàng" />
        </div>

        <div className="dashboard-grid dashboard-team">
          <RankingPanel id="staff-revenue" title="Doanh số theo nhân viên" entries={staff}
            period={period} quantityLabel="Theo số hóa đơn" itemName="nhân viên" />
          <AttendancePanel />
        </div>
      </div>
      )}
    </div>
  );
}

function LowStockCard({ accountId }: { accountId: string }) {
  const inventory = useQuery({
    queryKey: ['dashboard', 'low-stock', accountId],
    queryFn: ({ signal }) => listProductCatalogPage({ q: '', stock: 'low-stock', businessStatus: 'active', page: 1, pageSize: 10 }, signal),
  });
  return (
    <section className="dashboard-panel" aria-labelledby="dashboard-low-stock">
      <div className="dashboard-panel-heading">
        <h2 id="dashboard-low-stock">Sắp hết hàng</h2>
        <span className="dashboard-note">Tồn kho thực tế</span>
      </div>
      {inventory.isPending ? <p role="status">Đang tải tồn kho…</p> : inventory.isError ? (
        <div>
          <p role="alert">Không tải được cảnh báo tồn kho.</p>
          <button type="button" className="button secondary" onClick={() => void inventory.refetch()}>Thử lại</button>
        </div>
      ) : <p>{formatNumber(inventory.data.totalSkus)} SKU</p>}
      <Link to="/products?stock=low-stock">Xem hàng sắp hết</Link>
    </section>
  );
}

function StocktakeActivity({ accountId }: { accountId: string }) {
  const query = useQuery({ queryKey: ['dashboard', 'stocktake', accountId], queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/stocktakes', { params: { query: { status: 'BALANCED', page: 1, pageSize: 10 } }, signal });
    if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu kiểm kho.');
    return data.items;
  } });
  return <section className="dashboard-panel" aria-labelledby="dashboard-stocktake">
    <div className="dashboard-panel-heading">
      <h2 id="dashboard-stocktake">Phiếu kiểm kho đã cân bằng</h2>
      <span className="dashboard-note">Dữ liệu thực tế</span>
    </div>
    {query.isPending ? <p role="status">Đang tải phiếu kiểm kho…</p> : query.isError ? <>
      <p role="alert">{query.error.message}</p>
      <button type="button" className="button secondary" onClick={() => void query.refetch()}>Thử lại</button>
    </> : query.data.length ? <ol className="dashboard-activity-list">
      {query.data.slice(0, 5).map(row => <li key={row.id}>
        <div><Link to={'/inventory/stocktakes?draft=' + row.id}>{row.code}</Link>
          <p>{row.finalizedByName ?? row.creator} · {row.lineCount} SKU</p></div>
        {row.finalizedAt && <time dateTime={row.finalizedAt}>{new Intl.DateTimeFormat('vi-VN', {
          dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
        }).format(new Date(row.finalizedAt))}</time>}
      </li>)}
    </ol> : <p>Chưa có phiếu đã cân bằng.</p>}
    <Link to="/inventory/stocktakes?status=BALANCED">Xem phiếu kiểm kho</Link>
  </section>;
}

function ActivityPanel() {
  return (
    <aside className="dashboard-panel dashboard-activity" aria-labelledby="dashboard-activity">
      <div className="dashboard-activity-feed">
        <div className="dashboard-panel-heading">
          <h2 id="dashboard-activity">Hoạt động gần đây</h2>
          <time className="dashboard-note" dateTime={demoDate.iso}>23/11</time>
        </div>
        <ol className="dashboard-activity-list">
          {activities.map(item => (
            <li key={item.code}>
              <span className={`dashboard-activity-mark dashboard-activity-mark-${item.tone}`} aria-hidden="true" />
              <div>
                <strong>{item.label}</strong>
                <p><span className="dashboard-record-code">{item.code}</span> · {item.actor}</p>
              </div>
              <div className="dashboard-activity-meta">
                {item.amount !== null && <strong>{formatMoney(item.amount)}</strong>}
                <time dateTime={`${demoDate.iso}T${item.time}:00+07:00`}>{item.time}</time>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}

type RankingProps = {
  id: string;
  title: string;
  entries: readonly RankingEntry[];
  period: ReportPeriod;
  quantityLabel: string;
  itemName: string;
};

function RankingPanel({ id, title, entries, period, quantityLabel, itemName }: RankingProps) {
  const [metric, setMetric] = useState<RankingMetric>('revenue');
  const [expanded, setExpanded] = useState(false);
  const ranking = getRanking(entries, period, metric);
  const shown = expanded ? ranking : ranking.slice(0, 5);
  const max = ranking[0]?.value || 1;
  const format = metric === 'revenue' ? formatMoney : formatNumber;

  return (
    <section className="dashboard-panel" aria-labelledby={`${id}-title`}>
      <div className="dashboard-panel-heading">
        <h2 id={`${id}-title`}>{title}</h2>
        <label className="dashboard-filter">
          <span className="sr-only">Xếp hạng {itemName} theo</span>
          <select value={metric} onChange={event => setMetric(event.target.value === 'quantity' ? 'quantity' : 'revenue')}>
            <option value="revenue">Theo doanh thu</option>
            <option value="quantity">{quantityLabel}</option>
          </select>
        </label>
      </div>
      <ol id={`${id}-list`} className="dashboard-rank-list">
        {shown.map((entry, index) => (
          <li key={entry.name}>
            <span className="dashboard-rank-number" aria-hidden="true">{index + 1}</span>
            <div className="dashboard-rank-body">
              <div className="dashboard-rank-label"><span>{entry.name}</span><strong>{format(entry.value)}</strong></div>
              <div className="dashboard-rank-track" aria-hidden="true">
                <span style={{ width: `${100 * entry.value / max}%` }} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      {ranking.length > 5 && (
        <button className="dashboard-text-button" type="button" aria-controls={`${id}-list`} aria-expanded={expanded}
          onClick={() => setExpanded(open => !open)}>
          {expanded ? `Thu gọn danh sách ${itemName}` : `Xem đủ ${ranking.length} ${itemName}`}
        </button>
      )}
    </section>
  );
}

function AttendancePanel() {
  const [selected, setSelected] = useState<keyof typeof attendance>('present');
  const { label, entries } = attendance[selected];
  return (
    <section className="dashboard-panel" aria-labelledby="dashboard-attendance">
      <div className="dashboard-panel-heading">
        <h2 id="dashboard-attendance">Theo dõi chấm công</h2>
        <time className="dashboard-note" dateTime={demoDate.iso}>23/11</time>
      </div>
      <div className="dashboard-segments" role="group" aria-label="Trạng thái chấm công">
        {Object.entries(attendance).map(([id, status]) => (
          <button key={id} type="button" aria-pressed={selected === id}
            onClick={() => setSelected(id as keyof typeof attendance)}>{status.label}</button>
        ))}
      </div>
      <div className="dashboard-attendance-list" aria-live="polite" aria-label={label}>
        {entries.length > 0 ? (
          <ul>{entries.map(entry => (
            <li key={entry.name}><span>{entry.name}</span><strong>{entry.detail}</strong></li>
          ))}</ul>
        ) : <p>Chưa có nhân viên trong nhóm này.</p>}
      </div>
    </section>
  );
}

