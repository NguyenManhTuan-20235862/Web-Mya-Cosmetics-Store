
import {useEffect,useId,useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {vnd} from './SalesSummary.js';
import {Explain} from './Explain.js';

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
const short=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
/** Mốc trục viết gọn; số đầy đủ nằm ở dòng dưới biểu đồ và trong bảng số liệu. */
function axisLabel(value:bigint) {
  const n=Number(abs(value)),sign=value<0n?'−':'';
  const [size,unit]=n>=1e9?[1e9,' tỷ']:n>=1e6?[1e6,' tr']:n>=1e3?[1e3,' nghìn']:[1,' ₫'];
  return sign+short.format(n/size)+unit;
}

export function LiveRevenue({accountId}:{accountId:string}) {
  const [period,setPeriod]=useState<DashboardPeriod>('THIS_MONTH');
  const [group,setGroup]=useState<(typeof groups)[number][0]>('day');
  const [active,setActive]=useState<string>();
  const tooltipId=useId();
  const result=useQuery({queryKey:['dashboard','chart',accountId,period,group],refetchInterval:60_000,retry:false,
    queryFn:async({signal})=>{
      const {data,error}=await api.GET('/api/v1/dashboard/revenue',{params:{query:{period,group}},signal});
      if(!data)throw new Error(error?.detail??'Không tải được doanh thu.');
      return data;
    }});
  const label=(key:string)=>group==='day'?key.slice(8)+'/'+key.slice(5,7)
    :group==='hour'?key.padStart(2,'0')+'h':key==='7'?'Chủ nhật':'Thứ '+(Number(key)+1);
  const data=result.data;
  // Phần trên và phần dưới trục chia chiều cao theo giá trị lớn nhất mỗi bên, nên cột âm và dương cùng một thang.
  const top=data?.points.reduce((m,p)=>BigInt(p.vnd)>m?BigInt(p.vnd):m,0n)??0n;
  const bottom=data?.points.reduce((m,p)=>-BigInt(p.vnd)>m?-BigInt(p.vnd):m,0n)??0n;
  const downShare=top+bottom>0n?Number(bottom*1000n/(top+bottom))/1000:0;
  const point=data?.points.find(p=>p.key===active);
  const peak=top>0n?data?.points.find(p=>BigInt(p.vnd)===top):undefined;
  const upShare=1-downShare;
  const marks=top+bottom===0n?[]:[
    ...(upShare>=0.2?[{at:0,value:top}]:[]),...(upShare>=0.5?[{at:upShare/2,value:top/2n}]:[]),
    {at:upShare,value:0n},...(downShare>=0.2?[{at:1,value:-bottom}]:[]),
  ];
  // Màn hẹp không đủ chỗ cho cả tháng: mở ở ngày mới nhất thay vì ngày đầu.
  const scroller=useRef<HTMLDivElement>(null);
  const ready=data!==undefined;
  useEffect(()=>{
    const box=scroller.current;
    if(ready&&box)box.scrollLeft=group==='day'?box.scrollWidth:0;
  },[ready,period,group]);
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
      <p className="dashboard-live-total" aria-live="polite">Tổng trong kỳ: <strong>{vnd(data.totalVnd)}</strong></p>
      <div className="dashboard-live-plot">
      <div className="dashboard-live-axis" aria-hidden="true">{marks.map(m=><span key={m.at} style={{insetBlockStart:m.at*11+'rem'}}>{axisLabel(m.value)}</span>)}</div>
      <div className="dashboard-live-scroll" ref={scroller}><div className="dashboard-live-chart" data-signed={bottom>0n||undefined} aria-label="Các cột doanh thu thuần">
        {marks.filter(m=>m.value!==0n).map(m=><i key={m.at} className="dashboard-live-guide" aria-hidden="true" style={{insetBlockStart:m.at*11+'rem'}}/>)}
        {data.points.map(p=>{
          const n=BigInt(p.vnd),side=n<0n?bottom:top,height=side?Number(abs(n)*100n/side):0;
          return <button key={p.key} type="button" className="dashboard-live-bar" data-peak={p===peak||undefined} data-active={p===point||undefined} style={bottom>0n?{gridTemplateRows:`${11*(1-downShare)}rem ${11*downShare}rem auto`}:undefined}
            aria-label={label(p.key)+': '+vnd(p.vnd)} aria-describedby={p===point?tooltipId:undefined}
            onFocus={()=>setActive(p.key)} onClick={()=>setActive(p.key)} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setActive(undefined);}}}
            onPointerEnter={()=>setActive(p.key)}>
            <span className="dashboard-live-bar-up"><i style={{height:n>0n?Math.max(2,height)+'%':'0%'}} /></span>
            <span className="dashboard-live-bar-down"><i style={{height:n<0n?Math.max(2,height)+'%':'0%'}} /></span>
            <small>{p.key.length>2?p.key.slice(-2):label(p.key)}</small>
          </button>;
        })}
      </div></div></div>
      <p id={tooltipId} className={point?'dashboard-note dashboard-chart-tooltip':'dashboard-note'} role={point?'tooltip':undefined} aria-live="polite">{point?label(point.key)+': '+vnd(point.vnd):peak?'Cao nhất '+label(peak.key)+': '+vnd(peak.vnd)+'. Chọn cột khác để xem số tiền.':'Chọn một cột để xem số tiền.'}</p>
      <Explain about="doanh thu thuần">Doanh thu thuần là tiền hàng đã thu trừ tiền đã hoàn, tính vào lúc khoản tiền được ghi nhận chứ không theo ngày lập hóa đơn.</Explain>
      <details className="dashboard-source-data"><summary>Xem bảng số liệu theo kỳ</summary><div className="dashboard-table-scroll"><table>
        <thead><tr><th scope="col">Thời gian</th><th scope="col">Doanh thu thuần</th></tr></thead>
        <tbody>{data.points.map(p=><tr key={p.key}><th scope="row">{label(p.key)}</th><td>{vnd(p.vnd)}</td></tr>)}</tbody>
      </table></div></details>
    </>}
  </section>;
}
