import { Link } from 'react-router';
import { useMutation,useQueryClient } from '@tanstack/react-query';
import { useEffect,useId,useRef,useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { DiscardNotice,useDraftDismiss } from '../attributes/catalog-form.js';
import type {CashCategory} from './CashCategories.js';
import { api } from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';
import { useCashbookRequest } from './cashbook-request.js';
import { PrintSnapshotLinks } from '../common-files/PrintSnapshotLinks.js';
import {OtherPartyPicker} from './OtherPartyPicker.js';

type Fund={id:string;name:string};
export function CashbookMovementForm({funds,categories}:{funds:Fund[];categories:CashCategory[]}) {
  const cache=useQueryClient(),request=useCashbookRequest();
  const [kind,setKind]=useState<'receipt'|'expense'|'transfer'>('receipt');
  const [categoryId,setCategory]=useState(''),[accounted,setAccounted]=useState(false);
  const [from,setFrom]=useState(''),[to,setTo]=useState(''),[amount,setAmount]=useState(''),[note,setNote]=useState('');
  const [person,setPerson]=useState(''),[partyId,setPartyId]=useState<string>(),[confirmed,setConfirmed]=useState(false),[saved,setSaved]=useState('');
  const [open,setOpen]=useState(false);
  const [savedPrint,setSavedPrint]=useState<{id:string;kind:'CASH_RECEIPT'|'CASH_PAYMENT'}>();
  const sending=useRef(false),printTab=useRef<Window|null>(null);
  // Close only a tab still waiting for the PDF, not one already displaying it.
  useEffect(()=>()=>{printTab.current?.close();},[]);
  function finishPrint(href:string|null) {
    const tab=printTab.current;printTab.current=null;
    try {
      if(tab&&!tab.closed) {
        if(href)tab.location.href=new URL(href,window.location.origin).href;
        else tab.close();
      }
    } catch {
      // The saved voucher and its explicit PDF link remain available even if the tab cannot navigate.
    }
  }
  const dismiss=useDraftDismiss();
  const hint=useId();
  const transfer=kind==='transfer';
  const capital=categoryId==='CAPITAL_IN'||categoryId==='CAPITAL_OUT';
  const toFund=to===from?'':to;
  const dirty=!!(categoryId||from||to||amount||note||person);
  const missing=[!transfer&&!categoryId&&'loại thu chi',!from&&(transfer?'quỹ chuyển đi':'quỹ'),transfer&&!toFund&&'quỹ nhận',!transfer&&!person.trim()&&'người nộp/nhận',
    !/^[1-9]\d*$/u.test(amount)&&'số tiền',!note.trim()&&'diễn giải',!confirmed&&'ô xác nhận'].filter(Boolean);
  function close() {
    dismiss.reset();setOpen(false);
    setKind('receipt');setCategory('');setAccounted(false);setFrom('');setTo('');setAmount('');setNote('');setPerson('');setPartyId(undefined);setConfirmed(false);
  }
  const mutation=useMutation({mutationFn:async(print:boolean)=>{
    const body={amountVnd:amount,note,confirmed:true as const};
    const requestId=request.issue({kind,from,to,amount,note,person,partyId,categoryId,accounted});
    const reply=kind==='transfer'
      ? await api.POST('/api/v1/cashbook/transfers',{body:{...body,requestId,fromAccountId:from,toAccountId:to}})
      : await api.POST('/api/v1/cashbook/vouchers',{body:{...body,requestId,accountId:from,direction:kind,...(partyId?{otherPartyId:partyId}:{counterparty:person}),categoryId,accounted}});
    if(!reply.data)throw new Error(reply.error?.detail??'Không ghi được phiếu.');
    return 'entries' in reply.data?{code:reply.data.entries.map(e=>e.code).join(', ')}:
      {code:reply.data.code,...(print&&{document:{id:reply.data.id,kind:kind==='receipt'?'CASH_RECEIPT' as const:'CASH_PAYMENT' as const}})};
  },onSuccess:async result=>{
    request.finish();setSaved('Đã ghi '+result.code);setSavedPrint(result.document);close();
    await cache.invalidateQueries({queryKey:['cashbook']});
  },onError:()=>finishPrint(null),onSettled:()=>{sending.current=false;}});
  function submit(print:boolean) {
    if(missing.length||sending.current||mutation.isPending||dismiss.confirming)return;
    sending.current=true;
    if(print&&!transfer) {
      // Open under the click gesture (a delayed window.open would be blocked).
      // A blocked or closed tab does not affect the posting or its PDF link.
      try {
        const tab=window.open('','_blank');
        printTab.current=tab;
        if(tab) {
          tab.opener=null;
          tab.document.title='Bản in phiếu';
          if(tab.document.body)tab.document.body.textContent='Đang chuẩn bị bản in. Có thể đóng tab này mà không hủy phiếu.';
        }
      } catch {
        finishPrint(null);
      }
    }
    mutation.mutate(print&&!transfer);
  }
  if(!funds.length)return <p className="cash-tools-empty">Chưa có quỹ đang hoạt động. <Link className="text-link" to="/settings/cashbook">Thiết lập quỹ</Link> trước khi ghi phiếu.</p>;
  return <Dialog.Root open={open} onOpenChange={next=>{
    if(sending.current||mutation.isPending)return;
    if(next){finishPrint(null);setSavedPrint(undefined);setSaved('');mutation.reset();setOpen(true);}else dismiss.request(dirty,close);
  }}>
    <Dialog.Trigger asChild><button type="button" className="button">Ghi thu, chi hoặc chuyển quỹ</button></Dialog.Trigger>
    {saved&&<p role="status">{saved}</p>}
    {savedPrint&&<PrintSnapshotLinks kind={savedPrint.kind} id={savedPrint.id} label="Bản in phiếu vừa lưu" onA4Href={finishPrint}/>}
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content dialog-wide">
      <Dialog.Title>Ghi thu, chi hoặc chuyển quỹ</Dialog.Title>
      <Dialog.Description>Chỉ ghi khoản tiền đã thực sự thu, chi hoặc chuyển.</Dialog.Description>
      <form className="work-form" aria-busy={mutation.isPending} onSubmit={e=>{e.preventDefault();submit(false);}}>
        <fieldset disabled={mutation.isPending||dismiss.confirming}><div className="work-fields">
          <label className="field">Thao tác <select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setCategory('');setAccounted(false);setConfirmed(false);}}>
            <option value="receipt">Phiếu thu</option><option value="expense">Phiếu chi</option><option value="transfer">Chuyển quỹ</option>
          </select></label>
          {!transfer&&<label className="field">Loại thu chi<select required value={categoryId} onChange={e=>{setCategory(e.target.value);setAccounted(categories.find(c=>c.id===e.target.value)?.accounted??false);setConfirmed(false);}}><option value="">Chọn loại</option>{categories.filter(c=>c.active&&c.manual&&c.direction===kind).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
          <label className="field">{transfer?'Quỹ chuyển đi':'Quỹ'}
            <select required value={from} onChange={e=>{setFrom(e.target.value);setConfirmed(false);}}>
              <option value="">Chọn quỹ</option>{funds.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
            </select></label>
          {transfer?<label className="field">Quỹ nhận <select required value={toFund} onChange={e=>{setTo(e.target.value);setConfirmed(false);}}>
            <option value="">Chọn quỹ nhận</option>{funds.filter(f=>f.id!==from).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
          </select></label>:<label className="field">Người nộp/nhận<input required maxLength={150} value={person}
            onChange={e=>{setPerson(e.target.value);setPartyId(undefined);setConfirmed(false);}}/></label>}
          {!transfer&&<div className="work-wide"><OtherPartyPicker name={person} onChoose={party=>{setPerson(party.name);setPartyId(party.id);setConfirmed(false);}}/>{partyId&&<p className="work-hint">Đã chọn danh bạ · {partyId.slice(0,8)}</p>}</div>}
          {!transfer&&<label className="field">Hạch toán KQKD<select disabled={!categoryId||capital} value={String(accounted)} onChange={e=>{setAccounted(e.target.value==='true');setConfirmed(false);}}><option value="true">Có</option><option value="false">Không</option></select></label>}
          <label className="field">Số tiền (₫)<MoneyInput pattern="[1-9][0-9.]*" required value={amount}
            onValueChange={v=>{setAmount(v);setConfirmed(false);}}/></label>
          <label className="field work-wide">Diễn giải<textarea required maxLength={500} value={note} onChange={e=>{setNote(e.target.value);setConfirmed(false);}}/></label></div>
          <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Xác nhận khoản tiền đã thực hiện</label>
        </fieldset>
        <div className="dialog-foot">
          {mutation.error&&<p role="alert" className="status-error">{mutation.error.message}</p>}
          <p className="work-hint dialog-foot-note" id={hint}>{missing.length>0&&'Còn thiếu: '+missing.join(', ')+'.'}</p>
          <Dialog.Close asChild><button type="button" className="button secondary" disabled={mutation.isPending}>Bỏ qua</button></Dialog.Close>
          {!transfer&&<button type="button" className="button secondary" aria-describedby={hint} disabled={!!missing.length||mutation.isPending||dismiss.confirming} onClick={e=>{if(e.currentTarget.form?.reportValidity())submit(true);}}>Lưu và in</button>}
          <button type="submit" className="button" aria-describedby={hint} disabled={!!missing.length||mutation.isPending||dismiss.confirming}>{mutation.isPending?'Đang ghi…':'Ghi phiếu'}</button>
        </div>
      </form>
      {dismiss.confirming&&<DiscardNotice onKeep={dismiss.keep} onDiscard={close} />}
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

export function CashbookVoidForm({id,transfer}:{id:string;transfer:boolean}) {
  const request=useCashbookRequest(),cache=useQueryClient();
  const [reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
  const mutation=useMutation({mutationFn:async()=>{
    const options={params:{path:{id}},body:{reason,confirmed:true as const,requestId:request.issue({id,transfer,reason})}};
    const reply=transfer?await api.POST('/api/v1/cashbook/transfers/{id}/void',options):await api.POST('/api/v1/cashbook/vouchers/{id}/void',options);
    if(!reply.data)throw new Error(reply.error?.detail??'Không hủy được phiếu.');
    return reply.data;
  },onSuccess:async()=>{request.finish();await Promise.all([cache.invalidateQueries({queryKey:['cashbook']}),cache.invalidateQueries({queryKey:['supplier-debt']}),cache.invalidateQueries({queryKey:['supplier-finance']}),cache.invalidateQueries({queryKey:['print-snapshot']})]);}});
  return <details className="work-fold cash-void"><summary>{transfer?'Hủy cả hai vế chuyển quỹ':'Hủy phiếu lập tay'}</summary>
    <form className="work-form" onSubmit={e=>{e.preventDefault();if(confirmed&&!mutation.isPending)mutation.mutate();}}>
      <fieldset disabled={mutation.isPending}>
        <label className="field">Lý do hủy <textarea required maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label>
        <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Xác nhận hủy bằng một phiếu ngược lại, giữ nguyên phiếu gốc</label>
        <div><button type="submit" className="button danger" disabled={!confirmed||!reason.trim()}>Xác nhận hủy</button></div>
      </fieldset>
      {mutation.error&&<p role="alert">{mutation.error.message}</p>}
    </form></details>;
}
