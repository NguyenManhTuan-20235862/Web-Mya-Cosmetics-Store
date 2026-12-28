import {useState} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';
import {formatVnd,useCashbookRequest} from '../cashbook/cashbook-request.js';

const stamp=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});
const kinds:Record<string,string>={SALE:'Hóa đơn',SALE_PAYMENT:'Thanh toán hóa đơn',DEPOSIT_APPLIED:'Phân bổ tiền cọc',
  RETURN:'Trả hàng',REFUND:'Hoàn tiền',DEBT_RECEIPT:'Thu nợ',DEBT_RECEIPT_REVERSAL:'Đảo phiếu thu nợ',OPENING:'Số dư đầu kỳ',ADJUSTMENT:'Điều chỉnh',DELIVERY_SALE:'Hóa đơn giao hàng',DELIVERY_DEPOSIT_APPLIED:'Phân bổ cọc giao hàng',
  DELIVERY_DEPOSIT_RELEASED:'Giải phóng cọc giao hàng',DELIVERY_CANCEL:'Hủy hóa đơn giao hàng',DELIVERY_RETURN:'Trả hàng giao',DELIVERY_CARRIER_SHORTFALL:'Chuyển nợ sang hãng',DELIVERY_COD:'Xác nhận COD',DELIVERY_PREPAYMENT:'Thanh toán trước giao hàng',
  DELIVERY_PREPAYMENT_REFUND:'Hoàn tiền trả trước khi hủy',DELIVERY_REFUND:'Hoàn tiền hàng giao'};
