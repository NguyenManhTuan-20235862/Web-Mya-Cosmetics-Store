import {returnedValue} from './SalesDiscountControl.js';
import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {ReturnActionError,useReturnAction} from './return-action-error.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

type Input=paths['/api/v1/sales-returns']['post']['requestBody']['content']['application/json'];
export function SalesReturnSource() {
  const [search,setSearch]=useState('');
  const [term,setTerm]=useState('');
  const [id,setId]=useState('');
  const invoices=useQuery({queryKey:['sales-return-invoice-search',term],enabled:!!term,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{code:term,pageSize:10}}});
    if(!r.data) throw Error(r.error?.detail??'Không tìm được hóa đơn.');
    return r.data.items;
  }});
  const source=useQuery({queryKey:['sales-return-options',id],enabled:!!id,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices/{id}/sales-return-options',{signal,params:{path:{id}}});
    if(!r.data) throw Error(r.error?.detail??'Không đọc được lượng có thể trả.');
    return r.data;
  }});
  const [quantities,setQuantities]=useState<Record<string,string>>({});
  const [reason,setReason]=useState('');
  const [confirmed,confirm]=useState(false);
  const client=useQueryClient();
  function resetItems(){setQuantities({});setReason('');confirm(false);}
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
  return <details><summary>Kiểm tra hóa đơn gốc</summary>
    <form className="form-fields" onSubmit={e=>{e.preventDefault();setTerm(search.trim());setId('');resetItems();receive.reset();}}>
      <label className="field">Mã hóa đơn gốc<input required maxLength={100} disabled={locked} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <button className="button secondary" type="submit" disabled={locked}>Tìm hóa đơn gốc</button>
    </form>
    {term&&invoices.isPending&&<p role="status">Đang tìm hóa đơn…</p>}
    {invoices.error&&<p role="alert">{invoices.error.message}</p>}
    {invoices.data&&<><label className="field">Hóa đơn nguồn<select value={id} disabled={locked} onChange={e=>{setId(e.target.value);resetItems();receive.reset();}}>
      <option value="">Chọn hóa đơn</option>{invoices.data.map(i=><option value={i.id} key={i.id}>{i.code}</option>)}</select></label>
      {!invoices.data.length&&<p>Không tìm thấy hóa đơn khớp mã.</p>}</>}
    {id&&source.isPending&&<p role="status">Đang đối chiếu dòng bán…</p>}
    {source.error&&<p role="alert">{source.error.message}</p>}
    {receive.attempt&&<div>
      <p role="alert">{receive.isPending?'Đang kiểm tra giao dịch…':'Chưa xác minh kết quả. Không lập phiếu mới.'} {formatVnd(receive.attempt.expectedValueVnd)}</p>
      <button type="button" className="button" disabled={receive.isPending} onClick={()=>receive.submit(receive.attempt!)}>Kiểm tra lại giao dịch nhận hàng</button>
    </div>}
    {!receive.attempt&&source.data&&<form className="form-fields" onSubmit={e=>{e.preventDefault();if(confirmed&&lines.length&&!invalid&&reason.trim()&&!receive.isPending) receive.submit({
      requestId:crypto.randomUUID(),invoiceId:id,lines,reason:reason.trim(),expectedValueVnd:String(value),confirmedSellable:true,
    });}}>
      <fieldset disabled={locked}><legend>Nhận lại hàng còn bán được</legend>
        {source.data.lines.map(l=><label className="field" key={l.invoiceLineId}>
          {l.sku} · {l.name} · Còn trả {l.quantityRemaining}/{l.quantitySold} {l.unitName} · {formatVnd(l.unitPriceVnd)}
          <input aria-label={'Số lượng trả '+l.sku+' '+l.unitName} type="number" min={0} max={l.quantityRemaining} step={1}
            disabled={!l.quantityRemaining} value={quantities[l.invoiceLineId]??''}
            onChange={e=>{setQuantities({...quantities,[l.invoiceLineId]:e.target.value});confirm(false);}}/></label>)}
        <label className="field">Lý do nhận trả<input required maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label>
        <p>Giá trị hàng trả: {formatVnd(String(value))}. Ghi nhận hàng chưa phải là hoàn tiền.</p>
        <label><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Đã nhận hàng và xác nhận hàng còn bán được</label>{' '}
      </fieldset>
      <button className="button" type="submit" disabled={receive.isPending||!confirmed||!lines.length||invalid||!reason.trim()}>
        Ghi nhận hàng trả</button>
    </form>}
    {!receive.attempt&&receive.error&&<p role="alert">{receive.error.message}</p>}
    {receive.data&&<p role="status">Đã ghi phiếu {receive.data.code}. Giảm nợ: {formatVnd(receive.data.debtOffsetVnd)}. Nghĩa vụ hoàn: {formatVnd(receive.data.refundDueVnd)}.</p>}
  </details>;
}
