import * as Dialog from '@radix-ui/react-dialog';
import {useId,useState} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkRetry} from '../../app/WorkSearch.js';
import {DiscardNotice,useDraftDismiss} from '../attributes/catalog-form.js';
import {formatVnd,useCashbookRequest} from '../cashbook/cashbook-request.js';
import {InvoicePopup} from './CustomerSalesHistory.js';
import { dateTimeVn } from '../../shared/date-time.js';
import { returnFocus } from '../../app/return-focus.js';

const stamp=dateTimeVn;
const kinds:Record<string,string>={SALE:'Hóa đơn',SALE_PAYMENT:'Thanh toán hóa đơn',DEPOSIT_APPLIED:'Phân bổ tiền cọc',
  RETURN:'Trả hàng',REFUND:'Hoàn tiền',DEBT_RECEIPT:'Thu nợ',DEBT_RECEIPT_REVERSAL:'Đảo phiếu thu nợ',OPENING:'Số dư đầu kỳ',ADJUSTMENT:'Điều chỉnh',DELIVERY_SALE:'Hóa đơn giao hàng',DELIVERY_DEPOSIT_APPLIED:'Phân bổ cọc giao hàng',
  DELIVERY_DEPOSIT_RELEASED:'Giải phóng cọc giao hàng',DELIVERY_CANCEL:'Hủy hóa đơn giao hàng',DELIVERY_RETURN:'Trả hàng giao',DELIVERY_CARRIER_SHORTFALL:'Chuyển nợ sang hãng',DELIVERY_COD:'Xác nhận COD',DELIVERY_PREPAYMENT:'Thanh toán trước giao hàng',
  DELIVERY_PREPAYMENT_REFUND:'Hoàn tiền trả trước khi hủy',DELIVERY_REFUND:'Hoàn tiền hàng giao'};
