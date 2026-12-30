import {useState} from 'react';
import type {components} from '@mya/api-client';
import {niceStep,shortVnd} from '../dashboard/chart-scale.js';
import {dayLabel,plainNumber,reportAmount} from './report-format.js';

type Page=components['schemas']['ReportSamplePage'];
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

type RankItem={key:string;label:string;value:number;text:string};
const count=(value:bigint)=>plainNumber(String(value));
/** Thanh ngang có trục giá trị ở dưới; có số âm thì gốc 0 lùi vào trong để thanh âm chạy sang trái. */
function Ranking({items,mark}:{items:readonly RankItem[];mark:(value:bigint)=>string}) {
  const [focus,setFocus]=useState('');
  const top=Math.max(0,...items.map(x=>x.value)),bottom=Math.max(0,...items.map(x=>-x.value));
  const step=top+bottom?niceStep(top+bottom,8):1,up=Math.ceil(top/step),down=Math.ceil(bottom/step),parts=Math.max(1,up+down);
  const at=(value:number)=>(value/step+down)/parts*100;
  return <>
    <ol className="report-chart" style={{['--report-parts' as string]:parts}}>{items.map(x=>{
      const read=()=>setFocus(x.label+': '+x.text);
      return <li key={x.key}><button type="button" className="report-chart-row" aria-label={x.label+': '+x.text} onFocus={read} onClick={read} onPointerEnter={read}>
        <span>{x.label}</span>
        <span className="report-chart-track" aria-hidden="true">{down>0&&<b style={{insetInlineStart:at(0)+'%'}}/>}
          {x.value!==0&&<i style={{insetInlineStart:Math.min(at(0),at(x.value))+'%',inlineSize:`max(2px, ${Math.abs(at(x.value)-at(0))}%)`}}/>}</span>
        <span>{x.text}</span>
      </button></li>;
    })}
      <li className="report-chart-axis" aria-hidden="true"><div>{Array.from({length:parts+1},(_,i)=><span key={i} style={{insetInlineStart:i/parts*100+'%'}}>{mark(BigInt(Math.round((i-down)*step)))}</span>)}</div></li>
    </ol>
    <p className="sr-only" aria-live="polite">{focus}</p>
  </>;
}

export function TopChart({data,title}:{data:Page;title:string}) {
  const items=(data.top10??[]).map(x=>({key:x.id,label:x.unit?x.label+' ('+x.unit+')':x.label,value:Number(x.amountVnd??0),text:reportAmount(x.amountVnd)}));
  return <section className="report-panel" aria-label="Biểu đồ Top 10"><h2>{title}</h2>
    {items.length?<Ranking items={items} mark={shortVnd}/>:<p className="work-state">Không có dữ liệu trong kỳ.</p>}
  </section>;
}

/** Số lượng khác đơn vị không so với nhau, nên mỗi đơn vị một bảng xếp hạng. */
export function QuantityChart({items,title}:{items:NonNullable<NonNullable<Page['projection']>['quantityTop']>;title:string}) {
  const groups=new Map<string,typeof items>();
  for(const x of items){const key=x.unitKey??x.unit;groups.set(key,[...(groups.get(key)??[]),x]);}
  return <section className="report-panel" aria-label="Top 10 số lượng"><h2>{title}</h2>
    {[...groups].map(([key,rows])=><div key={key}><h3>Đơn vị: {rows[0]!.unit}</h3>
      <Ranking mark={count} items={rows.map((x,i)=>({key:String(i),label:x.label,value:Number(x.quantity),text:plainNumber(x.quantity)+' '+x.unit}))}/></div>)}
  </section>;
}
