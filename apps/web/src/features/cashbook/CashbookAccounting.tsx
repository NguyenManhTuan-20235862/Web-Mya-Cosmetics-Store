import {useState} from 'react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {useCashbookRequest} from './cashbook-request.js';

export function CashbookAccounting({id,accounted,version}:{id:string;accounted:boolean;version:number}){
 const [choice,setChoice]=useState(accounted);
 const cache=useQueryClient(),request=useCashbookRequest();
 const save=useMutation({mutationFn:async()=>{
  const body={accounted:choice,expectedVersion:version};
  const reply=await api.PATCH('/api/v1/cashbook/vouchers/{id}/accounting',{params:{path:{id}},body:{...body,requestId:request.issue(body)}});
  if(!reply.data)throw new Error(reply.error?.detail??'Không lưu được hạch toán.');
  return reply.data;
 },onSuccess:async()=>{request.finish();await cache.invalidateQueries({queryKey:['cashbook']});}});
 return <form className="work-form" onSubmit={event=>{event.preventDefault();if(choice!==accounted&&!save.isPending)save.mutate();}}>
  <fieldset disabled={save.isPending}>
   <label className="field">Đổi hạch toán KQKD<select value={String(choice)} onChange={event=>setChoice(event.target.value==='true')}>
    <option value="true">Có</option><option value="false">Không</option>
   </select></label>
   <p className="work-hint">Chỉ thay đổi hạch toán, không thay đổi số tiền quỹ.</p>
   <button type="submit" className="button secondary" disabled={choice===accounted||save.isPending}>Lưu hạch toán</button>
  </fieldset>
  {save.error&&<p role="alert">{save.error.message}</p>}
 </form>;
}
