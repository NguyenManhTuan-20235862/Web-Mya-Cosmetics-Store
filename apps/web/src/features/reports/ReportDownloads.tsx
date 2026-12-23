
import {useEffect,useRef,useState} from 'react';
import {api} from '@mya/api-client';

export function ReportDownloads({id,orientation,canExport=true,canPrint=true}:{id:string;orientation:'portrait'|'landscape';canExport?:boolean;canPrint?:boolean}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [printUrl,setPrintUrl]=useState<string>();
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>{active.current?.abort();},[]);
  useEffect(()=>()=>{if(printUrl)URL.revokeObjectURL(printUrl);},[printUrl]);
  async function download(format:'xlsx'|'csv'|'pdf'|'print'){
    if(active.current)return;
    const ctrl=new AbortController();
    active.current=ctrl;setBusy(true);setError('');setPrintUrl(undefined);
    try{
      const {data,response,error}=await api.POST('/api/v1/reports/snapshots/{id}/export',{
        params:{path:{id}},body:{format,orientation},parseAs:'blob',signal:ctrl.signal});
      if(!data)throw new Error(error?.detail??'Không xuất được báo cáo. Hãy làm mới nếu bản đã hết hạn.');
      if(ctrl.signal.aborted)return;
      const url=URL.createObjectURL(data);
      if(format==='print'){setPrintUrl(url);return;}
      const file=response.headers.get('content-disposition')?.match(/filename="([A-Za-z0-9_.-]+)"/u)?.[1];
      const link=document.createElement('a');link.href=url;link.download=file??('BaoCaoMau.'+format);
      document.body.appendChild(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),30_000);
    }catch(e){if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Không xuất được báo cáo.');}
    finally{if(!ctrl.signal.aborted){active.current=null;setBusy(false);}}
  }
  return <div className="report-tools" aria-label="Xuất hoặc in toàn bộ báo cáo">
    {([['xlsx','Xuất Excel'],['csv','Xuất CSV'],['pdf','Tải PDF'],['print','Chuẩn bị bản in']] as const).filter(([format])=>format==='print'?canPrint:canExport).map(([format,label])=>
      <button key={format} type="button" className="button secondary" disabled={busy}
        onClick={()=>void download(format)}>{label}</button>)}
    {busy&&<span role="status">Đang tạo file…</span>}
    {error&&<span role="alert">{error}</span>}
    {printUrl&&<a className="report-link" href={printUrl} target="_blank" rel="noopener noreferrer">Mở PDF để in</a>}
  </div>;
}
