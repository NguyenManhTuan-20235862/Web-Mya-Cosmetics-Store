import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {SettingsSearch,SettingsSidebar} from '../attributes/SettingsSidebar.js';
import './print-settings.css';
export function PrintSettings(){
  const query=useQuery({queryKey:['print-templates'],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/settings/print-templates',{signal});
    if(!r.data)throw Error(r.error?.detail??'Không lấy được mẫu in.');return r.data;
  },retry:false});
  const [kind,setKind]=useState('POS_INVOICE'),[format,setFormat]=useState<'A4'|'K80'>('A4');
  const template=query.data?.find(t=>t.kind===kind)??query.data?.[0];
  const paper=template?.formats.includes(format)?format:'A4';
  const preview=template?'/api/v1/settings/print-templates/'+encodeURIComponent(template.kind)+'/'+paper+'/pdf':undefined;
  return <div className="goods-settings-layout print-settings-layout"><SettingsSidebar label="Thiết lập"/><article>
    <header className="page-heading"><p>Thiết lập / Mẫu in</p><h1>Mẫu in</h1><p>Mẫu mặc định cố định. Xem trước và in thử bằng dữ liệu minh họa; không tạo chứng từ.</p></header><SettingsSearch/>
    {query.isPending?<p role="status">Đang tải mẫu in…</p>:query.isError?<div role="alert"><p className="status-error">{query.error.message}</p><button type="button" className="button secondary" onClick={()=>void query.refetch()}>Thử lại</button></div>:!template?<p>Không có mẫu in.</p>:<>
      <div className="print-settings-filters"><label className="field">Loại chứng từ<select value={template.kind} onChange={e=>{setKind(e.target.value);setFormat('A4');}}>{query.data?.map(t=><option key={t.kind} value={t.kind}>{t.label}</option>)}</select></label>
      <label className="field">Khổ giấy<select value={paper} onChange={e=>setFormat(e.target.value as 'A4'|'K80')}>{template.formats.map(f=><option key={f}>{f}</option>)}</select></label>
      <a className="button" href={preview} target="_blank" rel="noopener noreferrer">In thử (mở PDF)</a></div>
      <p className="work-hint">Chọn biểu tượng in trong trình xem PDF. Bản in có dấu “Bản in thử”.</p><iframe key={preview} title={'Bản in thử '+template.label+' '+paper} src={preview} className="print-settings-preview"/>
    </>}
  </article></div>;
}