type HistoryGroup=NonNullable<NonNullable<paths['/api/v1/customers/{id}/debt']['get']['parameters']['query']>['kind']>;
const historyGroups:Record<HistoryGroup,string>={SALE:'Bán hàng',PAYMENT:'Thanh toán',RETURN:'Trả hàng',ADJUSTMENT:'Điều chỉnh'};
export async function fetchCustomerDebt(id:string,signal?:AbortSignal,from='',to='',kind:HistoryGroup|''=''){
  const result=await api.GET('/api/v1/customers/{id}/debt',{params:{path:{id},query:{...(from?{from}:{}),...(to?{to}:{}),...(kind?{kind}:{})}},...(signal?{signal}:{})});
  if(!result.data)throw new Error(result.error?.detail??'Không tải được công nợ.');
  return result.data;
}
export function CustomerDebt({id,accountId}:{id:string;accountId:string}){
  const queryClient=useQueryClient(),request=useCashbookRequest();
  const [from,setFrom]=useState(''),[to,setTo]=useState('');
  const [kind,setKind]=useState<HistoryGroup|''>('');
  const [mode,modeSet]=useState<'collect'|'allocate'|'adjust'|null>(null);
  const [account,setAccount]=useState(''),[amount,setAmount]=useState(''),[reason,setReason]=useState('');
  const [receipt,setReceipt]=useState(''),[manual,setManual]=useState(false);
  const [allocation,setAllocation]=useState<Record<string,string>>({});
  const [notice,setNotice]=useState('');
  const history=useQuery({queryKey:['customer-debt',accountId,id,from,to,kind],retry:false,gcTime:0,
    enabled:!(from&&to&&from>to),queryFn:({signal})=>fetchCustomerDebt(id,signal,from,to,kind)});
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
  return <section aria-label="Công nợ và lịch sử mua trả" className="work-section customers-debt">
    <h3>Công nợ và lịch sử mua trả</h3>
    <p className="work-hint">Tính từ hóa đơn tại quầy và giao hàng đã ghi sổ. COD đang theo dõi là nợ nhưng không thu ở đây.</p>
    {data&&!data.openingVerified&&<p><span className="work-badge" data-tone="warning">Chưa xác nhận số dư đầu kỳ</span></p>}
    {history.isError&&<p role="alert">{history.error.message} <button type="button" className="button secondary" onClick={()=>void history.refetch()}>Thử lại</button></p>}
    {history.isPending&&<p role="status">Đang tải công nợ…</p>}
    {data&&<>
      <dl className="work-strip customers-debt-strip">
        <div><dt>Nợ POS có thể thu</dt><dd>{formatVnd(data.receivableVnd)}</dd></div>
        <div><dt>Số dư sổ ghi nhận</dt><dd>{formatVnd(data.ledgerBalanceVnd)}</dd></div>
        <div><dt>COD còn theo dõi</dt><dd>{formatVnd(data.carrierOutstandingVnd)}</dd></div>
        <div><dt>Đang giao/chuyển hoàn</dt><dd>{formatVnd(data.carrierPendingVnd)}</dd></div>
        <div><dt>Nợ hãng đã xác nhận</dt><dd>{formatVnd(data.carrierDebtVnd??'0')}</dd></div>
      </dl>
      {data.deliveryUnverified&&<p role="alert">Có chứng từ giao hàng chưa đối chiếu đủ; không tính vào tổng COD đã xác minh.</p>}
      <div className="customers-buttons">
        <button type="button" className="button secondary" disabled={BigInt(data.receivableVnd)<=0n||mutation.isPending} onClick={()=>open('collect')}>Thu nợ</button>
        <button type="button" className="button secondary" disabled={!data.unapplied.length||mutation.isPending} onClick={()=>open('allocate')}>Phân bổ khoản thu</button>
        <button type="button" className="button secondary" disabled={mutation.isPending} onClick={()=>open('adjust')}>Điều chỉnh công nợ</button>
      </div>
      {notice&&<p role="status">{notice}</p>}
      {mode&&<form className="work-form customers-debt-form" onSubmit={e=>{e.preventDefault();if(!mutation.isPending&&window.confirm('Xác nhận ghi công nợ?'))mutation.mutate();}}>
        <fieldset disabled={mutation.isPending}>
          <legend>{mode==='collect'?'Thu nợ':mode==='allocate'?'Phân bổ khoản thu':'Điều chỉnh số dư sổ'}</legend><div className="work-fields">
          {mode!=='allocate'&&<><label className="field">{mode==='adjust'?'Số dư đích':'Số tiền thu'}<MoneyInput pattern="[0-9.]+" required value={amount} onValueChange={setAmount}/></label>
            <label className="field">Lý do<textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label></>}
          {mode==='collect'&&<><label className="field">Quỹ<select required value={account} onChange={e=>setAccount(e.target.value)}><option value="">Chọn quỹ</option>
            {funds.data?.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            {funds.isError&&<p role="alert">{funds.error.message}</p>}
            <label className="work-choice"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/> Phân bổ thủ công (mặc định cũ nhất trước)</label></>}
          {mode==='allocate'&&<label className="field">Phiếu thu<select required value={receipt} onChange={e=>setReceipt(e.target.value)}><option value="">Chọn phiếu</option>
            {data.unapplied.map(a=><option key={a.id} value={a.id}>{a.code} · {formatVnd(a.remainingVnd)}</option>)}</select></label>}
          {(mode==='allocate'||mode==='collect'&&manual)&&data.invoices.map(i=><label key={i.invoiceId} className="field">{i.code} · Còn {formatVnd(i.remainingVnd)}
            <MoneyInput aria-label={'Phân bổ '+i.code} pattern="[1-9][0-9.]*" value={allocation[i.invoiceId]??''}
              onValueChange={value=>setAllocation(previous=>({...previous,[i.invoiceId]:value}))}/></label>)}
          </div>
          {mutation.isError&&<p role="alert">{mutation.error.message}</p>}
          <div className="customers-buttons"><button type="submit" className="button" disabled={history.isFetching||mutation.isPending}>Xác nhận</button>
          <button type="button" className="button secondary" onClick={()=>open(null)}>Bỏ qua</button></div>
        </fieldset>
      </form>}
      {!!data.deliveryInvoices.length&&<div className="work-inset"><table className="work-table" data-cards="" aria-label="COD theo vận đơn">
        <thead><tr><th scope="col">Hóa đơn</th><th scope="col">Vận đơn</th><th scope="col" className="numeric">COD ban đầu</th><th scope="col" className="numeric">Đã xác nhận thu</th><th scope="col" className="numeric">COD còn lại</th></tr></thead>
        <tbody>{data.deliveryInvoices.map(row=><tr key={row.invoiceId}><th scope="row" className="work-code">{row.code}</th><td className="work-code" data-label="Vận đơn">{row.shipmentCode}</td>
          <td className="numeric" data-label="COD ban đầu">{formatVnd(row.expectedCodVnd)}</td><td className="numeric" data-label="Đã xác nhận thu">{row.verified?formatVnd(row.confirmedGrossVnd):'Chưa đối chiếu'}</td>
          <td className="numeric" data-label="COD còn lại">{row.verified?formatVnd(row.outstandingVnd):'Chưa đối chiếu'}</td></tr>)}</tbody>
      </table></div>}
    </>}
    <div className="work-inline"><label className="field">Từ ngày<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label className="field">Đến ngày<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <label className="field">Loại<select value={kind} onChange={e=>setKind(e.target.value as HistoryGroup|'')}>
        <option value="">Tất cả</option>{Object.entries(historyGroups).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select></label></div>
    {from&&to&&from>to&&<p role="alert">Ngày đến phải sau hoặc bằng ngày bắt đầu.</p>}
    {data&&<>
      {!!data.history.length&&<div className="work-inset"><table className="work-table" data-cards="" aria-label="Lịch sử công nợ"><thead><tr><th scope="col">Mã chứng từ</th><th scope="col">Ngày</th><th scope="col">Loại</th><th scope="col" className="numeric">Phát sinh</th><th scope="col" className="numeric">Số dư sau</th></tr></thead>
        <tbody>{data.history.map(row=><tr key={row.kind+row.id+row.code+row.postedAt}><th scope="row" className="work-code">{row.code}</th><td className="work-code" data-label="Ngày">{stamp.format(new Date(row.postedAt))}</td>
          <td data-label="Loại">{kinds[row.kind]??row.kind}</td><td className="numeric" data-label="Phát sinh">{formatVnd(row.amountVnd)}</td><td className="numeric" data-label="Số dư sau">{formatVnd(row.balanceVnd)}</td></tr>)}</tbody></table></div>}
      {!data.history.length&&<p className="work-hint">Không có giao dịch trong kỳ.</p>}
    </>}
  </section>;
}
