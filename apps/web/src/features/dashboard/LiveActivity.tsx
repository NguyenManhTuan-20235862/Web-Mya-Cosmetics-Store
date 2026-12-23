import {useEffect,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api} from '@mya/api-client';

const label={INVOICE:'Ghi nhận hóa đơn',RETURN:'Nhận hàng bán trả lại',RECEIPT:'Ghi phiếu thu',REFUND:'Hoàn tiền trả hàng',DELIVERY:'Lập vận đơn',DELIVERY_RECEIPT:'Xác nhận thu COD',DELIVERY_RETURN:'Nhận trả hàng giao',DELIVERY_REFUND:'Hoàn tiền hàng giao'};
const date=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const relative=new Intl.RelativeTimeFormat('vi-VN',{numeric:'auto'});
function recent(at:string,now:number) {
  const minutes=Math.max(0,Math.floor((now-Date.parse(at))/60_000));
  if(minutes===0)return 'Vừa xong';
  return minutes<60?relative.format(-minutes,'minute'):minutes<1440?relative.format(-Math.floor(minutes/60),'hour'):date.format(new Date(at));
}

export function LiveActivity({accountId}:{accountId:string}) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(Date.now()),60_000);
    return ()=>window.clearInterval(timer);
  },[]);
  const events=useQuery({queryKey:['dashboard','activity',accountId],refetchInterval:60_000,retry:false,
    queryFn:async({signal})=>{
      const {data,error}=await api.GET('/api/v1/dashboard/activity',{signal});
      if(!data)throw new Error(error?.detail??'Không tải được hoạt động.');
      return data.items;
    }});
  return <section className="dashboard-panel dashboard-live-feed" aria-labelledby="live-activity">
    <div className="dashboard-panel-heading"><h2 id="live-activity">Hoạt động bán hàng gần đây</h2>
      <span className="dashboard-note">POS và giao hàng thử</span></div>
    {events.isPending?<p role="status">Đang tải hoạt động…</p>:events.isError?<div>
      <p role="alert">{events.error.message}</p>
      <button type="button" className="button secondary" onClick={()=>void events.refetch()}>Thử lại</button>
    </div>:events.data.length?<ol className="dashboard-activity-list dashboard-live-activity">
      {events.data.map(item=><li key={item.kind+item.id}>
        <div><strong>{label[item.kind]}</strong><p>
          <Link to={(item.kind.startsWith('DELIVERY')?'/orders/shipments?q='+encodeURIComponent(item.code)+(item.shipmentId?'&id='+encodeURIComponent(item.shipmentId):''):(item.kind==='RETURN'||item.kind==='REFUND'?'/orders/sales-returns':'/orders/invoices')
            +'?code='+encodeURIComponent(item.code))}>{item.code}</Link> · {item.employeeId?<Link to={'/employees?id='+encodeURIComponent(item.employeeId)}>{item.actor}</Link>:item.actor}
        </p></div>
        <time dateTime={item.at} title={date.format(new Date(item.at))}>{recent(item.at,now)}</time>
      </li>)}
    </ol>:<p>Chưa có hoạt động trong phạm vi này.</p>}
  </section>;
}
