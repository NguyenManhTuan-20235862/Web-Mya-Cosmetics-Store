
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router';
import {listProductCatalogPage} from '../products/product-catalog.js';

function Count({accountId,inStock}:{accountId:string;inStock:boolean}) {
  const kind=inStock?'in':'zero';
  const count=useQuery({queryKey:['dashboard','stock-count',kind,accountId],refetchInterval:60_000,retry:false,
    queryFn:({signal})=>listProductCatalogPage({q:'',businessStatus:'active',page:1,pageSize:10,
      ...(inStock?{stock:'in'}:{stock:'range',stockFrom:0,stockTo:0})},signal)});
  return <div className="dashboard-metric">
    <dt><Link to={inStock?'/products?stock=in':'/products?stock=range&stockFrom=0&stockTo=0'}>{inStock?'SKU còn hàng':'SKU hết hàng'}</Link></dt>
    <dd>{count.isPending?'Đang tải…':count.isError?<button type="button" className="button secondary" onClick={()=>void count.refetch()}>Không tải được · Thử lại</button>:count.data.totalSkus}</dd>
  </div>;
}

export function StockCounts({accountId}:{accountId:string}) {
  return <section aria-labelledby="dashboard-stock-counts"><h2 id="dashboard-stock-counts">Tổng quan tồn kho</h2>
    <p className="dashboard-note">Đếm SKU đang kinh doanh. SKU tồn âm được cảnh báo riêng. Chưa tổng hợp tổng lượng hoặc giá trị tồn kho.</p>
    <dl className="dashboard-metrics dashboard-live-metrics">
      <Count accountId={accountId} inStock /><Count accountId={accountId} inStock={false} />
    </dl>
  </section>;
}
