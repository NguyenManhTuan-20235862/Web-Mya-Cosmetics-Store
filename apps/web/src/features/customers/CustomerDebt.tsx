import {useState} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {formatVnd,useCashbookRequest} from '../cashbook/cashbook-request.js';

const kinds:Record<string,string>={SALE:'Hóa đơn',SALE_PAYMENT:'Thanh toán hóa đơn',DEPOSIT_APPLIED:'Phân bổ tiền cọc',
  RETURN:'Trả hàng',REFUND:'Hoàn tiền',DEBT_RECEIPT:'Thu nợ',OPENING:'Số dư đầu kỳ',ADJUSTMENT:'Điều chỉnh'};
export async function fetchCustomerDebt(id:string,signal?:AbortSignal,from='',to=''){
  const result=await api.GET('/api/v1/customers/{id}/debt',{params:{path:{id},query:{...(from?{from}:{}),...(to?{to}:{})}},...(signal?{signal}:{})});
  if(!result.data)throw new Error(result.error?.detail??'Không tải được công nợ.');
  return result.data;
}
export function CustomerDebt({id,accountId}:{id:string;accountId:string}){
  const queryClient=useQueryClient(),request=useCashbookRequest();
  const [from,setFrom]=useState(''),[to,setTo]=useState('');
  const [mode,modeSet]=useState<'collect'|'allocate'|'adjust'|null>(null);
  const [account,setAccount]=useState(''),[amount,setAmount]=useState(''),[reason,setReason]=useState('');
  const [receipt,setReceipt]=useState(''),[manual,setManual]=useState(false);
  const [allocation,setAllocation]=useState<Record<string,string>>({});
  const [notice,setNotice]=useState('');
  const history=useQuery({queryKey:['customer-debt',accountId,id,from,to],retry:false,gcTime:0,
    enabled:!(from&&to&&from>to),queryFn:({signal})=>fetchCustomerDebt(id,signal,from,to)});
  const funds=useQuery({queryKey:['cashbook','settings',accountId],enabled:mode==='collect',queryFn:async({signal})=>{
    const result=await api.GET('/api/v1/cashbook/accounts',{signal});
    if(!result.data)throw new Error(result.error?.detail??'Không tải được quỹ.');
    return result.data.accounts.filter(a=>a.active);
  }});
  const data=history.data;
  const mutation=useMutation({mutationFn:async()=>{
    if(!data||!mode)throw new Error('Chưa có dữ liệu.');
    const allocations=Object.entries(allocation).filter(([,value])=>value!=='').map(([invoiceId,amountVnd])=>({invoiceId,amountVnd}));
    const params={path:{id}};
    if(mode==='collect'){
      const body={accountId:account,amountVnd:amount,reason,confirmed:true as const,...(manual?{allocations}:{})};
      const r=await api.POST('/api/v1/customers/{id}/debt/receipts',{params,body:{...body,requestId:request.issue({mode,...body})}});
      if(!r.data)throw new Error(r.error?.detail??'Không ghi được phiếu thu.');
      return 'Đã thu nợ '+r.data.code+(r.data.unappliedVnd==='0'?'':'; chưa phân bổ '+formatVnd(r.data.unappliedVnd));
    }
    if(mode==='allocate'){
      const body={receiptId:receipt,allocations};
      const r=await api.POST('/api/v1/customers/{id}/debt/allocations',{params,body:{...body,requestId:request.issue({mode,...body})}});
      if(!r.data)throw new Error(r.error?.detail??'Không phân bổ được.');
      return 'Đã phân bổ; còn lại '+formatVnd(r.data.unappliedVnd);
    }
    const body={expectedBalanceVnd:data.ledgerBalanceVnd,targetBalanceVnd:amount,reason,confirmed:true as const};
    const r=await api.POST('/api/v1/customers/{id}/debt/adjustments',{params,body:{...body,requestId:request.issue({mode,...body})}});
    if(!r.data)throw new Error(r.error?.detail??'Không điều chỉnh được.');
    return 'Đã ghi điều chỉnh công nợ.';
  },onSuccess:async message=>{
    request.finish();setNotice(message);modeSet(null);
    await Promise.all([queryClient.invalidateQueries({queryKey:['customer-debt']}),queryClient.invalidateQueries({queryKey:['cashbook']})]);
  }});
  function open(next:typeof mode){
    modeSet(next);setAmount('');setReason('');setAccount('');setReceipt('');setManual(false);setAllocation({});setNotice('');mutation.reset();
  }
  return <section aria-label="Công nợ và lịch sử mua trả" className="customers-state">
    <h3>Công nợ và lịch sử mua trả</h3>
    <p>Chỉ gồm dữ liệu POS đã ghi sổ thử nghiệm; chưa bao gồm giao hàng COD và các nguồn chưa đối chiếu. Không áp dụng hạn mức tín dụng.</p>
    {data&&!data.openingVerified&&<p>Chưa xác nhận số dư đầu kỳ.</p>}
    <div className="form-fields"><label>Từ ngày<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label>Đến ngày<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
    {from&&to&&from>to&&<p role="alert">Ngày đến phải sau hoặc bằng ngày bắt đầu.</p>}
    {history.isError&&<p role="alert">{history.error.message} <button type="button" onClick={()=>void history.refetch()}>Thử lại</button></p>}
    {history.isPending&&<p role="status">Đang tải công nợ.</p>}
    {data&&<>
      <p><strong>Nợ POS có thể thu: {formatVnd(data.receivableVnd)}</strong> · Số dư sổ ghi nhận: {formatVnd(data.ledgerBalanceVnd)}</p>
      <div className="customers-actions">
        <button type="button" className="button secondary" disabled={BigInt(data.receivableVnd)<=0n||mutation.isPending} onClick={()=>open('collect')}>Thu nợ</button>
        <button type="button" className="button secondary" disabled={!data.unapplied.length||mutation.isPending} onClick={()=>open('allocate')}>Phân bổ khoản thu</button>
        <button type="button" className="button secondary" disabled={mutation.isPending} onClick={()=>open('adjust')}>Điều chỉnh công nợ</button>
      </div>
      {notice&&<p role="status">{notice}</p>}
      {mode&&<form onSubmit={e=>{e.preventDefault();if(!mutation.isPending&&window.confirm('Xác nhận ghi công nợ?'))mutation.mutate();}}>
        <fieldset className="form-fields" disabled={mutation.isPending}>
          <legend>{mode==='collect'?'Thu nợ':mode==='allocate'?'Phân bổ khoản thu':'Điều chỉnh số dư sổ'}</legend>
          {mode!=='allocate'&&<><label>{mode==='adjust'?'Số dư đích':'Số tiền thu'}<input inputMode="numeric" pattern="[0-9]{1,18}" required maxLength={18} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
            <label>Lý do<textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label></>}
          {mode==='collect'&&<><label>Quỹ<select required value={account} onChange={e=>setAccount(e.target.value)}><option value="">Chọn quỹ</option>
            {funds.data?.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            {funds.isError&&<p role="alert">{funds.error.message}</p>}
            <label><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/>Phân bổ thủ công (mặc định cũ nhất trước)</label></>}
          {mode==='allocate'&&<label>Phiếu thu<select required value={receipt} onChange={e=>setReceipt(e.target.value)}><option value="">Chọn phiếu</option>
            {data.unapplied.map(a=><option key={a.id} value={a.id}>{a.code} · {formatVnd(a.remainingVnd)}</option>)}</select></label>}
          {(mode==='allocate'||mode==='collect'&&manual)&&data.invoices.map(i=><label key={i.invoiceId}>{i.code} · Còn {formatVnd(i.remainingVnd)}
            <input aria-label={'Phân bổ '+i.code} pattern="[1-9][0-9]{0,17}" maxLength={18} inputMode="numeric" value={allocation[i.invoiceId]??''}
              onChange={e=>setAllocation(previous=>({...previous,[i.invoiceId]:e.target.value}))}/></label>)}
          {mutation.isError&&<p role="alert">{mutation.error.message}</p>}
          <button type="submit" className="button" disabled={history.isFetching||mutation.isPending}>Xác nhận</button>
          <button type="button" className="button secondary" onClick={()=>open(null)}>Bỏ qua</button>
        </fieldset>
      </form>}
      <div className="customers-scroll"><table><thead><tr><th>Mã chứng từ</th><th>Ngày</th><th>Loại</th><th>Phát sinh</th><th>Số dư sau</th></tr></thead>
        <tbody>{data.history.map(row=><tr key={row.kind+row.id}><th scope="row">{row.code}</th><td>{new Date(row.postedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</td>
          <td>{kinds[row.kind]??row.kind}</td><td>{formatVnd(row.amountVnd)}</td><td>{formatVnd(row.balanceVnd)}</td></tr>)}</tbody></table></div>
      {!data.history.length&&<p>Không có giao dịch trong kỳ.</p>}
    </>}
  </section>;
}
