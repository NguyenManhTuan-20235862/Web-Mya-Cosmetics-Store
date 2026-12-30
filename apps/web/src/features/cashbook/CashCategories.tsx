import {useState} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {useCashbookRequest} from './cashbook-request.js';
import {api,type paths} from '@mya/api-client';
import { askConfirm } from '../../app/confirm.js';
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
 const rows=items.filter(c=>c.manual&&!c.system);
 return <Dialog.Root onOpenChange={open=>{if(open)change.reset();}}>
  <Dialog.Trigger asChild><button type="button" aria-label="Quản lý loại thu chi">Quản lý</button></Dialog.Trigger>
  <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content dialog-wide">
   <Dialog.Title>Loại thu chi tự tạo</Dialog.Title>
   <Dialog.Description>Ngừng sử dụng một loại không làm đổi các phiếu đã ghi.</Dialog.Description>
   <form className="work-form" onSubmit={e=>{e.preventDefault();change.mutate(null);}}>
    <div className="work-fields"><label className="field">Tên loại tùy chỉnh<input value={name} required maxLength={100} onChange={e=>setName(e.target.value)}/></label>
     <label className="field">Chiều<select value={direction} onChange={e=>setDirection(e.target.value as typeof direction)}><option value="receipt">Thu</option><option value="expense">Chi</option></select></label></div>
    <label className="work-choice"><input type="checkbox" checked={accounted} onChange={e=>setAccounted(e.target.checked)}/> Tính vào kết quả kinh doanh</label>
    <p className="work-hint">Lựa chọn này được lưu sẵn; báo cáo kết quả kinh doanh chưa mở.</p>
    <div><button type="submit" className="button" disabled={change.isPending||!name.trim()}>Thêm loại</button></div>
   </form>
   {change.error&&<p role="alert" className="status-error">{change.error.message}</p>}
   {rows.length?<div className="work-inset" role="region" tabIndex={0} aria-label="Bảng loại thu chi tự tạo"><table className="work-table" data-cards>
    <thead><tr><th scope="col">Tên loại</th><th scope="col">Chiều</th><th scope="col">Kết quả kinh doanh</th><th scope="col">Trạng thái</th><th scope="col"><span className="sr-only">Thao tác</span></th></tr></thead>
    <tbody>{rows.map(c=><tr key={c.id}><th scope="row">{c.name}</th><td data-label="Chiều">{c.direction==='receipt'?'Thu':'Chi'}</td><td data-label="Kết quả kinh doanh">{c.accounted?'Có tính':'Không tính'}</td>
     <td data-label="Trạng thái"><span className="work-badge" data-tone={c.active?'success':undefined}>{c.active?'Hoạt động':'Ngừng sử dụng'}</span></td>
     <td>{c.active&&<button className="button secondary" disabled={change.isPending} type="button" aria-label={'Ngừng sử dụng '+c.name} onClick={()=>void askConfirm({title:'Ngừng sử dụng '+c.name+'?',message:'Lịch sử vẫn giữ nguyên.',action:'Ngừng sử dụng',danger:true}).then(ok=>{if(ok)change.mutate(c.id);})}>Ngừng sử dụng</button>}</td></tr>)}</tbody>
   </table></div>:<p>Chưa có loại tự tạo.</p>}
   <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close></div>
  </Dialog.Content></Dialog.Portal>
 </Dialog.Root>;
}