type HistoryGroup=NonNullable<NonNullable<paths['/api/v1/customers/{id}/debt']['get']['parameters']['query']>['kind']>;
const historyGroups:Record<HistoryGroup,string>={SALE:'Bán hàng',PAYMENT:'Thanh toán',RETURN:'Trả hàng',ADJUSTMENT:'Điều chỉnh'};
const invoiceKinds=new Set(['SALE','DELIVERY_SALE']);
export async function fetchCustomerDebt(id:string,signal?:AbortSignal,from='',to='',kind:HistoryGroup|''=''){
  const result=await api.GET('/api/v1/customers/{id}/debt',{params:{path:{id},query:{...(from?{from}:{}),...(to?{to}:{}),...(kind?{kind}:{})}},...(signal?{signal}:{})});
  if(!result.data)throw new Error(result.error?.detail??'Không tải được công nợ.');
  return result.data;
}
const titles={collect:'Thanh toán',allocate:'Phân bổ khoản thu',adjust:'Điều chỉnh'};
export function CustomerDebt({id,accountId,name,canViewInvoices}:{id:string;accountId:string;name:string;canViewInvoices:boolean}){
  const formId=useId(),discard=useDraftDismiss();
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
    await Promise.all([queryClient.invalidateQueries({queryKey:['customer-debt']}),queryClient.invalidateQueries({queryKey:['cashbook']}),queryClient.invalidateQueries({queryKey:['customers',accountId,true,'list']})]);
  },onError:()=>void history.refetch()});
  function open(next:typeof mode){
    modeSet(next);setAmount('');setReason('');setAccount('');setReceipt('');setManual(false);setAllocation({});setNotice('');mutation.reset();
  }
  const close=()=>{if(!mutation.isPending)discard.request(!!(amount||reason||receipt||Object.values(allocation).some(Boolean)),()=>{discard.keep();open(null);});};
  const whole=/^[0-9]{1,18}$/u,number=(value:string|undefined)=>value&&whole.test(value)?BigInt(value):0n;
  const chosen=data?.unapplied.find(row=>row.id===receipt);
  const allocated=Object.values(allocation).reduce((sum,value)=>sum+number(value),0n);
  const source=mode==='allocate'?BigInt(chosen?.remainingVnd??'0'):number(amount);
  // Không chọn từng hóa đơn thì máy chủ trừ hóa đơn cũ trước; bảng chỉ xem trước đúng thứ tự đó.
  let rest=source;
  const preview=new Map(data?.invoices.map(row=>{const take=rest<BigInt(row.remainingVnd)?rest:BigInt(row.remainingVnd);rest-=take;return [row.invoiceId,String(take)] as const;}));
  const byHand=mode==='allocate'||manual,left=source-(byHand?allocated:source-rest);
  const over=byHand&&data?.invoices.some(row=>number(allocation[row.invoiceId])>BigInt(row.remainingVnd));
  const wrong=!data||!mode?'':mode==='collect'&&number(amount)>BigInt(data.receivableVnd)?'Số tiền thu vượt nợ có thể thu.'
    :over?'Tiền thu của một hóa đơn vượt số còn cần thu.':left<0n?'Tổng phân bổ vượt số tiền.':'';
  const ready=!!data&&!!mode&&!wrong&&!history.isFetching&&(mode==='adjust'?whole.test(amount)&&amount!==data.ledgerBalanceVnd&&!!reason.trim()
    :mode==='collect'?number(amount)>0n&&!!account&&!!reason.trim():!!receipt&&allocated>0n);
  return <section aria-label="Công nợ và lịch sử mua trả" className="supplier-state">
    {history.isError&&<WorkRetry onRetry={()=>void history.refetch()}>{history.error.message}</WorkRetry>}
    {notice&&<p role="status" className="work-notice" data-tone="success">{notice}</p>}
    {data&&<div className="supplier-debt-head"><dl className="work-facts supplier-debt-facts">
      <div data-main><dt>Nợ hiện tại</dt><dd>{formatVnd(data.ledgerBalanceVnd)}</dd></div>
      <div><dt>Thu được tại quầy</dt><dd>{formatVnd(data.receivableVnd)}</dd></div>
      <div><dt>COD còn theo dõi</dt><dd>{formatVnd(data.carrierOutstandingVnd)}</dd></div>
      <div><dt>Đang giao/chuyển hoàn</dt><dd>{formatVnd(data.carrierPendingVnd)}</dd></div>
      <div><dt>Nợ hãng đã xác nhận</dt><dd>{formatVnd(data.carrierDebtVnd??'0')}</dd></div></dl></div>}
    {data&&!data.openingVerified&&<p className="customer-debt-flag"><span className="work-badge" data-tone="warning">Chưa xác nhận số dư đầu kỳ</span></p>}
    {data?.deliveryUnverified&&<p role="alert">Có chứng từ giao hàng chưa đối chiếu đủ; không tính vào tổng COD đã xác minh.</p>}
    <div className="customer-debt-filter">
      <label className="field">Từ ngày<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label className="field">Đến ngày<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <label className="field">Loại giao dịch<select value={kind} onChange={e=>setKind(e.target.value as HistoryGroup|'')}>
        <option value="">Tất cả giao dịch</option>{Object.entries(historyGroups).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select></label></div>
    {from&&to&&from>to&&<p role="alert" className="status-error">Ngày đến phải sau hoặc bằng ngày bắt đầu.</p>}
    {history.isPending&&!(from&&to&&from>to)&&<p role="status">Đang tải công nợ…</p>}
    {data&&(data.history.length?<div className="work-inset customer-debt-table" tabIndex={0} role="region" aria-label="Lịch sử công nợ"><table className="work-table" data-cards="">
      <thead><tr><th scope="col">Mã phiếu</th><th scope="col">Thời gian</th><th scope="col">Loại</th><th scope="col" className="numeric">Giá trị</th><th scope="col" className="numeric">Dư nợ khách hàng</th></tr></thead>
      <tbody>{data.history.map(row=><tr key={row.kind+row.id+row.code+row.postedAt}><th scope="row" className="work-code">{canViewInvoices&&invoiceKinds.has(row.kind)?<InvoicePopup id={row.id} code={row.code}/>:row.kind==='ADJUSTMENT'?'—':row.code}</th>
        <td className="work-code" data-label="Thời gian">{stamp.format(new Date(row.postedAt))}</td><td data-label="Loại">{kinds[row.kind]??row.kind}</td>
        <td className="numeric" data-label="Giá trị">{formatVnd(row.amountVnd)}</td><td className="numeric" data-label="Dư nợ khách hàng">{formatVnd(row.balanceVnd)}</td></tr>)}</tbody></table></div>
      :<p className="supplier-empty">Không có giao dịch trong kỳ.</p>)}
    {!!data?.deliveryInvoices.length&&<><h3>COD theo vận đơn</h3><div className="work-inset" tabIndex={0} role="region" aria-label="COD theo vận đơn"><table className="work-table" data-cards="">
      <thead><tr><th scope="col">Mã hóa đơn</th><th scope="col">Mã vận đơn</th><th scope="col" className="numeric">COD ban đầu</th><th scope="col" className="numeric">Đã xác nhận thu</th><th scope="col" className="numeric">COD còn lại</th></tr></thead>
      <tbody>{data.deliveryInvoices.map(row=><tr key={row.invoiceId}><th scope="row" className="work-code">{canViewInvoices?<InvoicePopup id={row.invoiceId} code={row.code}/>:row.code}</th><td className="work-code" data-label="Mã vận đơn">{row.shipmentCode}</td>
        <td className="numeric" data-label="COD ban đầu">{formatVnd(row.expectedCodVnd)}</td><td className="numeric" data-label="Đã xác nhận thu">{row.verified?formatVnd(row.confirmedGrossVnd):'Chưa đối chiếu'}</td>
        <td className="numeric" data-label="COD còn lại">{row.verified?formatVnd(row.outstandingVnd):'Chưa đối chiếu'}</td></tr>)}</tbody></table></div></>}
    <p className="work-hint">Tính từ hóa đơn tại quầy và giao hàng đã ghi sổ. COD đang theo dõi là nợ nhưng không thu ở đây.</p>
    {data&&<div className="supplier-foot">
      <button type="button" className="button" disabled={BigInt(data.receivableVnd)<=0n} onClick={()=>open('collect')}><ListToolbarIcon name="money"/> Thanh toán</button>
      <button type="button" className="button secondary" onClick={()=>open('adjust')}><ListToolbarIcon name="pencil"/> Điều chỉnh</button>
      {!!data.unapplied.length&&<button type="button" className="button secondary" onClick={()=>open('allocate')}>Phân bổ khoản thu</button>}
    </div>}
    {data&&mode&&<Dialog.Root open onOpenChange={value=>{if(!value)close();}}><Dialog.Portal><Dialog.Overlay className="dialog-overlay"/>
      <Dialog.Content {...returnFocus} className="dialog-content dialog-wide supplier-editor customer-editor" aria-describedby={undefined} onInteractOutside={e=>e.preventDefault()}>
        <Dialog.Title>{titles[mode]}</Dialog.Title>
        <p className="customer-debt-now"><span>{name}</span> <span>Nợ hiện tại: <strong>{formatVnd(data.ledgerBalanceVnd)}</strong></span></p>
        <form id={formId} className="customer-form" onSubmit={e=>{e.preventDefault();if(ready&&!mutation.isPending&&!discard.confirming)mutation.mutate();}}>
          <fieldset disabled={mutation.isPending} className="customer-form-grid">
            {mode==='allocate'?<label className="field supplier-span">Phiếu thu<select required value={receipt} onChange={e=>setReceipt(e.target.value)}><option value="">Chọn phiếu</option>
                {data.unapplied.map(a=><option key={a.id} value={a.id}>{a.code} · chưa phân bổ {formatVnd(a.remainingVnd)}</option>)}</select></label>
              :<label className="field">{mode==='adjust'?'Giá trị nợ điều chỉnh':'Số tiền'}<MoneyInput className="numeric" pattern="[0-9.]+" required value={amount} placeholder="0" onValueChange={setAmount}/>
                {mode==='collect'?<small className="customers-debt-hint">Nợ còn: {formatVnd(String(BigInt(data.ledgerBalanceVnd)-number(amount)))}</small>
                  :amount&&<small className="customers-debt-hint">Chênh lệch: {formatVnd(String(number(amount)-BigInt(data.ledgerBalanceVnd)))}</small>}</label>}
            {mode==='collect'&&<label className="field">Phương thức thanh toán<select required value={account} onChange={e=>setAccount(e.target.value)}><option value="">Chọn quỹ</option>
              {funds.data?.map(a=><option key={a.id} value={a.id}>{a.kind==='CASH'?'Tiền mặt':'Chuyển khoản'} · {a.name}</option>)}</select></label>}
            {mode!=='allocate'&&<label className="field supplier-span">{mode==='adjust'?'Mô tả':'Ghi chú'}<textarea required rows={2} placeholder="Bắt buộc" maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
            {funds.isError&&<p role="alert" className="supplier-span status-error">{funds.error.message}</p>}
            {mode==='collect'&&<label className="work-choice supplier-span"><input type="checkbox" checked={manual} onChange={e=>{setManual(e.target.checked);setAllocation(e.target.checked?Object.fromEntries([...preview].filter(([,value])=>value!=='0')):{});}}/> Tự chia tiền vào từng hóa đơn</label>}
          </fieldset>
          {mode!=='adjust'&&<><div className="work-inset customer-debt-table" tabIndex={0} role="region" aria-label="Phân bổ vào hóa đơn"><table className="work-table" data-cards="">
            <thead><tr><th scope="col">Mã hóa đơn</th><th scope="col">Thời gian</th><th scope="col" className="numeric">Còn cần thu</th><th scope="col" className="numeric">Tiền thu</th></tr></thead>
            <tbody>{data.invoices.map(row=><tr key={row.invoiceId}><th scope="row" className="work-code">{row.code}</th><td className="work-code" data-label="Thời gian">{stamp.format(new Date(row.postedAt))}</td>
              <td className="numeric" data-label="Còn cần thu">{formatVnd(row.remainingVnd)}</td>
              <td className="numeric" data-label="Tiền thu">{byHand?<MoneyInput className="numeric" aria-label={'Phân bổ '+row.code} placeholder="0" disabled={mutation.isPending} value={allocation[row.invoiceId]??''}
                aria-invalid={number(allocation[row.invoiceId])>BigInt(row.remainingVnd)||undefined} onValueChange={value=>setAllocation(old=>({...old,[row.invoiceId]:value==='0'?'':value}))}/>:formatVnd(preview.get(row.invoiceId)??'0')}</td></tr>)}</tbody></table></div>
            <p className="customer-debt-left">Tiền chưa phân bổ: <strong>{formatVnd(String(left<0n?0n:left))}</strong></p></>}
          {(wrong||mutation.isError)&&<p role="alert" className="status-error">{wrong||mutation.error?.message}</p>}
        </form>
        {discard.confirming?<DiscardNotice onKeep={discard.keep} onDiscard={()=>{discard.keep();open(null);}}/>:<div className="dialog-foot">
          <button type="button" className="button secondary" disabled={mutation.isPending} onClick={close}>Bỏ qua</button>
          <button type="submit" form={formId} className="button" disabled={!ready||mutation.isPending}>{mutation.isPending?'Đang ghi…':mode==='collect'?'Tạo phiếu thu':mode==='adjust'?'Cập nhật':'Phân bổ'}</button></div>}
      </Dialog.Content></Dialog.Portal></Dialog.Root>}
  </section>;
}
