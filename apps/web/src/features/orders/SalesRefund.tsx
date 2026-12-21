import {useRef,useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {ReturnActionError} from './return-action-error.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

export function SalesRefund({id}:{id:string}) {
  const [receiptId,select]=useState('');
  const [amountVnd,setAmount]=useState('');
  const [reason,setReason]=useState('');
  const [confirmed,confirm]=useState(false);
  const request=useRef<{key:string;signature:string}|null>(null);
  const client=useQueryClient();
  const [uncertain,setUncertain]=useState(false);
  const options=useQuery({queryKey:['sales-refund-options',id],retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/{id}/refund-options',{signal,params:{path:{id}}});
    if(!r.data) throw Error(r.error?.detail??'Không kiểm tra được nguồn hoàn tiền.');
    return r.data;
  }});
  const selected=options.data?.receipts.find(r=>r.receiptId===receiptId);
  const ready=!!selected&&/^[1-9][0-9]{0,17}$/u.test(amountVnd)&&BigInt(amountVnd)<=BigInt(selected.maxVnd)&&!!reason.trim()&&confirmed;
  const post=useMutation({mutationFn:async ()=>{
    const body={receiptId,amountVnd,reason:reason.trim(),confirmedDisbursed:true as const};
    const signature=JSON.stringify([id,body]);
    if(request.current?.signature!==signature) request.current={signature,key:crypto.randomUUID()};
    const r=await api.POST('/api/v1/sales-returns/{id}/refunds',{params:{path:{id}},body:{...body,requestId:request.current.key}});
    if(!r.data) throw new ReturnActionError(r.error?.detail??'Không ghi nhận được khoản đã hoàn.',r.response.status>=500);
    return r.data;
  },onError:e=>setUncertain(!(e instanceof ReturnActionError)||e.uncertain),onSuccess:async ()=>{
    setUncertain(false);select('');setAmount('');setReason('');confirm(false);request.current=null;
    await Promise.all([client.invalidateQueries({queryKey:['sales-refund-options',id]}),
      client.invalidateQueries({queryKey:['sales-return',id]}),client.invalidateQueries({queryKey:['sales-returns']}),
      client.invalidateQueries({queryKey:['cashbook-vouchers']})]);
  }});
  if(options.isPending) return <p role="status">Đang đối chiếu khoản hoàn…</p>;
  if(options.error||!options.data) return <p role="alert">{options.error?.message??'Không xác định được khoản hoàn.'}</p>;
  return <section aria-label="Xác nhận khoản đã hoàn">
    <p>Giảm nợ: {formatVnd(options.data.debtOffsetVnd)} · Đã hoàn: {formatVnd(options.data.paidRefundVnd)} · Còn phải hoàn: {formatVnd(options.data.remainingVnd)}</p>
    {!!options.data.receipts.length&&<form className="form-fields" onSubmit={e=>{e.preventDefault();if(ready&&!post.isPending) post.mutate();}}>
      <fieldset disabled={uncertain||post.isPending}><legend>Ghi khoản đã hoàn thực tế</legend>
        <label className="field">Phiếu thu nguồn<select required value={receiptId} onChange={e=>{select(e.target.value);confirm(false);}}>
          <option value="">Chọn phiếu thu</option>{options.data.receipts.map(p=><option key={p.receiptId} value={p.receiptId}>
            {p.receiptCode} · {p.method==='CASH'?'Tiền mặt':'Chuyển khoản'} · Tối đa {formatVnd(p.maxVnd)}</option>)}</select></label>
        <label className="field">Số tiền đã hoàn (VND)<input required inputMode="numeric" maxLength={18} value={amountVnd}
          onChange={e=>{setAmount(e.target.value);confirm(false);}}/></label>
        <label className="field">Lý do hoàn<input required maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label>
        <label><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Đã trả tiền thực tế qua quỹ của phiếu thu gốc</label>{' '}
      </fieldset>
      <button className="button" type="submit" disabled={!ready||post.isPending}>{uncertain?'Kiểm tra lại khoản hoàn':'Ghi phiếu chi'}</button>
    </form>}
    {post.error&&<p role="alert">{uncertain?'Chưa xác minh kết quả. Gửi lại cùng giao dịch, không ghi khoản hoàn mới.':post.error.message}</p>}
    {post.data&&<p role="status">Đã ghi phiếu chi {post.data.code}.</p>}
  </section>;
}
