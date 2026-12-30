import {ExchangeRefundEditor} from '../orders/ExchangeRefund.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {MoneyInput} from '../../app/MoneyInput.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {returnCopyNotice,returnQuantities,type ReturnDraft} from '../orders/copy-draft.js';
import {ReturnActionError,useReturnAction} from '../orders/return-action-error.js';

type Receive=paths['/api/v1/shipments/{id}/sales-returns']['post']['requestBody']['content']['application/json'];
type Refund=paths['/api/v1/delivery-sales-returns/{id}/refunds']['post']['requestBody']['content']['application/json'];
const uncertain=(status:number)=>status>=500||[401,403,408,429].includes(status);
export function DeliveryFinancialReturns({id,copied,admin=true,canPrint=true}:{id:string;copied?:ReturnDraft;admin?:boolean;canPrint?:boolean}) {
 const cache=useQueryClient(),[quantities,setQuantities]=useState<Record<string,string>>(()=>returnQuantities(copied)),[reason,setReason]=useState(''),[confirmed,confirm]=useState(false),[damaged,setDamaged]=useState(false);
 const options=useQuery({queryKey:['delivery-return-options',id],retry:false,queryFn:async({signal})=>{
   const r=await api.GET('/api/v1/shipments/{id}/sales-return-options',{signal,params:{path:{id}}});
   if(!r.data)throw new Error(r.error?.detail??'Không tải được nguồn trả hàng giao.');return r.data;
 }});
 const post=useReturnAction(['delivery-return-pending',id],async(body:Receive)=>{
   const r=await api.POST('/api/v1/shipments/{id}/sales-returns',{params:{path:{id}},body});
   if(!r.data)throw new ReturnActionError(r.error?.detail??'Chưa rõ kết quả ghi hàng trả.',uncertain(r.response.status));return r.data;
 },async()=>{setQuantities({});setReason('');confirm(false);setDamaged(false);await Promise.all([cache.invalidateQueries({queryKey:['delivery-return-options',id]}),cache.invalidateQueries({queryKey:['shipment',id]}),cache.invalidateQueries({queryKey:['delivery-cod']}),cache.invalidateQueries({queryKey:['cashbook']}),cache.invalidateQueries({queryKey:['print-snapshot']})]);});
 const lines=options.data?.lines??[],returnable=lines.some(l=>l.remaining>0),codPending=!!options.data&&options.data.debtVnd!=='0';
 let total=0n,valid=true;
 const selected=lines.flatMap(l=>{const raw=quantities[l.invoiceLineId]??'';if(!raw||raw==='0')return [];const q=Number(raw);if(!Number.isInteger(q)||q<1||q>l.remaining){valid=false;return [];}
  const denom=BigInt(l.quantity),net=BigInt(l.netVnd),rounded=(qty:number)=>(net*BigInt(qty)*2n+denom)/(2n*denom);
  total+=rounded(l.previous+q)-rounded(l.previous);return [{invoiceLineId:l.invoiceLineId,quantity:q}];});
 return <section className="work-section delivery-step" aria-label="Trả hàng của đơn giao"><h3>Trả hàng của đơn giao</h3>
  {post.attempt?<><p role="alert">Chưa rõ kết quả. Kiểm tra lại đúng yêu cầu.</p><button className="button" disabled={post.isPending} onClick={()=>post.submit(post.attempt!)}>Kiểm tra lại hàng trả</button></>:null}
  {options.isPending&&<p role="status">Đang đối chiếu nguồn.</p>}{options.error&&<p role="alert">{options.error.message}</p>}
  {options.data&&<><p>Công nợ COD còn lại: {formatVnd(options.data.debtVnd)}. Chỉ ghi chi sau khi thực trả.</p>
    {returnable&&codPending&&!post.attempt&&<p role="status">Đối soát hết COD của đơn này trước khi nhận trả hàng.</p>}
    {returnable&&!codPending&&!post.attempt&&<form className="work-form" onSubmit={e=>{e.preventDefault();if(valid&&selected.length&&reason.trim()&&confirmed)post.submit({requestId:crypto.randomUUID(),lines:selected,reason:reason.trim(),expectedValueVnd:String(total),confirmedSellable:!damaged,...(damaged&&{confirmedReceived:true})});}}>
      <fieldset disabled={post.isPending}><legend>{damaged?'Hàng hỏng, không nhập tồn bán':'Hàng thực nhận còn bán được'}</legend>
       {copied&&!post.data&&<p role="status">{returnCopyNotice(copied)}</p>}
       <div className="work-fields delivery-return-lines">{lines.map((l,index)=><label key={l.invoiceLineId} className="field">{l.sku} · {l.name}{lines.filter(x=>x.sku===l.sku).length>1&&<> · dòng {index+1} · {formatVnd(l.netVnd)}</>} (còn {l.remaining} {l.unitName})<input type="number" min={0} max={l.remaining} value={quantities[l.invoiceLineId]??''} onChange={e=>{setQuantities(q=>({...q,[l.invoiceLineId]:e.target.value}));confirm(false);}}/></label>)}
       <label className="field">Lý do nhận trả<input maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label></div>
       <p>Giá trị hàng trả: <strong>{formatVnd(String(total))}</strong></p>
       <label className="work-choice"><input type="checkbox" checked={damaged} onChange={e=>{setDamaged(e.target.checked);confirm(false);}}/> Hàng hỏng, không nhập tồn bán được</label>
       <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> {damaged?'Đã nhận hàng hỏng, ghi nhận tài chính không nhập kho':'Đã nhận và xác nhận hàng còn bán được'}</label></fieldset>
      <button type="submit" className="button" disabled={!valid||!selected.length||!reason.trim()||!confirmed||post.isPending}>Ghi nhận hàng trả</button>
    </form>}{options.data.returns.map(r=><details key={r.id} className="work-fold"><summary>{r.code} · {formatVnd(r.returnValueVnd)}</summary><p>Cấn nợ {formatVnd(r.debtOffsetVnd)} · Cần hoàn {formatVnd(r.refundDueVnd)}</p>{canPrint&&<PrintSnapshotLinks kind="DELIVERY_SALES_RETURN" id={r.id} formats={['A4','K80']} />}{admin?(r.exchangeId?r.pendingRefund&&<ExchangeRefundEditor id={r.exchangeId} amountVnd={r.refundDueVnd}/>:<DeliveryRefund id={r.id}/>):null}</details>)}</>}
  {post.error&&<p role="alert">{post.error.message}</p>}{post.data&&<p role="status">Đã ghi phiếu {post.data.code}.</p>}
 </section>;
}
export function DeliveryRefund({id}:{id:string}) {
 const cache=useQueryClient(),[receiptId,setReceiptId]=useState(''),[accountId,setAccountId]=useState(''),[amountVnd,setAmount]=useState(''),[reason,setReason]=useState(''),[confirmed,confirm]=useState(false);
 const options=useQuery({queryKey:['delivery-refund-options',id],retry:false,queryFn:async({signal})=>{
   const r=await api.GET('/api/v1/delivery-sales-returns/{id}/refund-options',{signal,params:{path:{id}}});if(!r.data)throw new Error(r.error?.detail??'Không tải được nguồn hoàn.');return r.data;
 }});
 const selected=options.data?.receipts.find(r=>r.receiptId===receiptId),ready=!!selected&&!!accountId&&/^[1-9][0-9]{0,17}$/u.test(amountVnd)&&BigInt(amountVnd)<=BigInt(selected.maxVnd)&&!!reason.trim()&&confirmed;
 const post=useReturnAction(['delivery-refund-pending',id],async(body:Refund)=>{
   const r=await api.POST('/api/v1/delivery-sales-returns/{id}/refunds',{params:{path:{id}},body});if(!r.data)throw new ReturnActionError(r.error?.detail??'Chưa rõ kết quả hoàn.',uncertain(r.response.status));return r.data;
 },async()=>{setReceiptId('');setAccountId('');setAmount('');setReason('');confirm(false);await Promise.all([cache.invalidateQueries({queryKey:['delivery-refund-options']}),cache.invalidateQueries({queryKey:['cashbook']}),cache.invalidateQueries({queryKey:['print-snapshot']})]);});
 if(post.attempt)return <><p role="alert">Chưa rõ kết quả khoản đã hoàn.</p><button className="button" disabled={post.isPending} onClick={()=>post.submit(post.attempt!)}>Kiểm tra lại khoản hoàn</button></>;
 if(options.isPending)return <p role="status">Đang đối chiếu khoản hoàn.</p>;
 if(!options.data||options.error)return <p role="alert">{options.error?.message??'Không xác định được khoản hoàn.'}</p>;
 return <><p>Đã hoàn {formatVnd(options.data.paidRefundVnd)} · Còn phải hoàn {formatVnd(options.data.remainingVnd)}</p>
  {!!options.data.receipts.length&&<form className="work-form" onSubmit={e=>{e.preventDefault();if(ready)post.submit({requestId:crypto.randomUUID(),receiptId,accountId,amountVnd,reason:reason.trim(),confirmedDisbursed:true});}}>
   <fieldset disabled={post.isPending}><legend>Ghi khoản hoàn thực tế</legend>
    <div className="work-fields"><label className="field">Nguồn hoàn<select required value={receiptId} onChange={e=>{setReceiptId(e.target.value);confirm(false);}}><option value="">Chọn nguồn</option>{options.data.receipts.map(r=><option key={r.receiptId} value={r.receiptId}>{r.kind==='CARRIER_SHORTFALL'?'Shop hoàn trước, hãng còn nợ ('+r.receiptCode+')':r.receiptCode} · {formatVnd(r.maxVnd)}</option>)}</select></label>
    <label className="field">Quỹ thực chi<select required value={accountId} onChange={e=>{setAccountId(e.target.value);confirm(false);}}><option value="">Chọn quỹ</option>{options.data.funds.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
    <label className="field">Số tiền đã hoàn (VND)<MoneyInput value={amountVnd} onValueChange={v=>{setAmount(v);confirm(false);}}/></label>
    <label className="field">Lý do hoàn<input value={reason} maxLength={500} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label></div>
    <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Đã thực trả qua quỹ được chọn</label></fieldset>
   <button type="submit" className="button" disabled={!ready||post.isPending}>Ghi phiếu chi</button>
  </form>}{post.error&&<p role="alert">{post.error.message}</p>}{post.data&&<p role="status">Đã ghi phiếu chi {post.data.code}.</p>}</>;
}
