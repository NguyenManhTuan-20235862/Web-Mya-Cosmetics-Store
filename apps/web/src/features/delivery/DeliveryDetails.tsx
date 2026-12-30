import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link,useNavigate} from 'react-router';
import {api} from '@mya/api-client';
import {FilterPopover} from '../../app/FilterPopover.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkRetry} from '../../app/WorkSearch.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {deliveryOverviewPath} from './DeliveryOverview.js';
import {DeliveryPeriodFilter,DeliveryRefresh,money,whole,useDeliveryOverview,useDeliveryRange} from './DeliveryPeriodFilter.js';
import {labels,shipmentTone,stateOrder,type ShipmentState} from './shipment-states.js';
import './delivery.css';

const sizes=[10,20,50,100] as const;
const shown=stateOrder.slice(0,8),others=stateOrder.slice(8);
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});

export function DeliveryDetails() {
  const {range,change,search,params}=useDeliveryRange(),navigate=useNavigate();
  const asked=params.get('state')??'',state=Object.hasOwn(labels,asked)?asked as ShipmentState:'';
  const [page,setPage]=useState(1),[pageSize,setSize]=useState<typeof sizes[number]>(20);
  const {query:q,data}=useDeliveryOverview(range);
  const filters={from:range.from,to:range.to,...(state&&{state})};
  const list=useQuery({queryKey:['shipments',filters,page,pageSize],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipments',{signal,params:{query:{...filters,page,pageSize}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được vận đơn.');
    return r.data;
  }});
  function choose(next:ShipmentState|''){setPage(1);change(range,next?{state:next}:{});}
  // Số đếm chỉ hiện khi đúng kỳ đang chọn, tránh ghép số kỳ cũ với danh sách kỳ mới.
  const summary=q.data;
  const count=(key:ShipmentState)=>summary?summary.rows.find(r=>r.state===key)?.count??0:undefined;
  const badge=(n:number|undefined)=>n===undefined?null:<> <span className="delivery-tab-count">{n.toLocaleString('vi-VN')}</span></>;
  const other=others.find(key=>key===state);
  const reload=()=>{void q.refetch();void list.refetch();};
  return <div className="work-page">
    <header className="work-bar">
      <Link className="delivery-back" to={deliveryOverviewPath+search()} aria-label="Về Quản lý giao hàng" title="Về Quản lý giao hàng"><ListToolbarIcon name="chevronLeft"/></Link>
      <h1>Chi tiết đơn giao và thu chi</h1>
      <div className="work-bar-actions"><DeliveryRefresh asOf={data?.asOf} busy={q.isFetching||list.isFetching} onRefresh={reload}/></div>
    </header>
    <section className="delivery-panel delivery-summary" aria-label="Số liệu tổng hợp">
      <dl>
        <div><dt>Số lượng đơn hàng</dt><dd>{whole(summary?.totals?.count)}</dd></div>
        <div><dt>Tổng tiền thu hộ</dt><dd>{money(summary?.totals?.codVnd)}</dd></div>
        <div><dt>Tổng phí giao hàng</dt><dd>{money(summary?.totals?.shippingVnd)}</dd></div>
      </dl>
      <DeliveryPeriodFilter value={range} onChange={value=>{setPage(1);change(value,state?{state}:{});}}/>
    </section>
    {q.error&&<WorkRetry onRetry={()=>void q.refetch()}>{q.error.message}</WorkRetry>}
    <div className="work-body"><section className="work-frame" aria-label="Danh sách vận đơn">
      <div className="delivery-tabs">
        <div className="work-tabs" role="group" aria-label="Trạng thái giao hàng">
          <button type="button" aria-pressed={!state} onClick={()=>choose('')}>Tất cả{badge(summary?.totals?.count)}</button>
          {shown.map(key=><button key={key} type="button" aria-pressed={state===key} onClick={()=>choose(key)}>{labels[key]}{badge(count(key))}</button>)}
          <FilterPopover label="Trạng thái khác" className={'delivery-more'+(other?' delivery-more-on':'')} value={other?labels[other]+(count(other)===undefined?'':' '+count(other)):'Khác'} icon={<ListToolbarIcon name="chevron"/>}>
            {close=><div className="delivery-options">{others.map(key=><button key={key} type="button" aria-pressed={state===key} onClick={()=>{close();choose(key);}}>{labels[key]}{badge(count(key))}</button>)}</div>}
          </FilterPopover>
        </div>
        <TableExport title="Xuất danh sách vận đơn" description={'Xuất vận đơn '+(state?labels[state].toLowerCase()+' ':'')+'trong thời gian đang chọn, tối đa 50.000 dòng.'} prefix="VanDon" success="Đã tạo tệp vận đơn."
          disabled={list.isPending||list.isError||!list.data?.total}
          request={format=>api.POST('/api/v1/shipments/export',{parseAs:'blob',body:{format,scope:'filtered',filters}})}/>
      </div>
      {list.isPending?<p className="work-state" role="status">Đang tải vận đơn…</p>:list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
        <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng vận đơn">
          {!list.data.items.length?<p className="work-state">Không có vận đơn trong thời gian này.</p>:
          <table className="work-table" data-cards=""><thead><tr>
            <th scope="col">Mã vận đơn</th><th scope="col">Thời gian tạo</th><th scope="col">Mã hóa đơn</th><th scope="col">Trạng thái giao</th><th scope="col" className="numeric">Thu hộ (COD)</th><th scope="col" className="numeric">Phí giao hàng</th>
          </tr>{list.data.totals&&<tr className="work-total"><td colSpan={4}>Tổng</td><td className="numeric" data-label="Thu hộ (COD)">{money(list.data.totals.codVnd)}</td><td className="numeric" data-label="Phí giao hàng">{money(list.data.totals.shippingVnd)}</td></tr>}</thead>
          <tbody>{list.data.items.map(r=>{const to='/orders/shipments?'+new URLSearchParams({q:r.code,id:r.id});return <tr key={r.id} className="delivery-row" onClick={e=>{if(!(e.target as Element).closest('a'))void navigate(to);}}>
            <td><Link className="text-link work-code" to={to}>{r.code}</Link></td>
            <td className="work-code" data-label="Thời gian tạo">{clock.format(new Date(r.createdAt))}</td><td className="work-code" data-label="Mã hóa đơn">{r.invoiceCode}</td>
            <td data-label="Trạng thái giao"><span className="work-badge" data-tone={shipmentTone(r.state)}>{labels[r.state]}</span></td>
            <td className="numeric" data-label="Thu hộ (COD)">{money(r.codVnd)}</td><td className="numeric" data-label="Phí giao hàng">{money(r.shippingVnd)}</td>
          </tr>;})}</tbody></table>}
        </div>
        <ListPagination label="Phân trang vận đơn" itemLabel="vận đơn" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
          pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={setPage} onPageSize={n=>{setSize(n as typeof pageSize);setPage(1);}}/>
      </>}
    </section></div>
  </div>;
}
