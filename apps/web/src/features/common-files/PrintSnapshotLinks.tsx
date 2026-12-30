import {useEffect} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';

type Kind=paths['/api/v1/print-documents/source/{kind}/{sourceId}']['get']['parameters']['path']['kind'];
type Format='A4'|'K80';
type Rows=paths['/api/v1/print-documents/source/{kind}/{sourceId}']['get']['responses'][200]['content']['application/json'];
export const printSnapshotNote='Bản PDF lưu tại thời điểm lập chứng từ, không phải số dư thanh toán hiện tại.';
const stocktakeNote='Bản PDF lưu tại thời điểm cân bằng kho, không phải tồn kho hiện tại.';
export function PrintSnapshotLinks({kind,id,formats=['A4'],revision,label='Bản in PDF',title,onA4Href}:{
  kind:Kind;id:string;formats?:Format[];revision?:number|undefined;label?:string;
  /** Tên bản in khi nhiều khối nằm chung dưới một câu nhắc `printSnapshotNote`. */
  title?:string;
  /** For an already-open print tab: ready URL or null when unavailable. Pending does not fire. */
  onA4Href?:(href:string|null)=>void;
}) {
  const query=useQuery<Rows>({queryKey:['print-snapshot',kind,id,revision],gcTime:0,retry:false,
    refetchInterval:query=>query.state.data?.some(row=>row.status==='PENDING'||row.status==='RUNNING')?2000:false,
    queryFn:async({signal})=>{
      const r=await api.GET('/api/v1/print-documents/source/{kind}/{sourceId}',{signal,params:{path:{kind,sourceId:id}}});
      if(r.response.status===404)return [];
      if(!r.data)throw new Error(r.response.status===403?'Bạn không có quyền xem bản in PDF.':
        'Không kiểm tra được bản in PDF.');
      return r.data;
    }});
  const a4=query.data?.find(row=>row.format==='A4');
  const a4Href=query.isError?null:query.isPending||a4?.status==='PENDING'||a4?.status==='RUNNING'
    ?undefined:a4?.status==='READY'?'/api/v1/print-documents/'+encodeURIComponent(a4.id)+'/pdf':null;
  useEffect(()=>{if(a4Href!==undefined)onA4Href?.(a4Href);},[onA4Href,a4Href]);
  const ready=query.data?.some(row=>row.status==='READY');
  return <section aria-label={label}>
    {query.isPending?<p role="status">Đang kiểm tra bản in PDF.</p>:query.error?
      <p role="alert">{query.error.message} <button className="button secondary" type="button" onClick={()=>void query.refetch()}>Kiểm tra lại</button></p>:
      <>
        {title&&<strong className="print-title">{title}</strong>}
        {!title&&ready&&<p className="work-hint">{kind==='STOCKTAKE'?stocktakeNote:printSnapshotNote}</p>}
        {query.data?.length?formats.map(format=>{
          const row=query.data.find(row=>row.format===format);
          return <div key={format}>{row?.status==='READY'?
            <a className="button secondary" href={'/api/v1/print-documents/'+encodeURIComponent(row.id)+'/pdf'} target="_blank" rel="noopener noreferrer">Mở PDF {format}</a>:
            row?.status==='FAILED'?<p role="alert">Tạo PDF {format} thất bại.</p>:
              <p role="status">{row?'Đang tạo PDF '+format+'.':'Chưa có bản PDF '+format+' đã lưu.'}</p>}</div>;
        }):<p role="status">Chưa có bản PDF đã lưu</p>}
        {formats.some(format=>query.data?.find(row=>row.format===format)?.status!=='READY')&&<button className="text-link" type="button" disabled={query.isFetching}
          onClick={()=>void query.refetch()}>Kiểm tra lại</button>}
      </>}
  </section>;
}
