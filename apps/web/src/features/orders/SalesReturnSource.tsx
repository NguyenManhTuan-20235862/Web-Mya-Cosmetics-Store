import {returnedValue} from './SalesDiscountControl.js';
import {useEffect,useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {returnCopyNotice,returnQuantities,type ReturnDraft} from './copy-draft.js';
import {ReturnActionError,useReturnAction} from './return-action-error.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

type Input=paths['/api/v1/sales-returns']['post']['requestBody']['content']['application/json'];
export type ReturnCopy={invoiceCode:string;draft:ReturnDraft};
export type ExchangeSeed={invoiceId:string;invoiceCode:string;quantities:Record<string,string>;damaged:boolean;reason:string};
export function SalesReturnSource({copied,startCode='',active,onExchangeDraft}:{copied?:ReturnCopy|undefined;/** Mã hóa đơn gốc điền sẵn. */startCode?:string|undefined;active:boolean;onExchangeDraft?:(draft:ExchangeSeed|null)=>void}) {
  const [search,setSearch]=useState(copied?.invoiceCode??startCode);
  const [term,setTerm]=useState(copied?.invoiceCode??startCode);
  const [picked,setPicked]=useState<string|undefined>(copied?.draft.invoiceId);
  const searchField=useRef<HTMLInputElement>(null);
  const invoices=useQuery({queryKey:['sales-return-invoice-search',term],enabled:!!term,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{sourceKind:'POS',code:term,pageSize:10}}});
    if(!r.data) throw Error(r.error?.detail??'Không tìm được hóa đơn.');
    return r.data.items;
  }});
  const id=picked??invoices.data?.find(i=>i.code.toUpperCase()===term.toUpperCase())?.id??'';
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
  useEffect(()=>{if(active)searchField.current?.focus();},[active]);
  return <>
    {receive.attempt&&<div className="work-notice return-notice" data-tone="error" role="alert">
      <p>{receive.isPending?'Đang kiểm tra giao dịch…':'Chưa xác minh kết quả. Không lập phiếu mới.'} {formatVnd(receive.attempt.expectedValueVnd)}</p>
      <button type="button" className="button" disabled={receive.isPending} onClick={()=>receive.submit(receive.attempt!)}>Kiểm tra lại giao dịch nhận hàng</button>
    </div>}
    {active&&!receive.attempt&&receive.error&&<p className="work-notice" data-tone="error" role="alert">{receive.error.message}</p>}
    {active&&receive.data&&<p className="work-notice" data-tone="success" role="status">Đã ghi phiếu {receive.data.code}. Giảm nợ: {formatVnd(receive.data.debtOffsetVnd)}. Còn phải hoàn: {formatVnd(receive.data.refundDueVnd)}.</p>}
    <div className="work-body" hidden={!active}>
      <section className="work-frame receipt-entry-lines" aria-label="Hàng trả">
        <form className="return-source" onSubmit={e=>{e.preventDefault();setTerm(search.trim());setPicked(undefined);resetItems();receive.reset();}}>
          <label className="field">Mã hóa đơn gốc<input ref={searchField} required maxLength={100} disabled={locked} value={search} onChange={e=>setSearch(e.target.value)}/></label>
          <button className="button secondary" type="submit" disabled={locked}>Tìm hóa đơn gốc</button>
          {!!invoices.data?.length&&<label className="field">Hóa đơn nguồn<select value={id} disabled={locked} onChange={e=>{setPicked(e.target.value);resetItems();receive.reset();}}>
            <option value="">Chọn hóa đơn</option>{invoices.data.map(i=><option value={i.id} key={i.id}>{i.code}</option>)}</select></label>}
          {term&&invoices.isPending&&<p role="status">Đang tìm hóa đơn…</p>}
          {invoices.error&&<p role="alert">{invoices.error.message}</p>}
          {id&&source.isPending&&<p role="status">Đang đối chiếu dòng bán…</p>}
          {source.error&&<p role="alert">{source.error.message}</p>}
        </form>
        {copied&&id===copied.draft.invoiceId&&!receive.data&&!receive.attempt&&<p className="work-notice" role="status">{returnCopyNotice(copied.draft)}</p>}
        <div className="work-scroll">{source.data?<fieldset disabled={locked}><table className="work-table">
          <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Đơn giá</th>
            <th scope="col" className="numeric">Còn trả / đã bán</th><th scope="col" className="numeric">Số lượng trả</th></tr></thead>
          <tbody>{source.data.lines.map((l,index)=><tr key={l.invoiceLineId}><td className="receipt-entry-sku"><span>{l.sku}</span></td><td className="receipt-entry-name"><strong>{l.name}</strong></td><td className="receipt-entry-unit">{l.unitName}</td>
            <td className="numeric" data-label="Đơn giá">{formatVnd(l.unitPriceVnd)}</td><td className="numeric" data-label="Còn trả / đã bán">{l.quantityRemaining}/{l.quantitySold}</td>
            <td className="numeric" data-label="Số lượng trả"><input className="receipt-entry-quantity" aria-label={'Số lượng trả '+l.sku+' '+l.unitName+((source.data?.lines.filter(x=>x.sku===l.sku&&x.unitName===l.unitName).length??0)>1?' dòng '+(index+1):'')} type="number" min={0} max={l.quantityRemaining} step={1}
              disabled={!l.quantityRemaining} value={quantities[l.invoiceLineId]??''}
              onChange={e=>{setQuantities({...quantities,[l.invoiceLineId]:e.target.value});confirm(false);}}/></td></tr>)}</tbody></table></fieldset>
          :!(id&&source.isPending)&&!source.error&&<p className="work-state">{invoices.data&&!invoices.data.length?'Không tìm thấy hóa đơn khớp mã.':'Nhập mã hóa đơn để chọn hàng khách trả.'}</p>}</div>
      </section>
      {source.data&&<form className="work-frame receipt-entry-side" aria-label="Thông tin phiếu trả" onSubmit={e=>{e.preventDefault();if(confirmed&&lines.length&&!invalid&&reason.trim()&&!locked) receive.submit({
        requestId:crypto.randomUUID(),invoiceId:id,lines,reason:reason.trim(),expectedValueVnd:String(value),confirmedSellable:!damaged,...(damaged&&{confirmedReceived:true}),
      });}}>
        <fieldset disabled={locked} className="receipt-entry-fields">
          <label className="field">Lý do nhận trả<input required maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label>
          <label className="work-choice"><input type="checkbox" checked={damaged} onChange={e=>{setDamaged(e.target.checked);confirm(false);}}/> Hàng hỏng, không nhập tồn bán được</label>
        </fieldset>
        <div className="receipt-entry-foot">
          <dl className="receipt-entry-money" data-total><div><dt>Giá trị hàng trả</dt><dd>{formatVnd(String(value))}</dd></div></dl>
          <p className="receipt-caption">Ghi nhận hàng chưa phải là hoàn tiền.</p>
          <label className="work-choice"><input type="checkbox" disabled={locked} checked={confirmed} onChange={e=>confirm(e.target.checked)}/> {damaged?'Đã nhận hàng hỏng, ghi nhận tài chính không nhập kho':'Đã nhận hàng và xác nhận hàng còn bán được'}</label>
          <button className="button" type="submit" disabled={locked||!confirmed||!lines.length||invalid||!reason.trim()}>Ghi nhận hàng trả</button>
        </div>
      </form>}
    </div>
  </>;
}
