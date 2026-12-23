import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type paths } from '@mya/api-client';
import { useState } from 'react';
import { supplierResult, SupplierError } from './supplier-directory.js';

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
    onSuccess:()=>{setForm(null);void cache.invalidateQueries({queryKey:['supplier-debt',accountId,id]});void cache.invalidateQueries({queryKey:['supplier-finance',accountId]});}});
  const voidMutation=useMutation({mutationFn:async(body:{operationId:string;requestId:string;reason:string;confirmed:true})=>{
    const {operationId,...payload}=body;
    return supplierResult(await api.POST('/api/v1/suppliers/{id}/debt/{operationId}/void',{params:{path:{id,operationId}},body:payload}),'Không hủy được chứng từ.');
  },onSuccess:()=>{setVoidTarget(null);void cache.invalidateQueries({queryKey:['supplier-debt',accountId,id]});void cache.invalidateQueries({queryKey:['supplier-finance',accountId]});void cache.invalidateQueries({queryKey:['cashbook']});}});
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
    <p><strong>Nợ ghi nhận: {debtMoney(data.debtVnd)}</strong> · Tổng mua: {debtMoney(data.grossVnd)} · Mua ròng: {debtMoney(data.netVnd)}</p>
    <p>Chưa xác nhận số dư đầu kỳ. Số tiền trên là phát sinh đã ghi sổ, không phải số dư đã đối soát.{data.legacyUnverified&&' Có phiếu nhập cũ chưa đối soát.'}</p>
    <div className="supplier-actions">
      <label>Loại giao dịch<select value={kind} onChange={e=>{setKind(e.target.value as Kind|'');setPage(1);}}><option value="">Tất cả giao dịch</option>{Object.entries(kinds).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <button type="button" className="button secondary" disabled={balance<=0n} onClick={()=>open('PAYMENT')}>Thanh toán</button>
      <button type="button" className="button secondary" disabled={balance<0n} onClick={()=>open('ADJUSTMENT')}>Điều chỉnh</button>
      <button type="button" className="button secondary" disabled={balance<=0n} onClick={()=>open('DISCOUNT')}>Chiết khấu thanh toán</button>
      <button type="button" className="button secondary" disabled={balance>=0n||!data.refundSources.length} onClick={()=>open('REFUND')}>Nhận tiền NCC hoàn</button>
    </div>
    <div className="supplier-table-scroll"><table className="work-table"><thead><tr><th>Mã phiếu</th><th>Thời gian</th><th>Loại</th><th className="numeric">Giá trị</th><th className="numeric">Nợ sau</th><th>Ghi chú</th><th>Thao tác</th></tr></thead>
      <tbody>{data.items.map(row=><tr key={row.id}><th scope="row">{row.sourceCode}</th><td>{new Date(row.postedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</td>
        <td>{kinds[row.kind]}</td><td className="numeric">{debtMoney(row.amountVnd)}</td><td className="numeric">{debtMoney(row.balanceVnd)}</td><td>{row.reason??'—'}</td><td>{row.cancelled?'Đã hủy':row.voidable?<button type="button" className="button secondary"
          onClick={()=>{setVoidReason('');setVoidRequestId(crypto.randomUUID());voidMutation.reset();setVoidTarget({id:row.id,code:row.sourceCode,amountVnd:row.amountVnd});}}>Hủy thanh toán</button>:'—'}</td></tr>)}</tbody></table></div>
    {!data.items.length&&<p>Chưa có giao dịch phù hợp.</p>}
    <div className="supplier-actions"><button type="button" className="button secondary" disabled={page===1} onClick={()=>setPage(page-1)}>Trang trước</button><span>Trang {page}</span><button type="button" className="button secondary" disabled={!data.hasNext} onClick={()=>setPage(page+1)}>Trang sau</button></div>
    <Dialog.Root open={form!==null} onOpenChange={value=>{if(!value&&!mutation.isPending)setForm(null);}}>
      <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content supplier-editor">
        <Dialog.Title>{form&&kinds[form]}</Dialog.Title><Dialog.Description>Xác nhận ghi chứng từ công nợ; không sửa phiếu nguồn.</Dialog.Description>
        <form onSubmit={e=>{e.preventDefault();if(!canPost||!form||mutation.isPending)return;
          const common={requestId,amountVnd:amount,expectedDebtVnd:data.debtVnd,reason,confirmed:true as const};
          mutation.mutate(form==='REFUND'?{...common,kind:form,accountId:fund,purchaseReturnId}:form==='PAYMENT'?{...common,kind:form,accountId:fund}:form==='ADJUSTMENT'?{...common,kind:form,direction}:{...common,kind:form});}}>
          <fieldset className="form-fields dialog-form" disabled={mutation.isPending}>
            {form==='ADJUSTMENT'&&<label>Loại điều chỉnh<select value={direction} onChange={e=>setDirection(e.target.value as typeof direction)}><option value="increase">Tăng nợ</option><option value="decrease">Giảm nợ</option></select></label>}
            <label>Số tiền (₫)<input inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)} maxLength={18} required/></label>
            {form==='REFUND'&&<label>Phiếu trả tham chiếu<select required value={purchaseReturnId} onChange={e=>setPurchaseReturnId(e.target.value)}><option value="">Chọn phiếu trả</option>{data.refundSources.map(row=><option key={row.id} value={row.id}>{row.code} · {debtMoney(row.remainingVnd)}</option>)}</select></label>}
            {(form==='PAYMENT'||form==='REFUND')&&<label>Quỹ thanh toán<select required value={fund} onChange={e=>setFund(e.target.value)}><option value="">Chọn quỹ</option>{data.funds.map(f=><option key={f.id} value={f.id}>{f.kind==='CASH'?'Tiền mặt':'Chuyển khoản'} · {f.name}</option>)}</select></label>}
            <label>Lý do / ghi chú<textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={500} required/></label>
            <p>Nợ trước: {debtMoney(data.debtVnd)} · Nợ sau dự kiến: {debtMoney((balance+delta).toString())}</p>
            {mutation.isError&&<p role="alert">{mutation.error.message} <button type="button" onClick={()=>{if(mutation.error instanceof SupplierError && mutation.error.code==='SUPPLIER_DEBT_CHANGED')setRequestId(crypto.randomUUID());mutation.reset();void query.refetch();}}>Tải lại số dư</button></p>}
          </fieldset>
          <div className="supplier-actions"><button type="button" className="button secondary" disabled={mutation.isPending} onClick={()=>setForm(null)}>Bỏ qua</button><button type="submit" className="button" disabled={!canPost||mutation.isPending}>{mutation.isPending?'Đang ghi…':'Xác nhận'}</button></div>
        </form>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
    <Dialog.Root open={voidTarget!==null} onOpenChange={open=>{if(!open&&!voidMutation.isPending)setVoidTarget(null);}}>
      <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content supplier-editor">
        <Dialog.Title>Hủy chứng từ trả nợ</Dialog.Title><Dialog.Description>Ghi bút toán đảo và khôi phục nợ; không xóa chứng từ gốc.</Dialog.Description>
        {voidTarget&&<form className="form-fields dialog-form" onSubmit={e=>{e.preventDefault();if(voidReason.trim()&&!voidMutation.isPending)voidMutation.mutate({operationId:voidTarget.id,requestId:voidRequestId,reason:voidReason,confirmed:true});}}>
          <p>{voidTarget.code} · Khôi phục nợ {debtMoney((-BigInt(voidTarget.amountVnd)).toString())}</p>
          <label>Lý do hủy<textarea required maxLength={500} value={voidReason} disabled={voidMutation.isPending} onChange={e=>setVoidReason(e.target.value)}/></label>
          {voidMutation.error&&<p role="alert">{voidMutation.error.message}</p>}
          <div className="supplier-actions"><button type="button" className="button secondary" disabled={voidMutation.isPending} onClick={()=>setVoidTarget(null)}>Bỏ qua</button><button type="submit" className="button" disabled={!voidReason.trim()||voidMutation.isPending}>{voidMutation.isPending?'Đang hủy…':'Xác nhận hủy'}</button></div>
        </form>}
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </section>;
}
