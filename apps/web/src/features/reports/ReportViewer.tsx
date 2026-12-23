
import {useRef,useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {ReportDownloads} from './ReportDownloads.js';
import './report-viewer.css';

type Page=components['schemas']['ReportSamplePage'];
type Filters=components['schemas']['ReportSampleInput'];
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short'});
const stamp=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});
const integer=new Intl.NumberFormat('vi-VN');
export const reportAmount=(v:string|null)=>v===null?'N/A':integer.format(BigInt(v))+' ₫';
const today=()=>calendar.format(new Date());
const dayLabel=(date:string)=>date.split('-').reverse().join('/');
const keyFor=(accountId:string,id:string|undefined,page:number,find:string)=>['reports',accountId,id,page,find];

function ReportChart({data}:{data:Page}) {
  const [focus,setFocus]=useState<string>();
  const scale=data.series.reduce((largest,p)=>{
    const n=BigInt(p.amountVnd??'0'),abs=n<0n?-n:n;return abs>largest?abs:largest;
  },1n);
  return <section aria-label="Biểu đồ theo ngày">
    {data.series.length===0?<p>Không có dữ liệu để vẽ.</p>:<>
      <p>Trục giữa là 0. Khoản âm nằm bên trái; N/A không có cột.</p>
      <ol className="report-chart">
        {data.series.map(p=>{
          const n=BigInt(p.amountVnd??'0'),width=Number((n<0n?-n:n)*100n/scale);
          return <li key={p.day}>
            <button className="report-chart-row" type="button" onFocus={()=>setFocus(p.day)} onClick={()=>setFocus(p.day)}
              onPointerEnter={()=>setFocus(p.day)} aria-label={dayLabel(p.day)+': '+reportAmount(p.amountVnd)}>
              <span>{dayLabel(p.day)}</span>
              <span className="report-chart-track" aria-hidden="true">
                {p.amountVnd!==null&&n!==0n&&<i style={{width:Math.max(width,2)/2+'%',left:n<0n?'auto':'50%',right:n<0n?'50%':'auto'}} />}
              </span><span>{reportAmount(p.amountVnd)}</span>
            </button>
          </li>;
        })}
      </ol>
      <p aria-live="polite">{focus?dayLabel(focus)+': '+reportAmount(data.series.find(p=>p.day===focus)?.amountVnd??null):'Chọn một dòng để xem số tiền.'}</p>
    </>}
  </section>;
}

