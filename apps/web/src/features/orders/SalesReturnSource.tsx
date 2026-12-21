import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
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
  return <details><summary>Kiểm tra hóa đơn gốc</summary>
    <form className="form-fields" onSubmit={e=>{e.preventDefault();setTerm(search.trim());setId('');}}>
      <label className="field">Mã hóa đơn gốc<input required maxLength={100} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <button className="button secondary" type="submit">Tìm hóa đơn gốc</button>
    </form>
    {term&&invoices.isPending&&<p role="status">Đang tìm hóa đơn…</p>}
    {invoices.error&&<p role="alert">{invoices.error.message}</p>}
    {invoices.data&&<><label className="field">Hóa đơn nguồn<select value={id} onChange={e=>setId(e.target.value)}>
      <option value="">Chọn hóa đơn</option>{invoices.data.map(i=><option value={i.id} key={i.id}>{i.code}</option>)}</select></label>
      {!invoices.data.length&&<p>Không tìm thấy hóa đơn khớp mã.</p>}</>}
    {id&&source.isPending&&<p role="status">Đang đối chiếu dòng bán…</p>}
    {source.error&&<p role="alert">{source.error.message}</p>}
    {source.data&&<ul>{source.data.lines.map(l=><li key={l.invoiceLineId}>{l.sku} · {l.name} · Còn trả {l.quantityRemaining}/{l.quantitySold} {l.unitName} · {formatVnd(l.unitPriceVnd)}</li>)}</ul>}
  </details>;
}
