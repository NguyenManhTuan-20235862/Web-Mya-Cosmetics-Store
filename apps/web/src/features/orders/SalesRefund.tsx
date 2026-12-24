import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {ReturnActionError,useReturnAction} from './return-action-error.js';
import {MoneyInput} from '../../app/MoneyInput.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

type Input=paths['/api/v1/sales-returns/{id}/refunds']['post']['requestBody']['content']['application/json'];
export function SalesRefund({id}:{id:string}) {
  const [receiptId,select]=useState('');
  const [accountId,setAccountId]=useState('');
  const [amountVnd,setAmount]=useState('');
  const [reason,setReason]=useState('');
  const [confirmed,confirm]=useState(false);
  const client=useQueryClient();
  const options=useQuery({queryKey:['sales-refund-options',id],retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/{id}/refund-options',{signal,params:{path:{id}}});
    if(!r.data) throw Error(r.error?.detail??'Không kiểm tra được nguồn hoàn tiền.');
    return r.data;
  }});
  const selected=options.data?.receipts.find(r=>r.receiptId===receiptId);
  const ready=!!selected&&!!accountId&&/^[1-9][0-9]{0,17}$/u.test(amountVnd)&&BigInt(amountVnd)<=BigInt(selected.maxVnd)&&!!reason.trim()&&confirmed;
  const post=useReturnAction(['pending-refund',id],async (body:Input)=>{
    const r=await api.POST('/api/v1/sales-returns/{id}/refunds',{params:{path:{id}},body});
    if(!r.data) throw new ReturnActionError(r.error?.detail??'Không ghi nhận được khoản đã hoàn.',r.response.status>=500||[401,403,408,429].includes(r.response.status));
    return r.data;
  },async ()=>{
    select('');setAccountId('');setAmount('');setReason('');confirm(false);
    await Promise.all([client.invalidateQueries({queryKey:['sales-refund-options',id]}),
      client.invalidateQueries({queryKey:['sales-return',id]}),client.invalidateQueries({queryKey:['sales-returns']}),
      client.invalidateQueries({queryKey:['cashbook']}),client.invalidateQueries({queryKey:['print-snapshot']})]);
  });
  if(post.attempt)return <section className="work-section" aria-label="Xác nhận khoản đã hoàn">
    <p role="alert">{post.isPending?'Đang kiểm tra khoản hoàn…':'Chưa xác minh kết quả. Không ghi khoản hoàn mới.'} {formatVnd(post.attempt.amountVnd)}</p>
    <div><button type="button" className="button" disabled={post.isPending} onClick={()=>post.submit(post.attempt!)}>Kiểm tra lại khoản hoàn</button></div>
  </section>;
  if(options.isPending) return <p role="status">Đang đối chiếu khoản hoàn…</p>;
  if(options.error||!options.data) return <p role="alert">{options.error?.message??'Không xác định được khoản hoàn.'}</p>;
  return <section className="work-section" aria-label="Xác nhận khoản đã hoàn">
    <dl className="work-facts">
      <div><dt>Giảm nợ</dt><dd>{formatVnd(options.data.debtOffsetVnd)}</dd></div>
      <div><dt>Đã hoàn</dt><dd>{formatVnd(options.data.paidRefundVnd)}</dd></div>
      <div><dt>Còn phải hoàn</dt><dd><strong>{formatVnd(options.data.remainingVnd)}</strong></dd></div>
    </dl>
    {!!options.data.receipts.length&&<form className="work-form" onSubmit={e=>{e.preventDefault();if(ready&&!post.isPending) post.submit({
      requestId:crypto.randomUUID(),receiptId,accountId,amountVnd,reason:reason.trim(),confirmedDisbursed:true,
    });}}>
      <fieldset disabled={post.isPending}><legend>Ghi khoản đã hoàn thực tế</legend><div className="work-fields">
        <label className="field">Phiếu thu nguồn<select required value={receiptId} onChange={e=>{select(e.target.value);confirm(false);}}>
          <option value="">Chọn phiếu thu</option>{options.data.receipts.map(p=><option key={p.receiptId} value={p.receiptId}>
            {p.receiptCode} · {p.method==='CASH'?'Tiền mặt':'Chuyển khoản'} · Tối đa {formatVnd(p.maxVnd)}</option>)}</select></label>
        <label className="field">Quỹ thực chi<select required value={accountId} onChange={e=>{setAccountId(e.target.value);confirm(false);}}>
          <option value="">Chọn quỹ thực chi</option>{options.data.funds.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <label className="field">Số tiền đã hoàn (VND)<MoneyInput required value={amountVnd}
          onValueChange={v=>{setAmount(v);confirm(false);}}/></label>
        <label className="field">Lý do hoàn<input required maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label></div>
        <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Đã trả tiền thực tế qua quỹ được chọn</label>
      </fieldset>
      <div><button className="button" type="submit" disabled={!ready||post.isPending}>Ghi phiếu chi</button></div>
    </form>}
    {post.error&&<p role="alert">{post.error.message}</p>}
    {post.data&&<p role="status">Đã ghi phiếu chi {post.data.code}.</p>}
  </section>;
}
