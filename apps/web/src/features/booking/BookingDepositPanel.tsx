import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';
import { formatVnd,useCashbookRequest } from '../cashbook/cashbook-request.js';
import {BookingTender,cashDifference} from './BookingTender.js';
import type {FulfillmentLine} from './BookingFulfillment.js';
import { BookingCashTest } from './BookingCashTest.js';

const depositStamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});

type Mode='receive'|'refund'|'cancel-refund'|'cancel-keep';
export function BookingDepositPanel({id,version,code,gross,warehouses,disabled,allowActions=true,allowCounter=true,lines=[],onSuccess,onChanged}:{
  id:string;version:number | undefined;code:string;gross:bigint;warehouses:{id:string;name:string}[];disabled:boolean;allowActions?:boolean;allowCounter?:boolean;lines?:FulfillmentLine[];
  onSuccess:(code:string)=>Promise<void>;onChanged:()=>Promise<unknown>;
}) {
  const cache=useQueryClient(),request=useCashbookRequest();
  const [pickedMode,setMode]=useState<Mode>('receive'),[fund,setFund]=useState(''),[receipt,setReceipt]=useState('');
  const [amount,setAmount]=useState(''),[given,setGiven]=useState(''),[note,setNote]=useState(''),[confirmed,setConfirmed]=useState(false);
  const [result,setResult]=useState('');
  const info=useQuery({queryKey:['booking-deposit',id],queryFn:async()=>{
    const reply=await api.GET('/api/v1/bookings/{id}/deposits',{params:{path:{id}}});
    if(!reply.data)throw new Error(reply.error?.detail??'Không đọc được cọc.');
    return reply.data;
  }});
  const mode=info.data?.canPost?pickedMode:'refund';
  const mutation=useMutation({mutationFn:async()=>{
    const expectedVersion=info.data!.version;
    const requestId=request.issue({id,mode,fund,receipt,amount,note,expectedVersion});
    const base={requestId,expectedVersion,note,confirmed:true as const};
    const path={id};
    const reply=mode==='receive'
      ? await api.POST('/api/v1/bookings/{id}/deposits',{params:{path},body:{...base,accountId:fund,amountVnd:amount}})
      : mode==='refund'
        ? await api.POST('/api/v1/bookings/{id}/deposits/{receiptId}/refund',{params:{path:{id,receiptId:receipt}},body:{...base,amountVnd:amount}})
        : await api.POST('/api/v1/bookings/{id}/deposits/cancel-booking',{params:{path},body:{...base,disposition:mode==='cancel-refund'?'refund':'keep'}});
    if(!reply.data)throw new Error(reply.error?.detail??'Không lưu được thao tác cọc.');
    return 'entries' in reply.data?'Đã hủy phiếu đặt.':'Đã ghi '+reply.data.code;
  },onSuccess:async message=>{
    request.finish();setResult(message);setConfirmed(false);setAmount('');setGiven('');setNote('');
    await Promise.all([cache.invalidateQueries({queryKey:['booking-deposit',id]}),
      cache.invalidateQueries({queryKey:['cashbook']}),cache.invalidateQueries({queryKey:['print-snapshot','BOOKING',id]}),onChanged()]);
  }});
  if(info.isPending)return <p role="status">Đang tải tiền cọc…</p>;
  if(!info.data || info.isError || info.data.version !== version) {
    return <>
      <p role="alert">{info.error?.message ?? 'Phiếu đặt và tiền cọc khác phiên bản. Hãy tải lại trước khi tiếp tục.'}</p>
      <button type="button" className="button secondary" disabled={disabled || info.isFetching || mutation.isPending}
        onClick={() => Promise.all([info.refetch(), onChanged()])}>Tải lại phiếu và tiền cọc</button>
    </>;
  }
  const history=info.data.history??[];
  if(!allowActions&&!history.length)return null;
  const deposit=BigInt(info.data.availableVnd);
  const remaining=gross-deposit;
  const hasDeposit=deposit>0n;
  const receiveAmount=/^[1-9][0-9]{0,17}$/u.test(amount)?BigInt(amount):null;
  const canReceive=receiveAmount!==null&&receiveAmount<=remaining&&cashDifference(receiveAmount,given)?.shortfall===0n;
  return <>
    <details className="work-fold booking-process"><summary>Tiền cọc · {formatVnd(info.data.availableVnd)} còn lại</summary>
      {info.data.receipts.length>0 && <ul>{info.data.receipts.map(r=><li key={r.id}>{r.code} · {r.accountName}: {formatVnd(r.amountVnd)} (còn {formatVnd(r.availableVnd)})</li>)}</ul>}
      {history.length>0&&<div className="work-inset" role="region" aria-label="Lịch sử cọc" tabIndex={0}>
        <table className="work-table" data-cards aria-label="Lịch sử cọc"><thead><tr>
          {['Mã phiếu','Thời gian','Người tạo','Phương thức','Quỹ','Loại','Trạng thái','Số tiền'].map(label=><th scope="col" key={label} className={label==='Số tiền'?'numeric':undefined}>{label}</th>)}
        </tr></thead><tbody>{history.map(row=><tr key={row.id}>
          <td className="work-code" data-label="Mã phiếu">{row.code}</td>
          <td data-label="Thời gian">{depositStamp.format(new Date(row.postedAt))}</td>
          <td data-label="Người tạo" className="work-text">{row.creatorName}</td>
          <td data-label="Phương thức">{row.method==='CASH'?'Tiền mặt':'Chuyển khoản'}</td>
          <td data-label="Quỹ" className="work-text">{row.accountName}</td>
          <td data-label="Loại">{row.kind==='DEPOSIT'?'Thu cọc':'Hoàn cọc'}</td>
          <td data-label="Trạng thái">{row.status==='POSTED'?'Đã ghi sổ':'Đã hủy'}</td>
          <td data-label="Số tiền" className="numeric work-aside">{formatVnd(row.amountVnd)}</td>
        </tr>)}</tbody></table>
      </div>}
      {allowActions && (info.data.canPost||info.data.canRefund) && <form className="work-form" onSubmit={e=>{e.preventDefault();if(confirmed&&!mutation.isPending&&!disabled&&(mode!=='receive'||canReceive))mutation.mutate();}}>
        <fieldset disabled={mutation.isPending||disabled} className="work-fields">
          <label className="field">Xử lý cọc<select value={mode} onChange={e=>{setMode(e.target.value as Mode);setGiven('');setConfirmed(false);}}>
            {info.data.canPost&&<option value="receive">Nhận cọc tiền mặt</option>}
            {hasDeposit && <><option value="refund">Hoàn một khoản cọc</option>
              {info.data.canPost&&<><option value="cancel-refund">Hủy phiếu và hoàn toàn bộ cọc</option>
              <option value="cancel-keep">Hủy phiếu và giữ cọc có lý do</option></>}</>}
          </select></label>
          {mode==='receive' && <label className="field">Quỹ nhận tiền cọc<select required value={fund} onChange={e=>{setFund(e.target.value);setConfirmed(false);}}>
            <option value="">Chọn quỹ tiền mặt</option>{info.data.funds.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
          </select></label>}
          {mode==='refund' && <label className="field">Phiếu thu cọc<select required value={receipt} onChange={e=>{setReceipt(e.target.value);setConfirmed(false);}}>
            <option value="">Chọn phiếu thu</option>{info.data.receipts.filter(r=>BigInt(r.availableVnd)>0n).map(r=><option key={r.id} value={r.id}>{r.code}</option>)}
          </select></label>}
          {(mode==='receive'||mode==='refund') && <label className="field">Số tiền cọc (₫)<MoneyInput required pattern="[1-9][0-9.]*" value={amount}
            onValueChange={v=>{setAmount(v);setConfirmed(false);}}/></label>}
          {mode==='receive'&&<><BookingTender due={receiveAmount} given={given} disabled={mutation.isPending||disabled}
            onChange={v=>{setGiven(v);setConfirmed(false);}}/>
            {receiveAmount!==null&&receiveAmount>remaining&&<p role="alert">Số tiền cọc vượt số còn phải thu.</p>}
          </>}
          <label className="field work-wide">Lý do hoặc diễn giải<textarea required maxLength={500} value={note}
            onChange={e=>{setNote(e.target.value);setConfirmed(false);}}/></label>
          <label className="work-choice work-wide"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> {mode==='receive'?'Xác nhận đã nhận đủ tiền cọc':mode==='refund'?'Xác nhận đã hoàn tiền cọc cho khách':mode==='cancel-refund'?'Xác nhận hủy phiếu và đã hoàn hết cọc':'Xác nhận hủy phiếu và giữ lại tiền cọc'}</label>
          <button type="submit" className="button booking-submit" disabled={!confirmed||(mode==='receive'&&!canReceive)}>{mode==='receive'?'Ghi nhận cọc':mode==='refund'?'Ghi hoàn cọc':'Hủy phiếu đặt'}</button>
        </fieldset>
      </form>}
      {result && <p role="status">{result}</p>}
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
    </details>
    {allowActions && allowCounter && info.data.canPost && remaining>=0n && warehouses.length>0 && <BookingCashTest key={version} bookingId={id} version={version}
      code={code} warehouses={warehouses} disabled={disabled||mutation.isPending} amount={remaining} appliedDeposit={deposit} lines={lines}
      onSuccess={async invoice=>{await cache.invalidateQueries({queryKey:['cashbook']});await onSuccess(invoice);}}/>}
  </>;
}
