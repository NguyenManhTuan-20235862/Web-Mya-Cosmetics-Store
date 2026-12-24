import { lazy, Suspense } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { listProductCatalogPage } from '../products/product-catalog.js';
import { LiveActivity } from './LiveActivity.js';
import { StockCounts } from './StockCounts.js';
import { LiveRankings } from './LiveRankings.js';
import { LiveRevenue } from './LiveRevenue.js';
import { OriginReconciliationAlert } from './OriginReconciliationAlert.js';
import { SalesSummary } from './SalesSummary.js';
import './dashboard.css';

const DashboardPreview = import.meta.env.DEV ? lazy(() => import('./DashboardPreview.js').then(module => ({default: module.DashboardPreview}))) : null;
const formatNumber = (value: number) => new Intl.NumberFormat('vi-VN').format(value);

export function Dashboard({ canViewData = true, salesAccountId, stockAccountId, stocktakeAccountId,originAdminAccountId,includeInactiveStock=false }: { includeInactiveStock?:boolean;canViewData?: boolean; salesAccountId?: string; stockAccountId?: string; stocktakeAccountId?: string; originAdminAccountId?:string }) {
  const preview = import.meta.env.DEV && ['dashboard-preview', 'products-preview'].includes(import.meta.env.MODE);
  if (preview && DashboardPreview) return <Suspense fallback={null}><DashboardPreview /></Suspense>;
  const stock = stockAccountId && <StockCounts accountId={stockAccountId} includeInactive={includeInactiveStock} />;
  return (
    <div className="dashboard dashboard-live">
      <header className="dashboard-heading">
        <h1>Tổng quan</h1><p>Kho trung tâm</p>
      </header>
      {originAdminAccountId&&<OriginReconciliationAlert key={originAdminAccountId} accountId={originAdminAccountId}/> }
      {canViewData && (salesAccountId ? <SalesSummary accountId={salesAccountId} between={stock}><LiveRevenue accountId={salesAccountId} /><LiveRankings accountId={salesAccountId} /><LiveActivity accountId={salesAccountId} /></SalesSummary> : <p role="status">Chưa có dữ liệu tổng hợp bán hàng.</p>)}
      {!canViewData && !stockAccountId && !stocktakeAccountId &&
        <p role="status">Bạn chưa được cấp quyền xem dữ liệu tổng quan.</p>}
      {!(canViewData && salesAccountId) && stock}
      {stockAccountId && <div className="dashboard-grid">
        <StockAlert accountId={stockAccountId} kind="low-stock" />
        <StockAlert accountId={stockAccountId} kind="negative" includeInactive={includeInactiveStock} />
      </div>}
      {stocktakeAccountId && <StocktakeActivity accountId={stocktakeAccountId} />}
    </div>
  );
}

function StockAlert({ accountId, kind,includeInactive=false }: { accountId: string; kind: 'low-stock' | 'negative';includeInactive?:boolean }) {
  const low = kind === 'low-stock';
  const filter = low ? { stock: 'low-stock' as const } : { stock: 'range' as const, stockTo: -1 };
  const heading = 'dashboard-' + kind;
  const businessStatus=includeInactive&&!low?'all' as const:'active' as const;
  const inventory = useQuery({
    queryKey: ['dashboard', kind, accountId,businessStatus],
    refetchInterval: 60_000,
    queryFn: ({ signal }) => listProductCatalogPage({ q: '', ...filter, businessStatus, page: 1, pageSize: 10 }, signal),
  });
  return (
    <section className="dashboard-panel" aria-labelledby={heading}>
      <div className="dashboard-panel-heading">
        <h2 id={heading}>{low ? 'Sắp hết hàng' : 'Tồn âm'}</h2>
        <span className="dashboard-note">{businessStatus==='all'?'Tất cả trạng thái':'Đang kinh doanh'}</span>
      </div>
      {inventory.isPending ? <p role="status">Đang tải tồn kho…</p> : inventory.isError ? (
        <div>
          <p role="alert">Không tải được cảnh báo tồn kho.</p>
          <button type="button" className="button secondary" onClick={() => void inventory.refetch()}>Thử lại</button>
        </div>
      ) : (
        <>
          <p>{formatNumber(inventory.data.totalSkus)} SKU</p>
          {inventory.data.totalSkus > 0 && (
            <>
              <h3>{low ? 'Cần nhập thêm' : 'Cần kiểm tra tồn'}</h3>
              <ul className="dashboard-stock-list">
                {inventory.data.items.flatMap(group => group.skus).slice(0, 5).map(sku => (
                  <li key={sku.id}><Link to={'/products?q=' + encodeURIComponent(sku.sku) + '&inspect=' + encodeURIComponent(sku.id) + (businessStatus === 'all' ? '&businessStatus=all' : '')}>{sku.sku} · {sku.name}</Link> <strong>{formatNumber(sku.onHand)}</strong></li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      <Link to={low ? '/products?stock=low-stock' : '/products?stock=range&stockTo=-1'+(includeInactive?'&businessStatus=all':'')}>
        {low ? 'Xem hàng sắp hết' : 'Xem tất cả hàng tồn âm'}
      </Link>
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
