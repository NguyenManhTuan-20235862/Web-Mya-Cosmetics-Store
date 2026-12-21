import {useRef,useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';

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
  const request=useRef<{key:string;signature:string}|null>(null);
  const client=useQueryClient();
  function resetItems(){setQuantities({});setReason('');confirm(false);}
  const lines=(source.data?.lines??[]).flatMap(l=>{
    const raw=quantities[l.invoiceLineId]??'';
    return /^[1-9][0-9]*$/u.test(raw)&&Number(raw)<=l.quantityRemaining?[{invoiceLineId:l.invoiceLineId,quantity:Number(raw)}]:[];
  });
  const invalid=Object.values(quantities).filter(v=>v!==''&&v!=='0').length!==lines.length;
  const value=lines.reduce((sum,l)=>sum+BigInt(l.quantity)*BigInt(source.data!.lines.find(x=>x.invoiceLineId===l.invoiceLineId)!.unitPriceVnd),0n);
  const receive=useMutation({mutationFn:async ()=>{
    const body={invoiceId:id,lines,reason:reason.trim(),expectedValueVnd:String(value),confirmedSellable:true as const};
    const signature=JSON.stringify(body);
    if(request.current?.signature!==signature) request.current={signature,key:crypto.randomUUID()};
    const r=await api.POST('/api/v1/sales-returns',{body:{...body,requestId:request.current.key}});
    if(!r.data) throw Error(r.error?.detail??'Không ghi nhận được hàng trả.');
    return r.data;
  },onSuccess:async ()=>{
    resetItems();request.current=null;
    await Promise.all([client.invalidateQueries({queryKey:['sales-return-options',id]}),
      client.invalidateQueries({queryKey:['sales-returns']}),client.invalidateQueries({queryKey:['invoice',id]})]);
  }});
  return <details><summary>Kiểm tra hóa đơn gốc</summary>
    <form className="form-fields" onSubmit={e=>{e.preventDefault();setTerm(search.trim());setId('');resetItems();receive.reset();}}>
      <label className="field">Mã hóa đơn gốc<input required maxLength={100} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <button className="button secondary" type="submit">Tìm hóa đơn gốc</button>
    </form>
    {term&&invoices.isPending&&<p role="status">Đang tìm hóa đơn…</p>}
    {invoices.error&&<p role="alert">{invoices.error.message}</p>}
    {invoices.data&&<><label className="field">Hóa đơn nguồn<select value={id} disabled={receive.isPending} onChange={e=>{setId(e.target.value);resetItems();receive.reset();}}>
      <option value="">Chọn hóa đơn</option>{invoices.data.map(i=><option value={i.id} key={i.id}>{i.code}</option>)}</select></label>
      {!invoices.data.length&&<p>Không tìm thấy hóa đơn khớp mã.</p>}</>}
    {id&&source.isPending&&<p role="status">Đang đối chiếu dòng bán…</p>}
    {source.error&&<p role="alert">{source.error.message}</p>}
    {source.data&&<form className="form-fields" onSubmit={e=>{e.preventDefault();if(confirmed&&lines.length&&!invalid&&reason.trim()&&!receive.isPending) receive.mutate();}}>
      <fieldset disabled={receive.isPending}><legend>Nhận lại hàng còn bán được</legend>
        {source.data.lines.map(l=><label className="field" key={l.invoiceLineId}>
          {l.sku} · {l.name} · Còn trả {l.quantityRemaining}/{l.quantitySold} {l.unitName} · {formatVnd(l.unitPriceVnd)}
          <input aria-label={'Số lượng trả '+l.sku+' '+l.unitName} type="number" min={0} max={l.quantityRemaining} step={1}
            disabled={!l.quantityRemaining} value={quantities[l.invoiceLineId]??''}
            onChange={e=>{setQuantities({...quantities,[l.invoiceLineId]:e.target.value});confirm(false);}}/></label>)}
        <label className="field">Lý do nhận trả<input required maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label>
        <p>Giá trị hàng trả: {formatVnd(String(value))}. Ghi nhận hàng chưa phải là hoàn tiền.</p>
        <label><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Đã nhận hàng và xác nhận hàng còn bán được</label>{' '}
        <button className="button" type="submit" disabled={!confirmed||!lines.length||invalid||!reason.trim()}>Ghi nhận hàng trả</button>
      </fieldset>
    </form>}
    {receive.error&&<p role="alert">{receive.error.message}</p>}
    {receive.data&&<p role="status">Đã ghi phiếu {receive.data.code}. Giảm nợ: {formatVnd(receive.data.debtOffsetVnd)}. Nghĩa vụ hoàn: {formatVnd(receive.data.refundDueVnd)}.</p>}
  </details>;
}
