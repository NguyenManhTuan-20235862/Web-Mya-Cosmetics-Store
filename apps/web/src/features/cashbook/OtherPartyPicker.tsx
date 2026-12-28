import * as Dialog from '@radix-ui/react-dialog';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {useState,type FormEvent} from 'react';
import {api,type components} from '@mya/api-client';
import {CustomerAreaFields} from '../customers/CustomerLocations.js';
import {useCashbookRequest} from './cashbook-request.js';

type Party=components['schemas']['CashOtherParty'];
export function OtherPartyPicker({name,onChoose}:{name:string;onChoose:(party:Party)=>void}){
 const [open,setOpen]=useState(false),[q,setQ]=useState(''),[mode,setMode]=useState<'search'|'create'|'rename'>('search'),[editing,setEditing]=useState<Party>();
 const [draftName,setDraftName]=useState('');
 const cache=useQueryClient(),request=useCashbookRequest();
 const list=useQuery({queryKey:['cashbook','other-parties',q],enabled:open&&mode==='search',queryFn:async()=>{
  const reply=await api.GET('/api/v1/cashbook/other-parties',{params:{query:{q}}});
  if(!reply.data)throw new Error(reply.error?.detail??'Không tải được danh bạ.');
  return reply.data.items;
 }});
 const save=useMutation({mutationFn:async(form:FormData)=>{
  const field=(key:string)=>String(form.get(key)??'').trim();
  if(mode==='rename'&&editing){
   const body={name:draftName.trim(),expectedVersion:editing.version};
   const reply=await api.PATCH('/api/v1/cashbook/other-parties/{id}',{params:{path:{id:editing.id}},body:{...body,requestId:request.issue({id:editing.id,...body})}});
   if(!reply.data)throw new Error(reply.error?.detail??'Không đổi được tên.');
   return reply.data;
  }
  const body={name:draftName.trim(),phone:field('phone'),address:field('address'),note:field('note'),
   provinceCode:field('provinceCode')||null,wardCode:field('wardCode')||null};
  const reply=await api.POST('/api/v1/cashbook/other-parties',{body:{...body,requestId:request.issue(body)}});
  if(!reply.data)throw new Error(reply.error?.detail??'Không lưu được người nộp/nhận.');
  return reply.data;
 },onSuccess:async(party)=>{
  request.finish();void cache.invalidateQueries({queryKey:['cashbook','other-parties']});
  onChoose(party);setOpen(false);
 }});
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();event.stopPropagation();
  if(!save.isPending&&draftName.trim())save.mutate(new FormData(event.currentTarget));
 }
 function start(next:'create'|'rename',party?:Party){
  setEditing(party);setDraftName(party?.name??name);setMode(next);save.reset();
 }
 // Hai người trùng tên mới cần mã ngắn để phân biệt.
 const repeated=(party:Party)=>(list.data??[]).filter(other=>other.name.trim().toLocaleLowerCase('vi')===party.name.trim().toLocaleLowerCase('vi')).length>1;
 return <Dialog.Root open={open} onOpenChange={value=>{
  if(save.isPending)return;
  setOpen(value);if(value){setQ('');setMode('search');save.reset();}
 }}>
  <Dialog.Trigger asChild><button type="button" className="button secondary">Chọn hoặc thêm người nộp/nhận khác</button></Dialog.Trigger>
  <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content dialog-wide">
   <Dialog.Title>{mode==='search'?'Danh bạ người nộp/nhận khác':mode==='create'?'Thêm người nộp/nhận khác':'Đổi tên người nộp/nhận'}</Dialog.Title>
   <Dialog.Description>Thêm người vào danh bạ không lập phiếu. Đổi tên chỉ áp dụng với phiếu mới.</Dialog.Description>
   {mode==='search'?<>
    <label className="field">Tìm tên, điện thoại hoặc mã<input value={q} maxLength={150} onChange={event=>setQ(event.target.value)}/></label>
    {list.isPending?<p role="status">Đang tải danh bạ…</p>:list.error?<p role="alert">{list.error.message}</p>:<>
     {!list.data?.length&&<p>Không tìm thấy người nộp/nhận.</p>}
     {!!list.data?.length&&<ul className="cash-party-list">{list.data.map(party=><li key={party.id}>
      <span>{party.name}{(party.phone||repeated(party))&&<span className="work-hint">{[party.phone,repeated(party)&&'Mã '+party.id.slice(0,8)].filter(Boolean).join(' · ')}</span>}</span>
      <button type="button" className="button secondary" onClick={()=>{onChoose(party);setOpen(false);}}>Chọn</button>
      <button type="button" className="button secondary" onClick={()=>start('rename',party)}>Đổi tên</button>
     </li>)}</ul>}
    </>}
    <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
     <button type="button" className="button" onClick={()=>start('create')}>Thêm mới</button></div>
   </>:<form className="work-form" onSubmit={submit}>
    <fieldset disabled={save.isPending}>
     <label className="field">Tên người nộp/nhận<input required maxLength={150} value={draftName} onChange={e=>setDraftName(e.target.value)}/></label>
     {mode==='create'&&<>
      <label className="field">Điện thoại<input name="phone" type="tel" maxLength={30}/></label>
      <label className="field">Địa chỉ<input name="address" maxLength={400}/></label>
      <CustomerAreaFields required={false}/>
      <label className="field">Ghi chú<textarea name="note" maxLength={500}/></label>
     </>}
    </fieldset>
    {save.error&&<p role="alert">{save.error.message}</p>}
    <div className="dialog-foot"><button type="button" className="button secondary" disabled={save.isPending} onClick={()=>{setMode('search');save.reset();}}>Bỏ qua</button>
     <button type="submit" className="button" disabled={!draftName.trim()||save.isPending}>{save.isPending?'Đang lưu…':'Lưu và chọn'}</button></div>
   </form>}
  </Dialog.Content></Dialog.Portal>
 </Dialog.Root>;
}
