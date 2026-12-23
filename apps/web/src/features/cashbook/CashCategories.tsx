import {useState} from 'react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {useCashbookRequest} from './cashbook-request.js';
import {api,type paths} from '@mya/api-client';
export type CashCategory=paths['/api/v1/cashbook/categories']['get']['responses'][200]['content']['application/json']['items'][number];
export function CashCategories({items}:{items:CashCategory[]}){
 const request=useCashbookRequest();
 const qc=useQueryClient(),[name,setName]=useState(''),[direction,setDirection]=useState<'receipt'|'expense'>('receipt'),[accounted,setAccounted]=useState(false);
 const change=useMutation({mutationFn:async(id:string|null)=>{
  const requestId=request.issue(id?{id}:{name,direction,accounted});
  const r=id?await api.POST('/api/v1/cashbook/categories/{id}/disable',{params:{path:{id}},body:{requestId,confirmed:true}})
  :await api.POST('/api/v1/cashbook/categories',{body:{requestId,name,direction,accounted}});
  if(!r.data)throw Error(r.error?.detail??'Không lưu được loại thu chi.');
 },onSuccess:async()=>{request.finish();setName('');await qc.invalidateQueries({queryKey:['cashbook']});}});
 return <details className="cash-tool cash-categories"><summary className="button secondary">Quản lý loại thu chi</summary><form className="work-form" onSubmit={e=>{e.preventDefault();change.mutate(null);}}>
 <div className="work-fields"><label className="field">Tên loại tùy chỉnh<input value={name} required maxLength={100} onChange={e=>setName(e.target.value)}/></label>
 <label className="field">Chiều<select value={direction} onChange={e=>setDirection(e.target.value as typeof direction)}><option value="receipt">Thu</option><option value="expense">Chi</option></select></label></div>
 <label className="work-choice"><input type="checkbox" checked={accounted} onChange={e=>setAccounted(e.target.checked)}/> Hạch toán mặc định (chưa mở báo cáo KQKD)</label>
 <div><button type="submit" className="button secondary" disabled={change.isPending||!name.trim()}>Thêm loại</button></div></form>
 {change.error&&<p role="alert">{change.error.message}</p>}
 <ul>{items.filter(c=>c.manual&&!c.system).map(c=><li key={c.id}>{c.name} · {c.active?'Hoạt động':'Ngừng sử dụng'} {c.active&&<button className="button secondary" disabled={change.isPending} type="button" onClick={()=>{if(window.confirm('Ngừng sử dụng '+c.name+'? Lịch sử vẫn giữ nguyên.'))change.mutate(c.id);}}>Ngừng sử dụng</button>}</li>)}</ul>
 </details>;
}
