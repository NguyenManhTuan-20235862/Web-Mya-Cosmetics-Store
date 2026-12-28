import {returnedValue} from './SalesDiscountControl.js';
import {useEffect,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {returnCopyNotice,returnQuantities,type ReturnDraft} from './copy-draft.js';
import {ReturnActionError,useReturnAction} from './return-action-error.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

type Input=paths['/api/v1/sales-returns']['post']['requestBody']['content']['application/json'];
export type ReturnCopy={invoiceCode:string;draft:ReturnDraft};
export type ExchangeSeed={invoiceId:string;invoiceCode:string;quantities:Record<string,string>;damaged:boolean;reason:string};
export function SalesReturnSource({copied,onExchangeDraft}:{copied?:ReturnCopy|undefined;onExchangeDraft?:(draft:ExchangeSeed|null)=>void}) {
  const [search,setSearch]=useState(copied?.invoiceCode??'');
  const [term,setTerm]=useState(copied?.invoiceCode??'');
  const [id,setId]=useState(copied?.draft.invoiceId??'');
  const invoices=useQuery({queryKey:['sales-return-invoice-search',term],enabled:!!term,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{sourceKind:'POS',code:term,pageSize:10}}});
    if(!r.data) throw Error(r.error?.detail??'Không tìm được hóa đơn.');
    return r.data.items;
  }});
  const source=useQuery({queryKey:['sales-return-options',id],enabled:!!id,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices/{id}/sales-return-options',{signal,params:{path:{id}}});
    if(!r.data) throw Error(r.error?.detail??'Không đọc được lượng có thể trả.');
    return r.data;
  }});
  const [quantities,setQuantities]=useState<Record<string,string>>(()=>returnQuantities(copied?.draft));
  const [reason,setReason]=useState('');
  const [confirmed,confirm]=useState(false),[damaged,setDamaged]=useState(false);
  const client=useQueryClient();
  function resetItems(){setQuantities({});setReason('');confirm(false);setDamaged(false);}
  const lines=(source.data?.lines??[]).flatMap(l=>{
    const raw=quantities[l.invoiceLineId]??'';
    return /^[1-9][0-9]*$/u.test(raw)&&Number(raw)<=l.quantityRemaining?[{invoiceLineId:l.invoiceLineId,quantity:Number(raw)}]:[];
  });
  const invalid=Object.values(quantities).filter(v=>v!==''&&v!=='0').length!==lines.length;
  const value=lines.reduce((sum,l)=>{const src=source.data!.lines.find(x=>x.invoiceLineId===l.invoiceLineId)!;return sum+returnedValue(src.netVnd??String(BigInt(src.unitPriceVnd)*BigInt(src.quantitySold)),src.quantitySold,src.quantityRemaining,l.quantity);},0n);
  const receive=useReturnAction(['pending-sales-return'],async (body:Input)=>{
    const r=await api.POST('/api/v1/sales-returns',{body});
    if(!r.data) throw new ReturnActionError(r.error?.detail??'Không ghi nhận được hàng trả.',r.response.status>=500||[401,403,408,429].includes(r.response.status));
    return r.data;
  },async body=>{
    resetItems();
    await Promise.all([client.invalidateQueries({queryKey:['sales-return-options',body.invoiceId]}),
      client.invalidateQueries({queryKey:['sales-returns']}),client.invalidateQueries({queryKey:['invoice',body.invoiceId]})]);
  });
  const locked=!!receive.attempt||receive.isPending;
  useEffect(()=>{onExchangeDraft?.(source.data&&!locked?{invoiceId:id,invoiceCode:source.data.invoiceCode,quantities,damaged,reason}:null);},[source.data,id,quantities,damaged,reason,locked,onExchangeDraft]);
  return <details className="work-fold" open={copied?true:undefined}><summary>Kiểm tra hóa đơn gốc</summary>
    <form className="work-inline" onSubmit={e=>{e.preventDefault();setTerm(search.trim());setId('');resetItems();receive.reset();}}>
      <label className="field">Mã hóa đơn gốc<input required maxLength={100} disabled={locked} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <button className="button secondary" type="submit" disabled={locked}>Tìm hóa đơn gốc</button>
      {invoices.data&&<label className="field">Hóa đơn nguồn<select value={id} disabled={locked} onChange={e=>{setId(e.target.value);resetItems();receive.reset();}}>
        <option value="">Chọn hóa đơn</option>{invoices.data.map(i=><option value={i.id} key={i.id}>{i.code}</option>)}</select></label>}
    </form>
    {term&&invoices.isPending&&<p role="status">Đang tìm hóa đơn…</p>}
    {invoices.error&&<p role="alert">{invoices.error.message}</p>}
    {invoices.data&&!invoices.data.length&&<p className="work-hint">Không tìm thấy hóa đơn khớp mã.</p>}
    {copied&&id===copied.draft.invoiceId&&!receive.data&&!receive.attempt&&<p role="status">{returnCopyNotice(copied.draft)}</p>}
    {id&&source.isPending&&<p role="status">Đang đối chiếu dòng bán…</p>}
    {source.error&&<p role="alert">{source.error.message}</p>}
    {receive.attempt&&<div className="work-section">
      <p role="alert">{receive.isPending?'Đang kiểm tra giao dịch…':'Chưa xác minh kết quả. Không lập phiếu mới.'} {formatVnd(receive.attempt.expectedValueVnd)}</p>
      <div><button type="button" className="button" disabled={receive.isPending} onClick={()=>receive.submit(receive.attempt!)}>Kiểm tra lại giao dịch nhận hàng</button></div>
    </div>}
    {!receive.attempt&&source.data&&<form className="work-form" onSubmit={e=>{e.preventDefault();if(confirmed&&lines.length&&!invalid&&reason.trim()&&!receive.isPending) receive.submit({
      requestId:crypto.randomUUID(),invoiceId:id,lines,reason:reason.trim(),expectedValueVnd:String(value),confirmedSellable:!damaged,...(damaged&&{confirmedReceived:true}),
    });}}>
      <fieldset disabled={locked}><legend>{damaged?'Nhận lại hàng hỏng, không nhập tồn bán':'Nhận lại hàng còn bán được'}</legend>
        <div className="work-inset"><table className="work-table">
          <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Đơn giá</th>
            <th scope="col" className="numeric">Còn trả / đã bán</th><th scope="col" className="numeric">Số lượng trả</th></tr></thead>
          <tbody>{source.data.lines.map(l=><tr key={l.invoiceLineId}><td className="work-code">{l.sku}</td><td className="work-text">{l.name}</td><td>{l.unitName}</td>
            <td className="numeric">{formatVnd(l.unitPriceVnd)}</td><td className="numeric">{l.quantityRemaining}/{l.quantitySold}</td>
            <td className="numeric"><input className="work-cell-input" aria-label={'Số lượng trả '+l.sku+' '+l.unitName} type="number" min={0} max={l.quantityRemaining} step={1}
              disabled={!l.quantityRemaining} value={quantities[l.invoiceLineId]??''}
              onChange={e=>{setQuantities({...quantities,[l.invoiceLineId]:e.target.value});confirm(false);}}/></td></tr>)}</tbody></table></div>
        <label className="field">Lý do nhận trả<input required maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label>
        <p>Giá trị hàng trả: <strong>{formatVnd(String(value))}</strong>. Ghi nhận hàng chưa phải là hoàn tiền.</p>
        <label className="work-choice"><input type="checkbox" checked={damaged} onChange={e=>{setDamaged(e.target.checked);confirm(false);}}/> Hàng hỏng, không nhập tồn bán được</label>
        <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> {damaged?'Đã nhận hàng hỏng, ghi nhận tài chính không nhập kho':'Đã nhận hàng và xác nhận hàng còn bán được'}</label>
      </fieldset>
      <div><button className="button" type="submit" disabled={receive.isPending||!confirmed||!lines.length||invalid||!reason.trim()}>Ghi nhận hàng trả</button></div>
    </form>}
    {!receive.attempt&&receive.error&&<p role="alert">{receive.error.message}</p>}
    {receive.data&&<p role="status">Đã ghi phiếu {receive.data.code}. Giảm nợ: {formatVnd(receive.data.debtOffsetVnd)}. Nghĩa vụ hoàn: {formatVnd(receive.data.refundDueVnd)}.</p>}
  </details>;
}
