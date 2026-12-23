import {useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ReturnActionError,useReturnAction} from '../orders/return-action-error.js';
import type {Detail} from './Shipments.js';
type Input=paths['/api/v1/shipments/{id}/carrier-shortfall']['post']['requestBody']['content']['application/json'];
export function CarrierShortfall({shipment:s}:{shipment:Detail}){
 const [reason,setReason]=useState(''),[confirmed,confirm]=useState(false),cache=useQueryClient();
 const action=useReturnAction(['carrier-shortfall',s.id],async(body:Input)=>{
   const r=await api.POST('/api/v1/shipments/{id}/carrier-shortfall',{params:{path:{id:s.id}},body});
   if(!r.data)throw new ReturnActionError(r.error?.detail??'Chưa xác minh được kết quả.',r.response.status>=500||[401,403,408,429].includes(r.response.status));return r.data;
 },async()=>{setReason('');confirm(false);for(const key of ['shipment','delivery-cod','delivery-return-options','customer-debt','print-snapshot'])await cache.invalidateQueries({queryKey:[key]});});
 if(action.attempt)return <button type="button" className="button" disabled={action.isPending} onClick={()=>action.submit(action.attempt!)}>Kiểm tra lại lệnh ghi nợ hãng</button>;
 if(BigInt(s.carrierShortfallVnd??'0')>0n)return <p>Nợ hãng đã ghi {formatVnd(s.carrierShortfallVnd!)} · Hãng còn nợ {formatVnd(s.carrierDebtVnd??'0')}</p>;
 if(BigInt(s.codRemainingVnd)<=0n)return null;
 return <section className="work-section delivery-step" aria-label="Ghi nợ hãng COD"><h3>Hãng nộp thiếu COD</h3><p>Chuyển {formatVnd(s.codRemainingVnd)} sang nợ hãng. Không ghi thu và không yêu cầu khách thanh toán lại.</p>
  <label className="field">Lý do hãng nộp thiếu<input maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label>
  <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Xác nhận khách đã thanh toán phần COD này cho hãng</label>
  <button className="button" type="button" disabled={!reason.trim()||!confirmed||action.isPending} onClick={()=>action.submit({requestId:crypto.randomUUID(),amountVnd:s.codRemainingVnd,expectedVersion:s.version,reason:reason.trim(),confirmed:true})}>Ghi nợ hãng</button>{action.error&&<p role="alert">{action.error.message}</p>}</section>;
}
