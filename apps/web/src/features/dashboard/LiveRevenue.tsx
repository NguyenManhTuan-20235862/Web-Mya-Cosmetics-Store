
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {vnd} from './SalesSummary.js';

export const periodOptions=[
  ['TODAY','Hôm nay'],['YESTERDAY','Hôm qua'],['LAST_7_DAYS','7 ngày qua'],['THIS_MONTH','Tháng này'],['LAST_MONTH','Tháng trước'],
] as const;
export type DashboardPeriod=(typeof periodOptions)[number][0];
const groups=[['day','Theo ngày'],['hour','Theo giờ'],['weekday','Theo thứ']] as const;

export function PeriodSelect({label,value,onChange}:{label:string;value:DashboardPeriod;onChange:(value:DashboardPeriod)=>void}) {
  return <label className="dashboard-filter"><span className="sr-only">{label}</span>
    <select value={value} onChange={e=>{const picked=periodOptions.find(([id])=>id===e.target.value);if(picked)onChange(picked[0]);}}>
      {periodOptions.map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></label>;
}
const abs=(n:bigint)=>n<0n?-n:n;

export function LiveRevenue({accountId}:{accountId:string}) {
  const [period,setPeriod]=useState<DashboardPeriod>('THIS_MONTH');
  const [group,setGroup]=useState<(typeof groups)[number][0]>('day');
  const [active,setActive]=useState<string>();
  const result=useQuery({queryKey:['dashboard','chart',accountId,period,group],refetchInterval:60_000,retry:false,
    queryFn:async({signal})=>{
      const {data,error}=await api.GET('/api/v1/dashboard/revenue',{params:{query:{period,group}},signal});
      if(!data)throw new Error(error?.detail??'Không tải được doanh thu.');
      return data;
    }});
  const label=(key:string)=>group==='day'?key.slice(8)+'/'+key.slice(5,7)
    :group==='hour'?key.padStart(2,'0')+'h':key==='7'?'Chủ nhật':'Thứ '+(Number(key)+1);
  const data=result.data;
  const max=data?.points.reduce((m,p)=>abs(BigInt(p.vnd))>m?abs(BigInt(p.vnd)):m,1n)??1n;
  const point=data?.points.find(p=>p.key===active);
  return <section className="dashboard-panel" aria-labelledby="live-revenue">
    <div className="dashboard-panel-heading"><h2 id="live-revenue">Doanh thu thuần theo kỳ</h2>
      <PeriodSelect label="Kỳ biểu đồ doanh thu" value={period} onChange={v=>{setPeriod(v);setActive(undefined);}} /></div>
    <div className="dashboard-segments" role="group" aria-label="Cách nhóm biểu đồ doanh thu">
      {groups.map(([id,text])=><button key={id} type="button" aria-pressed={group===id}
        onClick={()=>{setGroup(id);setActive(undefined);}}>{text}</button>)}
    </div>
    {result.isPending?<p role="status">Đang tải biểu đồ…</p>:result.isError?<div>
      <p role="alert">{result.error.message}</p>
      <button type="button" className="button secondary" onClick={()=>void result.refetch()}>Thử lại</button>
    </div>:data&&<>
      <p className="dashboard-note">Theo thời điểm đủ điều kiện ghi nhận tiền hàng thực thu/hoàn/đảo; không phải giá trị hóa đơn bán trong kỳ.</p>
      <p aria-live="polite">Tổng trong kỳ đã đối soát: <strong>{vnd(data.totalVnd)}</strong></p>
      <div className="dashboard-live-scroll"><div className="dashboard-live-chart" aria-label="Các cột doanh thu thuần">
        {data.points.map(p=>{
          const n=BigInt(p.vnd),height=Number(abs(n)*100n/max);
          return <button key={p.key} type="button" className="dashboard-live-bar"
            aria-label={label(p.key)+': '+vnd(p.vnd)} onFocus={()=>setActive(p.key)} onClick={()=>setActive(p.key)}
            onPointerEnter={()=>setActive(p.key)}>
            <span className="dashboard-live-bar-up"><i style={{height:n>0n?Math.max(2,height)+'%':'0%'}} /></span>
            <span className="dashboard-live-bar-down"><i style={{height:n<0n?Math.max(2,height)+'%':'0%'}} /></span>
            <small>{p.key.length>2?p.key.slice(-2):label(p.key)}</small>
          </button>;
        })}
      </div></div>
      <p className="dashboard-note" aria-live="polite">{point?label(point.key)+': '+vnd(point.vnd):'Chọn một cột để xem số tiền.'}</p>
      <details><summary>Xem bảng số liệu theo kỳ</summary><table>
        <thead><tr><th scope="col">Thời gian</th><th scope="col">Doanh thu thuần</th></tr></thead>
        <tbody>{data.points.map(p=><tr key={p.key}><th scope="row">{label(p.key)}</th><td>{vnd(p.vnd)}</td></tr>)}</tbody>
      </table></details>
    </>}
  </section>;
}