export function ReportViewer({accountId,daily=false,canExport=true,canPrint=true,canCash=false}:{accountId:string;daily?:boolean;canExport?:boolean;canPrint?:boolean;canCash?:boolean}) {
  const cache=useQueryClient();
  const [mode,setMode]=useState<'DAILY_SALES'|'DAILY_GOODS'|'DAILY_CASH'>('DAILY_SALES');
  const [sku,setSku]=useState('');
  const [from,setFrom]=useState(today);
  const [to,setTo]=useState(today);
  const [fromTime,setFromTime]=useState('');
  const [untilTime,setUntilTime]=useState('');
  const [findInput,setFindInput]=useState('');
  const [find,setFind]=useState('');
  const [page,setPage]=useState(1);
  const [targetPage,setTargetPage]=useState('');
  const [view,setView]=useState<'table'|'chart'>('table');
  const [orientation,setOrientation]=useState<'portrait'|'landscape'>('portrait');
  const [zoom,setZoom]=useState(100);
  const [screenError,setScreenError]=useState('');
  const viewer=useRef<HTMLElement>(null);
  const run=useMutation({mutationFn:async(input:Filters)=>{
    const {data,error}=await api.POST('/api/v1/reports/snapshots',{body:input});
    if(!data)throw new Error(error?.detail??'Không lập được báo cáo.');
    return data;
  },onSuccess:value=>{
    setView('table');setPage(1);setTargetPage('');setFind('');setFindInput('');
    cache.setQueryData(keyFor(accountId,value.id,1,''),value);
  }});
  const id=run.data?.id;
  const result=useQuery({queryKey:keyFor(accountId,id,page,find),enabled:!!id,retry:false,staleTime:0,
    queryFn:async({signal})=>{
      const {data,error,response}=await api.GET('/api/v1/reports/snapshots/{id}',{
        params:{path:{id:id!},query:{page,...(find?{find}:{})}},signal});
      if(!data)throw new Error(error?.detail??(response.status===403?'Bạn chưa có quyền xem.':'Không đọc được bản báo cáo. Hãy làm mới.'));
      return data;
    }});
  const data=!run.isPending&&!run.isError&&!result.isError?result.data:undefined;
  const last=Math.max(1,Math.ceil((data?.matched??0)/(data?.pageSize??20)));
  function go(n:number){if(Number.isInteger(n)&&n>=1&&n<=last){setPage(n);setTargetPage('');}}
  async function fullscreen(){
    try{
      setScreenError('');
      if(document.fullscreenElement===viewer.current)await document.exitFullscreen();
      else if(viewer.current?.requestFullscreen)await viewer.current.requestFullscreen();
      else setScreenError('Trình duyệt này không hỗ trợ toàn màn hình.');
    }catch{setScreenError('Không thể mở toàn màn hình.');}
  }
  return <main className="report-workspace">
    <header>{daily?<><h1>Báo cáo cuối ngày</h1><p>Đọc chứng từ đã ghi nhận trong môi trường thử. Giờ Việt Nam.</p></>:<><h1>Báo cáo thử · Report Viewer</h1><p><strong>Dữ liệu giả lập</strong>. Không phải Báo cáo cuối ngày hoặc số liệu của cửa hàng.</p></>}</header>
    <div className="report-layout">
      <aside className="card report-filter">
        <h2>Kỳ báo cáo</h2>
        <form onSubmit={e=>{
          e.preventDefault();
          run.mutate({report:daily?mode:'ENGINE_SAMPLE',from,to,...(daily&&mode==='DAILY_GOODS'&&sku.trim()?{sku:sku.trim()}:{}),...(fromTime?{fromTime}:{}),...(untilTime?{untilTime}:{})});
        }}>
          {daily&&<label>Nội dung<select value={mode} onChange={e=>setMode(e.target.value==='DAILY_GOODS'?'DAILY_GOODS':e.target.value==='DAILY_CASH'?'DAILY_CASH':'DAILY_SALES')}>
            <option value="DAILY_SALES">Bán hàng (theo ngày bán)</option><option value="DAILY_GOODS">Hàng hóa</option>{canCash&&<option value="DAILY_CASH">Thu chi</option>}
          </select></label>}
          {daily&&mode==='DAILY_GOODS'&&<label>Mã SKU (không bắt buộc)<input value={sku} maxLength={100} onChange={e=>setSku(e.target.value)} /></label>}
          <label>Từ ngày<input type="date" required value={from} onChange={e=>setFrom(e.target.value)} /></label>
          <label>Đến ngày<input type="date" required min={from} value={to} onChange={e=>setTo(e.target.value)} /></label>
          <label>Từ giờ (không bắt buộc)<input type="time" value={fromTime} onChange={e=>setFromTime(e.target.value)} /></label>
          <label>Đến trước giờ<input inputMode="numeric" placeholder="24:00" value={untilTime} maxLength={5}
            onChange={e=>setUntilTime(e.target.value)} /></label>
          <button className="button" disabled={run.isPending}>Lập / Làm mới báo cáo</button>
        </form>
      </aside>
      <section ref={viewer} className="card report-result" aria-label="Kết quả báo cáo" data-orientation={orientation}>
        {(run.isPending||(id&&result.isPending))&&<p role="status">Đang tải báo cáo…</p>}
        {run.isError&&<p role="alert">{run.error.message}</p>}
        {!run.isError&&result.isError&&<p role="alert">{result.error.message}</p>}
        {!id&&!run.isPending&&!run.isError&&<p>Chọn kỳ và lập báo cáo để bắt đầu.</p>}
        {data&&<>
          <div className="report-meta">
            <h2>{daily?(data.filters.report==='DAILY_GOODS'?'Hàng hóa':data.filters.report==='DAILY_CASH'?'Thu chi':'Bán hàng')+' · Mya Cosmetics':'Mya Cosmetics · Kết quả mẫu'}</h2>
            <p>Kỳ {dayLabel(data.filters.from)} – {dayLabel(data.filters.to)}
              {data.filters.fromTime?' · '+data.filters.fromTime+' đến trước '+data.filters.untilTime:''}
              {data.filters.sku?' · SKU: '+data.filters.sku:''}{' · Lập lúc '+stamp.format(new Date(data.asOf))}</p>
            <p>{data.count} dòng{data.projection?.money!==false&&<> · {daily?(data.filters.report==='DAILY_CASH'?'Chênh lệch thu chi ngoài quỹ':'Doanh thu thuần cả kỳ'):'Tổng cả kỳ'}: <strong>{reportAmount(data.totalVnd)}</strong></>}</p>
            {data.projection?.notes.map(note=><p key={note}>{note}</p>)}
            {data.projection?.stats?.length? <details><summary>Tổng hợp</summary><dl>{data.projection.stats.map(item=><div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl></details>:null}
          </div>
          <div className="report-tools">
            <button type="button" className="button secondary" aria-pressed={view==='table'} onClick={()=>setView('table')}>Bảng</button>
            {data.projection?.money!==false&&<button type="button" className="button secondary" aria-pressed={view==='chart'} onClick={()=>setView('chart')}>Biểu đồ</button>}
            <label>Hướng giấy<select value={orientation} onChange={e=>setOrientation(e.target.value==='landscape'?'landscape':'portrait')}>
              <option value="portrait">Dọc</option><option value="landscape">Ngang</option>
            </select></label>
            <button type="button" className="button secondary" onClick={()=>setZoom(v=>Math.max(80,v-10))} disabled={zoom<=80} aria-label="Thu nhỏ">−</button>
            <span>{zoom}%</span>
            <button type="button" className="button secondary" onClick={()=>setZoom(v=>Math.min(140,v+10))} disabled={zoom>=140} aria-label="Phóng to">+</button>
            <button type="button" className="button secondary" onClick={()=>void fullscreen()}>Toàn màn hình</button>
          </div>
          {screenError&&<p role="alert">{screenError}</p>}
          {view==='table'&&(canExport||canPrint)&&<ReportDownloads key={data.id+orientation} id={data.id} orientation={orientation} canExport={canExport} canPrint={canPrint} />}
          <div style={{fontSize:zoom+'%'}}>
            {view==='chart'?<ReportChart key={data.id} data={data} />:<>
              <form className="report-tools" onSubmit={e=>{e.preventDefault();setPage(1);setFind(findInput.trim());}}>
                <label>Tìm trong kết quả<input value={findInput} onChange={e=>setFindInput(e.target.value)} maxLength={80} /></label>
                <button type="submit" className="button secondary">Tìm</button>
              </form>
              {data.rows.length===0?<p role="status">{data.count?'Không có dòng khớp nội dung tìm.':'Không có dữ liệu trong kỳ.'}</p>:
                <div className="report-table-scroll"><table>
                  <caption className="sr-only">{daily?'Chứng từ cuối ngày':'Dòng báo cáo thử'}</caption>
                  <thead><tr><th scope="col">Mã</th><th scope="col">Diễn giải</th><th scope="col">Thời điểm</th>{data.projection?.money!==false&&<th scope="col">{daily?(data.filters.report==='DAILY_CASH'?'Thu chi ngoài quỹ':'Doanh thu (VND)'):'Giá trị mẫu'}</th>}{data.projection?.columns.map(col=><th key={col.label} scope="col">{col.label}</th>)}</tr></thead>
                  <tbody>{data.rows.map(row=><tr key={row.id}><th scope="row">{row.code}</th>
                    <td>{row.label}</td><td>{stamp.format(new Date(row.at))}</td>{data.projection?.money!==false&&<td>{reportAmount(row.amountVnd)}</td>}{data.projection?.columns.map((col,i)=><td key={col.label}>{col.money?reportAmount(row.values?.[i]??null):row.values?.[i]??'N/A'}</td>)}</tr>)}</tbody>
                </table></div>}
              <form className="report-tools" onSubmit={e=>{e.preventDefault();go(Number(targetPage));}}>
                <button type="button" className="button secondary" disabled={page===1} onClick={()=>go(1)}>Đầu</button>
                <button type="button" className="button secondary" disabled={page===1} onClick={()=>go(page-1)}>Trước</button>
                <label>Trang<input value={targetPage} onChange={e=>setTargetPage(e.target.value)} placeholder={String(page)}
                  type="number" min={1} max={last}/></label>
                <button className="button secondary" type="submit">Đến trang</button><span>{page}/{last}</span>
                <button type="button" className="button secondary" disabled={page===last} onClick={()=>go(page+1)}>Sau</button>
                <button type="button" className="button secondary" disabled={page===last} onClick={()=>go(last)}>Cuối</button>
              </form>
            </>}
          </div>
        </>}
      </section>
    </div>
  </main>;
}
