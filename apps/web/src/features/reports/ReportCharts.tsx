import {useState} from 'react';
import type {components} from '@mya/api-client';
import {niceStep,shortVnd} from '../dashboard/chart-scale.js';
import {dayLabel,plainNumber,reportAmount} from './report-format.js';

type Page=components['schemas']['ReportSamplePage'];
const chartMicros=(value:string|null)=>{const v=value??'0',negative=v.startsWith('-'),[whole,fraction='']=v.replace(/^-/u,'').split('.');return BigInt(whole!+fraction.padEnd(6,'0'))*(negative?-1n:1n);};
const nextDay=(day:string)=>new Date(Date.parse(day+'T00:00:00Z')+86_400_000).toISOString().slice(0,10);
const vnDay=(at:string)=>new Date(Date.parse(at)+7*3_600_000).toISOString().slice(0,10);

/** Cột theo ngày. Ngày không có chứng từ vẫn giữ chỗ để khoảng cách đúng lịch. */
export function DayChart({data,title}:{data:Page;title:string}) {
  const [active,setActive]=useState('');
  const known=new Map(data.series.map(p=>[p.day,p.amountVnd])),today=vnDay(data.asOf);
  const days:{day:string;value:string|null}[]=[];
  for(let day=data.filters.from;day<=data.filters.to&&day<=today;day=nextDay(day))days.push({day,value:known.has(day)?known.get(day)!:'0'});
  const numbers=days.map(p=>Number(p.value??0)),top=Math.max(0,...numbers),bottom=Math.max(0,...numbers.map(n=>-n));
  const step=top+bottom?niceStep(top+bottom,8):1,up=Math.ceil(top/step),down=Math.ceil(bottom/step),rows=up+down;
  const zero=rows?up/rows*100:100;
  const point=days.find(p=>p.day===active);
  return <section className="report-panel" aria-label="Biểu đồ theo ngày">
    <h2>{title}</h2>
    {!data.count?<p className="work-state">Không có dữ liệu trong kỳ.</p>:<>
      <div className="report-columns">
        <div className="report-axis" aria-hidden="true">{Array.from({length:rows+1},(_,i)=><span key={i} style={{insetBlockStart:(rows?i/rows*100:100)+'%'}}>{shortVnd(BigInt((up-i)*step))}</span>)}</div>
        <div className="report-plot-scroll"><div className="report-plot">
          {Array.from({length:rows+1},(_,i)=><i key={i} className="report-guide" data-zero={i===up||undefined} aria-hidden="true" style={{insetBlockStart:`calc((100% - 1.75rem) * ${rows?i/rows:1})`}}/>)}
          {days.map((p,i)=>{
            const n=numbers[i]!,size=rows?Math.abs(n)/step/rows*100:0;
            return <button key={p.day} type="button" className="report-column" data-active={p.day===active||undefined} aria-label={dayLabel(p.day)+': '+reportAmount(p.value)}
              onFocus={()=>setActive(p.day)} onClick={()=>setActive(p.day)} onPointerEnter={()=>setActive(p.day)}>
              <span>{n!==0&&<i style={{blockSize:Math.max(size,0.5)+'%',insetBlockStart:n>0?Math.min(zero-size,zero-0.5)+'%':zero+'%'}}/>}</span>
              <small>{days.length>12?p.day.slice(8):p.day.slice(8)+'/'+p.day.slice(5,7)}</small>
            </button>;
          })}
        </div></div>
      </div>
      <p className="report-reading" aria-live="polite">{point?<>{dayLabel(point.day)}: <strong>{reportAmount(point.value)}</strong></>:'Chọn một cột để xem số tiền.'}</p>
      {days.some(p=>p.value===null)&&<p className="work-hint">Ngày thiếu dữ liệu nguồn hiện N/A và không có cột.</p>}
    </>}
  </section>;
}

/** Có số âm thì gốc 0 ở giữa; không có thì cột chạy hết bề ngang từ mép trái. */
const bar=(percent:number,negative:boolean,signed:boolean)=>signed?{width:percent/2+'%',left:negative?'auto':'50%',right:negative?'50%':'auto'}:{width:percent+'%',left:0};

type RankItem={key:string;label:string;value:bigint;text:string};
function Ranking({items}:{items:readonly RankItem[]}) {
  const [focus,setFocus]=useState('');
  const size=(n:bigint)=>n<0n?-n:n;
  const scale=items.reduce((m,x)=>size(x.value)>m?size(x.value):m,1n),signed=items.some(x=>x.value<0n);
  return <>
    <ol className="report-chart" data-signed={signed||undefined}>{items.map(x=>{
      const read=()=>setFocus(x.label+': '+x.text);
      return <li key={x.key}><button type="button" className="report-chart-row" aria-label={x.label+': '+x.text} onFocus={read} onClick={read} onPointerEnter={read}>
        <span>{x.label}</span>
        <span className="report-chart-track" aria-hidden="true">{x.value!==0n&&<i style={bar(Math.max(Number(size(x.value)*100n/scale),2),x.value<0n,signed)}/>}</span>
        <span>{x.text}</span>
      </button></li>;
    })}</ol>
    <p className="sr-only" aria-live="polite">{focus}</p>
  </>;
}

export function TopChart({data,title}:{data:Page;title:string}) {
  const items=(data.top10??[]).map(x=>({key:x.id,label:x.unit?x.label+' ('+x.unit+')':x.label,value:chartMicros(x.amountVnd),text:reportAmount(x.amountVnd)}));
  return <section className="report-panel" aria-label="Biểu đồ Top 10"><h2>{title}</h2>
    {items.length?<Ranking items={items}/>:<p className="work-state">Không có dữ liệu trong kỳ.</p>}
  </section>;
}

/** Số lượng khác đơn vị không so với nhau, nên mỗi đơn vị một bảng xếp hạng. */
export function QuantityChart({items,title}:{items:NonNullable<NonNullable<Page['projection']>['quantityTop']>;title:string}) {
  const groups=new Map<string,typeof items>();
  for(const x of items){const key=x.unitKey??x.unit;groups.set(key,[...(groups.get(key)??[]),x]);}
  return <section className="report-panel" aria-label="Top 10 số lượng"><h2>{title}</h2>
    {[...groups].map(([key,rows])=><div key={key}><h3>Đơn vị: {rows[0]!.unit}</h3>
      <Ranking items={rows.map((x,i)=>({key:String(i),label:x.label,value:BigInt(x.quantity),text:plainNumber(x.quantity)+' '+x.unit}))}/></div>)}
  </section>;
}
