import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ReturnActionError,useReturnAction} from './return-action-error.js';

export const returnError=(r:{error?:{detail?:string};response:Response})=>new ReturnActionError(r.error?.detail??'Không xác minh được giao dịch.',r.response.status>=500||[401,403,408,429].includes(r.response.status));
export function useReturnFunds(enabled:boolean){
  return useQuery({queryKey:['exchange-options'],enabled,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/exchange-options',{signal});
    if(!r.data)throw new Error('Không tải được lựa chọn đổi/trả hàng.');
    return r.data;
  }});
}
type Options=NonNullable<ReturnType<typeof useReturnFunds>['data']>;
export function Funds({funds,value,change,disabled=false,label='Quỹ hoàn tiền',empty='Chọn quỹ'}:{funds:Options['funds'];value:string;change:(v:string)=>void;disabled?:boolean;label?:string;empty?:string}){
  return <label className="field">{label}<select value={value} disabled={disabled} onChange={e=>change(e.target.value)}><option value="">{empty}</option>
    {funds.map(f=><option key={f.id} value={f.id}>{f.kind==='CASH'?'Tiền mặt: ':'Chuyển khoản: '}{f.name}</option>)}</select></label>;
}

/** Hoàn hết phần tiền còn lại của một lần đổi hàng. */
export function ExchangeRefundEditor({id,amountVnd}:{id:string;amountVnd?:string|undefined}){
  const options=useReturnFunds(true),client=useQueryClient();
  const [fund,setFund]=useState(''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
  type Refund=paths['/api/v1/sales-returns/exchanges/{id}/refund']['post']['requestBody']['content']['application/json'];
  const tx=useReturnAction(['pending-exchange-refund',id],async(body:Refund)=>{
    const r=await api.POST('/api/v1/sales-returns/exchanges/{id}/refund',{params:{path:{id}},body});if(!r.data)throw returnError(r);return r.data;
  },async()=>{await Promise.all(['sales-return','sales-returns','cashbook','dashboard'].map(key=>client.invalidateQueries({queryKey:[key]})));});
  return <div className="work-form">
    {tx.data?null:tx.attempt?<p role="alert">Chưa xác minh khoản chi. <button className="button" type="button" disabled={tx.isPending} onClick={()=>tx.submit(tx.attempt!)}>Kiểm tra lại khoản hoàn đổi</button></p>:<>
      <p>{amountVnd===undefined?'Hoàn hết số tiền còn lại qua một phiếu chi.':<>Còn phải hoàn <strong className="return-due">{formatVnd(amountVnd)}</strong>, chi hết trong một phiếu.</>}</p>
      <div className="work-fields"><Funds funds={options.data?.funds??[]} value={fund} change={v=>{setFund(v);setConfirmed(false);}}/>
      <label className="field">Lý do hoàn<input value={reason} maxLength={500} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label></div>
      <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Đã hoàn đúng số tiền còn lại</label>
      <div><button className="button" type="button" disabled={!confirmed||!fund||!reason.trim()||tx.isPending} onClick={()=>tx.submit({requestId:crypto.randomUUID(),accountId:fund,reason:reason.trim(),confirmedDisbursed:true})}>Xác nhận hoàn tiền đổi hàng</button></div>
    </>}
    {tx.error&&!tx.attempt&&<p role="alert">{tx.error.message}</p>}{options.error&&<p role="alert">{options.error.message}</p>}
    {tx.data&&<p role="status">Đã ghi phiếu chi {tx.data.code}.</p>}
  </div>;
}
