import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {MoneyInput} from '../../app/MoneyInput.js';
import { api, type paths } from '@mya/api-client';
import { useState } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { ListStepper } from '../../app/ListPagination.js';
import { supplierKeys, supplierResult, SupplierError } from './supplier-directory.js';

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

type Input = paths['/api/v1/suppliers/{id}/debt']['post']['requestBody']['content']['application/json'];
type Kind = 'RECEIPT'|'RETURN'|'PAYMENT'|'ADJUSTMENT'|'DISCOUNT'|'REFUND'|'REVERSAL';
const kinds: Record<Kind,string>={RECEIPT:'Nhập hàng',RETURN:'Trả hàng nhập',PAYMENT:'Thanh toán',ADJUSTMENT:'Điều chỉnh công nợ',DISCOUNT:'Chiết khấu thanh toán',REFUND:'Nhận tiền NCC hoàn',REVERSAL:'Đảo chứng từ'};
export function debtMoney(value:string) { return new Intl.NumberFormat('vi-VN').format(BigInt(value))+' ₫'; }

export function SupplierDebt({id,accountId}:{id:string;accountId:string}) {
  const cache=useQueryClient();
  const [kind,setKind]=useState<Kind|''>('');
  const [page,setPage]=useState(1);
  const [form,setForm]=useState<'PAYMENT'|'ADJUSTMENT'|'DISCOUNT'|'REFUND'|null>(null);
  const [amount,setAmount]=useState('');
  const [reason,setReason]=useState('');
  const [fund,setFund]=useState('');
  const [purchaseReturnId,setPurchaseReturnId]=useState('');
  const [direction,setDirection]=useState<'increase'|'decrease'>('increase');
  const [requestId,setRequestId]=useState('');
  const [voidTarget,setVoidTarget]=useState<{id:string;code:string;amountVnd:string}|null>(null);
  const [voidReason,setVoidReason]=useState('');
  const [voidRequestId,setVoidRequestId]=useState('');
  const query=useQuery({queryKey:['supplier-debt',accountId,id,kind,page],retry:false,
    queryFn:async({signal})=>supplierResult(await api.GET('/api/v1/suppliers/{id}/debt',{params:{path:{id},query:{page,...(kind?{kind}:{})}},signal}),'Không tải được công nợ.')});
  const data=query.data;
  const mutation=useMutation({mutationFn:async(body:Input)=>supplierResult(await api.POST('/api/v1/suppliers/{id}/debt',{params:{path:{id}},body}),'Không ghi được công nợ.'),
    onSuccess:()=>{setForm(null);void cache.invalidateQueries({queryKey:['supplier-debt',accountId,id]});void cache.invalidateQueries({queryKey:['supplier-finance',accountId]});void cache.invalidateQueries({queryKey:supplierKeys(accountId,true).lists});}});
  const voidMutation=useMutation({mutationFn:async(body:{operationId:string;requestId:string;reason:string;confirmed:true})=>{
    const {operationId,...payload}=body;
    return supplierResult(await api.POST('/api/v1/suppliers/{id}/debt/{operationId}/void',{params:{path:{id,operationId}},body:payload}),'Không hủy được chứng từ.');
  },onSuccess:()=>{setVoidTarget(null);void cache.invalidateQueries({queryKey:['supplier-debt',accountId,id]});void cache.invalidateQueries({queryKey:['supplier-finance',accountId]});void cache.invalidateQueries({queryKey:supplierKeys(accountId,true).lists});void cache.invalidateQueries({queryKey:['cashbook']});}});
  function open(value:NonNullable<typeof form>){
    setAmount('');setReason('');setFund('');setPurchaseReturnId('');setDirection('increase');setRequestId(crypto.randomUUID());mutation.reset();setForm(value);
  }
  if(query.isError)return <p role="alert">{query.error.message} <button type="button" onClick={()=>void query.refetch()}>Thử lại</button></p>;
  if(!data)return <p role="status">Đang tải công nợ…</p>;
  const balance=BigInt(data.debtVnd);
  const magnitude=/^[1-9][0-9]{0,17}$/u.test(amount)?BigInt(amount):0n;
  const delta=form==='REFUND'||(form==='ADJUSTMENT'&&direction==='increase')?magnitude:-magnitude;
  const canPost=magnitude>0n&&reason.trim().length>0&&(!form||!['PAYMENT','REFUND'].includes(form)||!!fund)&&
    (delta>0n||balance>0n&&-delta<=balance)&&(form!=='ADJUSTMENT'||balance>=0n)&&(form!=='REFUND'||balance<0n&&magnitude<=-balance&&data.refundSources.some(row=>row.id===purchaseReturnId&&magnitude<=BigInt(row.remainingVnd)))&&!query.isFetching;
  return <section className="supplier-state" aria-label="Sổ công nợ nhà cung cấp">
    <div className="supplier-debt-head"><dl className="work-facts supplier-debt-facts"><div data-main><dt>Nợ cần trả</dt><dd>{debtMoney(data.debtVnd)}</dd></div>
      <div><dt>Tổng mua</dt><dd>{debtMoney(data.grossVnd)}</dd></div><div><dt>Tổng mua trừ trả hàng</dt><dd>{debtMoney(data.netVnd)}</dd></div></dl>
      <select aria-label="Loại giao dịch" value={kind} onChange={e=>{setKind(e.target.value as Kind|'');setPage(1);}}><option value="">Tất cả giao dịch</option>{Object.entries(kinds).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
    <div className="work-inset" tabIndex={0} role="region" aria-label="Bảng giao dịch công nợ"><table className="work-table" data-cards><thead><tr><th>Mã phiếu</th><th>Thời gian</th><th>Loại</th><th className="numeric">Giá trị</th><th className="numeric">Nợ cần trả</th><th>Ghi chú</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
      <tbody>{data.items.map(row=><tr key={row.id}><th scope="row">{row.sourceCode}</th><td data-label="Thời gian">{date.format(new Date(row.postedAt))}</td>
        <td data-label="Loại">{kinds[row.kind]}</td><td className="numeric" data-label="Giá trị">{debtMoney(row.amountVnd)}</td><td className="numeric" data-label="Nợ cần trả">{debtMoney(row.balanceVnd)}</td><td className="work-wide" data-label="Ghi chú">{row.reason??'—'}</td><td data-label="Thao tác">{row.cancelled?'Đã hủy':row.voidable?<button type="button" className="button secondary"
          onClick={()=>{setVoidReason('');setVoidRequestId(crypto.randomUUID());voidMutation.reset();setVoidTarget({id:row.id,code:row.sourceCode,amountVnd:row.amountVnd});}}>Hủy thanh toán</button>:'—'}</td></tr>)}</tbody></table></div>
    {!data.items.length&&<p className="supplier-empty">Chưa có giao dịch phù hợp.</p>}
    {(page>1||data.hasNext)&&<ListStepper label="Phân trang công nợ" page={page} pageSize={20} pageSizes={[20]} hasNext={data.hasNext} onPage={setPage} onPageSize={() => undefined} />}
    <p className="work-hint">Chưa xác nhận số dư đầu kỳ. Số tiền trên là phát sinh đã ghi sổ, không phải số dư đã đối soát.{data.legacyUnverified&&' Có phiếu nhập cũ chưa đối soát.'}</p>
    <div className="supplier-foot">
      <button type="button" className="button" disabled={balance<=0n} onClick={()=>open('PAYMENT')}><ListToolbarIcon name="money"/> Thanh toán</button>
      <button type="button" className="button secondary" disabled={balance<0n} onClick={()=>open('ADJUSTMENT')}><ListToolbarIcon name="pencil"/> Điều chỉnh</button>
      <button type="button" className="button secondary" disabled={balance<=0n} onClick={()=>open('DISCOUNT')}>Chiết khấu thanh toán</button>
      <button type="button" className="button secondary" disabled={balance>=0n||!data.refundSources.length} onClick={()=>open('REFUND')}>Nhận tiền NCC hoàn</button>
    </div>
    <Dialog.Root open={form!==null} onOpenChange={value=>{if(!value&&!mutation.isPending)setForm(null);}}>
      <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content supplier-editor">
        <Dialog.Title>{form&&kinds[form]}</Dialog.Title><Dialog.Description>Xác nhận ghi chứng từ công nợ; không sửa phiếu nguồn.</Dialog.Description>
        <form onSubmit={e=>{e.preventDefault();if(!canPost||!form||mutation.isPending)return;
          const common={requestId,amountVnd:amount,expectedDebtVnd:data.debtVnd,reason,confirmed:true as const};
          mutation.mutate(form==='REFUND'?{...common,kind:form,accountId:fund,purchaseReturnId}:form==='PAYMENT'?{...common,kind:form,accountId:fund}:form==='ADJUSTMENT'?{...common,kind:form,direction}:{...common,kind:form});}}>
          <fieldset className="form-fields dialog-form" disabled={mutation.isPending}>
            {form==='ADJUSTMENT'&&<label className="field">Loại điều chỉnh<select value={direction} onChange={e=>setDirection(e.target.value as typeof direction)}><option value="increase">Tăng nợ</option><option value="decrease">Giảm nợ</option></select></label>}
            <label className="field">Số tiền (₫)<MoneyInput value={amount} onValueChange={setAmount} required/></label>
            {form==='REFUND'&&<label className="field">Phiếu trả tham chiếu<select required value={purchaseReturnId} onChange={e=>setPurchaseReturnId(e.target.value)}><option value="">Chọn phiếu trả</option>{data.refundSources.map(row=><option key={row.id} value={row.id}>{row.code} · {debtMoney(row.remainingVnd)}</option>)}</select></label>}
            {(form==='PAYMENT'||form==='REFUND')&&<label className="field">Quỹ thanh toán<select required value={fund} onChange={e=>setFund(e.target.value)}><option value="">Chọn quỹ</option>{data.funds.map(f=><option key={f.id} value={f.id}>{f.kind==='CASH'?'Tiền mặt':'Chuyển khoản'} · {f.name}</option>)}</select></label>}
            <label className="field">Lý do / ghi chú<textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={500} required/></label>
            <p>Nợ trước: {debtMoney(data.debtVnd)} · Nợ sau dự kiến: {debtMoney((balance+delta).toString())}</p>
            {mutation.isError&&<p role="alert">{mutation.error.message} <button type="button" onClick={()=>{if(mutation.error instanceof SupplierError && mutation.error.code==='SUPPLIER_DEBT_CHANGED')setRequestId(crypto.randomUUID());mutation.reset();void query.refetch();}}>Tải lại số dư</button></p>}
          </fieldset>
          <div className="dialog-foot"><button type="button" className="button secondary" disabled={mutation.isPending} onClick={()=>setForm(null)}>Bỏ qua</button><button type="submit" className="button" disabled={!canPost||mutation.isPending}>{mutation.isPending?'Đang ghi…':'Xác nhận'}</button></div>
        </form>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
    <Dialog.Root open={voidTarget!==null} onOpenChange={open=>{if(!open&&!voidMutation.isPending)setVoidTarget(null);}}>
      <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content supplier-editor">
        <Dialog.Title>Hủy chứng từ trả nợ</Dialog.Title><Dialog.Description>Khoản nợ được cộng lại như trước khi trả. Chứng từ gốc vẫn giữ trong sổ.</Dialog.Description>
        {voidTarget&&<form className="form-fields dialog-form" onSubmit={e=>{e.preventDefault();if(voidReason.trim()&&!voidMutation.isPending)voidMutation.mutate({operationId:voidTarget.id,requestId:voidRequestId,reason:voidReason,confirmed:true});}}>
          <p>{voidTarget.code} · Khôi phục nợ {debtMoney((-BigInt(voidTarget.amountVnd)).toString())}</p>
          <label className="field">Lý do hủy<textarea required maxLength={500} value={voidReason} disabled={voidMutation.isPending} onChange={e=>setVoidReason(e.target.value)}/></label>
          {voidMutation.error&&<p role="alert">{voidMutation.error.message}</p>}
          <div className="dialog-foot"><button type="button" className="button secondary" disabled={voidMutation.isPending} onClick={()=>setVoidTarget(null)}>Bỏ qua</button><button type="submit" className="button danger" disabled={!voidReason.trim()||voidMutation.isPending}>{voidMutation.isPending?'Đang hủy…':'Xác nhận hủy'}</button></div>
        </form>}
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </section>;
}
