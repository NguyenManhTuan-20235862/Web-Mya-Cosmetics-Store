import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';

export function OriginReconciliationAlert({accountId}:{accountId:string}){
  const query=useQuery({
    queryKey:['dashboard','origin-reconciliation',accountId],
    gcTime:0,retry:false,refetchInterval:60_000,
    queryFn:async({signal})=>{
      const response=await api.GET('/api/v1/settings/origin/reconciliation',{signal});
      if(!response.data)throw new Error('Không tải được trạng thái đối soát.');
      return response.data;
    },
  });
  const state=query.isError?undefined:query.data;
  if(!state?.enabled||!state.alert)return null;
  const today=state.runs.filter(run=>run.runDay===state.dueDay);
  const totals=today.reduce((result,{diagnostics:d})=>({
    warehouse:result.warehouse+Number(d.warehouseUnavailable),
    unmapped:result.unmapped+d.unmappedActive,
    catalog:result.catalog+d.missingMappedCatalog,
    order:result.order+d.missingOrderProjection,
    lagged:result.lagged+d.laggedEvents,
  }),{warehouse:0,unmapped:0,catalog:0,order:0,lagged:0});
  return <section className="dashboard-panel dashboard-origin-alert" aria-labelledby="origin-reconciliation-alert-title">
    <div role="alert">
      <h2 id="origin-reconciliation-alert-title">Cảnh báo đối soát Store–Origin</h2>
      <p>Báo cáo đến hạn ngày {state.dueDay.split('-').reverse().join('/')}. Cần kiểm tra nguồn dữ liệu tại Store.</p>
      <ul>
        {state.awaiting>0&&<li>{state.awaiting} tài khoản tích hợp chưa có báo cáo đêm đến hạn.</li>}
        {totals.warehouse>0&&<li>Kho phục vụ web chưa được cấu hình hoặc không hoạt động.</li>}
        {totals.unmapped>0&&<li>{totals.unmapped} lượt hàng hóa đang bán chưa có ánh xạ.</li>}
        {totals.catalog>0&&<li>{totals.catalog} lượt ánh xạ hàng hóa chưa xác minh được.</li>}
        {totals.order>0&&<li>{totals.order} lượt đơn web chưa xác minh được dữ liệu hoặc phiên bản.</li>}
        {totals.lagged>0&&<li>{totals.lagged} lượt sự kiện chờ phát quá 60 giây.</li>}
      </ul>
      <p className="dashboard-note">Đây là kiểm tra cục bộ của Store. Chưa có kết quả so sánh từ Origin. Hệ thống không tự sửa dữ liệu.</p>
    </div>
  </section>;
}
