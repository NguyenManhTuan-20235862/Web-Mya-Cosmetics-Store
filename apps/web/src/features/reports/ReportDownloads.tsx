import {useEffect,useRef,useState} from 'react';
import {api} from '@mya/api-client';

export type ReportFormat='xlsx'|'csv'|'pdf'|'print';
type Orientation='portrait'|'landscape';

/** Tệp và bản in luôn lấy từ đúng bản báo cáo đang xem. */
export function useReportDownload(id:string|undefined,orientation:Orientation) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [printUrl,setPrintUrl]=useState<string>();
  const active=useRef<AbortController|null>(null);
  useEffect(()=>{
    // Đổi báo cáo hoặc hướng giấy thì tệp đang tạo không còn đúng nữa.
    setBusy(false);setError('');setPrintUrl(undefined);
    return ()=>{active.current?.abort();active.current=null;};
  },[id,orientation]);
  useEffect(()=>()=>{if(printUrl)URL.revokeObjectURL(printUrl);},[printUrl]);
  async function download(format:ReportFormat){
    if(active.current||!id)return;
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
  return {busy,error,printUrl,download};
}
