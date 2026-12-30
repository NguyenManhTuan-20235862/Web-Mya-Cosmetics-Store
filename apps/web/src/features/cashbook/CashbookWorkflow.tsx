import { useMutation,useQueryClient } from '@tanstack/react-query';
import { useEffect,useId,useRef,useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { DiscardNotice,useDraftDismiss } from '../attributes/catalog-form.js';
import type {CashCategory} from './CashCategories.js';
import { api } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { MoneyInput } from '../../app/MoneyInput.js';
import { useCashbookRequest } from './cashbook-request.js';
import { PrintSnapshotLinks } from '../common-files/PrintSnapshotLinks.js';
import {OtherPartyPicker} from './OtherPartyPicker.js';
import {returnFocus} from '../../app/return-focus.js';

type Fund={id:string;name:string;kind:'CASH'|'BANK'};
/** Lựa chọn của màn hình, không phải loại thu chi trong danh mục: ghi hai phiếu qua API chuyển quỹ. */
const transferChoice='CHUYEN_RUT';
const fundKinds={CASH:'tiền mặt',BANK:'ngân hàng'} as const;
/** Nút Phiếu thu, Phiếu chi cùng hộp lập phiếu. Trang đặt nút trên thanh công cụ và câu báo đã ghi ở dưới. */
export function useCashVoucherForm({funds,categories,fundId}:{funds:Fund[];categories:CashCategory[];fundId:string}) {
  const cache=useQueryClient(),request=useCashbookRequest();
  const [direction,setDirection]=useState<'receipt'|'expense'>('receipt');
  const [categoryId,setCategory]=useState(''),[accounted,setAccounted]=useState(false);
  const [fund,setFund]=useState(''),[other,setOther]=useState(''),[amount,setAmount]=useState(''),[note,setNote]=useState('');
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
  const transfer=categoryId===transferChoice,receipt=direction==='receipt';
  const otherFund=other===fund?'':other;
  // Phiếu chi chuyển tiền khỏi quỹ đang chọn, phiếu thu nhận tiền về quỹ đang chọn.
  const from=receipt?otherFund:fund,to=receipt?fund:otherFund;
  const capital=categoryId==='CAPITAL_IN'||categoryId==='CAPITAL_OUT';
  const dirty=!!(categoryId||otherFund||amount||note||person);
  const missing=[!categoryId&&(receipt?'loại thu':'loại chi'),!fund&&'quỹ',transfer&&!otherFund&&(receipt?'quỹ chuyển':'quỹ nhận'),!transfer&&!person.trim()&&(receipt?'người nộp':'người nhận'),
    !/^[1-9]\d*$/u.test(amount)&&'số tiền',!note.trim()&&'ghi chú',!confirmed&&'ô xác nhận'].filter(Boolean);
  function close() {
    dismiss.reset();setOpen(false);
    setCategory('');setAccounted(false);setOther('');setAmount('');setNote('');setPerson('');setPartyId(undefined);setConfirmed(false);
  }
  const mutation=useMutation({mutationFn:async(print:boolean)=>{
    const body={amountVnd:amount,note,confirmed:true as const};
    const requestId=request.issue({direction,fund,other:transfer?otherFund:'',amount,note,person,partyId,categoryId,accounted});
    const reply=transfer
      ? await api.POST('/api/v1/cashbook/transfers',{body:{...body,requestId,fromAccountId:from,toAccountId:to}})
      : await api.POST('/api/v1/cashbook/vouchers',{body:{...body,requestId,accountId:fund,direction,...(partyId?{otherPartyId:partyId}:{counterparty:person}),categoryId,accounted}});
    if(!reply.data)throw new Error(reply.error?.detail??'Không ghi được phiếu.');
    return 'entries' in reply.data?{code:reply.data.entries.map(e=>e.code).join(', ')}:
      {code:reply.data.code,...(print&&{document:{id:reply.data.id,kind:receipt?'CASH_RECEIPT' as const:'CASH_PAYMENT' as const}})};
  },onSuccess:async result=>{
    request.finish();setSaved('Đã ghi phiếu '+result.code+'.');setSavedPrint(result.document);close();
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
  function start(next:'receipt'|'expense') {
    if(sending.current||mutation.isPending)return;
    finishPrint(null);setSavedPrint(undefined);setSaved('');mutation.reset();
    setDirection(next);setFund(funds.some(f=>f.id===fundId)?fundId:funds.length===1?funds[0]!.id:'');setOpen(true);
  }
  const edit=(change:()=>void)=>{change();setConfirmed(false);};
  const own=funds.find(f=>f.id===fund);
  const busy=mutation.isPending||dismiss.confirming;
  const trigger=(next:'receipt'|'expense',label:string)=><button type="button" className="button secondary work-create" aria-haspopup="dialog" disabled={!funds.length} onClick={()=>start(next)}><ListToolbarIcon name="plus"/> {label}</button>;
  const triggers=<>{trigger('receipt','Phiếu thu')}{trigger('expense','Phiếu chi')}</>;
  const notice=(saved||savedPrint)&&<div className="cash-saved">
    {saved&&<p role="status">{saved}</p>}
    {savedPrint&&<PrintSnapshotLinks kind={savedPrint.kind} id={savedPrint.id} label="Bản in phiếu vừa lưu" onA4Href={finishPrint}/>}
    <button type="button" className="text-link" onClick={()=>{setSaved('');setSavedPrint(undefined);finishPrint(null);}}>Đóng</button>
  </div>;
  const dialog=<Dialog.Root open={open} onOpenChange={next=>{if(!next&&!sending.current&&!mutation.isPending)dismiss.request(dirty,close);}}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content {...returnFocus} className="dialog-content dialog-wide" aria-describedby={undefined}>
      <Dialog.Title>{(receipt?'Tạo phiếu thu':'Tạo phiếu chi')+(own?' '+fundKinds[own.kind]:'')}</Dialog.Title>
      <form className="work-form" aria-busy={mutation.isPending} onSubmit={e=>{e.preventDefault();submit(false);}}>
        <fieldset disabled={busy}><div className="work-fields cash-fields">
          <label className="field">Mã phiếu<input disabled value="Tự động"/></label>
          <label className="field">Thời gian<input disabled value="Lúc lưu phiếu"/></label>
          <label className="field">{receipt?'Loại thu':'Loại chi'}<select required value={categoryId} onChange={e=>edit(()=>{setCategory(e.target.value);setAccounted(categories.find(c=>c.id===e.target.value)?.accounted??false);})}>
            <option value="">{receipt?'Chọn loại thu':'Chọn loại chi'}</option>{funds.length>1&&<option value={transferChoice}>Chuyển/Rút</option>}
            {categories.filter(c=>c.active&&c.manual&&c.direction===direction).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="field">{receipt?'Quỹ thu':'Quỹ chi'}<select required value={fund} onChange={e=>edit(()=>setFund(e.target.value))}>
            <option value="">Chọn quỹ</option>{funds.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
          {transfer?<label className="field">{receipt?'Quỹ chuyển':'Quỹ nhận'}<select required value={otherFund} onChange={e=>edit(()=>setOther(e.target.value))}>
            <option value="">{receipt?'Chọn quỹ chuyển':'Chọn quỹ nhận'}</option>{funds.filter(f=>f.id!==fund).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
          :<div className="field cash-person"><span><label htmlFor={hint+'-person'}>{receipt?'Tên người nộp':'Tên người nhận'}</label>
              <OtherPartyPicker name={person} onChoose={party=>edit(()=>{setPerson(party.name);setPartyId(party.id);})}/></span>
            <input id={hint+'-person'} required maxLength={150} value={person} onChange={e=>edit(()=>{setPerson(e.target.value);setPartyId(undefined);})}/>
            {partyId&&<span className="work-hint">Đã chọn từ danh bạ</span>}</div>}
          <label className="field">Số tiền (₫)<MoneyInput className="numeric" pattern="[1-9][0-9.]*" required value={amount} onValueChange={v=>edit(()=>setAmount(v))}/></label>
          <label className="field work-wide">Ghi chú<input required maxLength={500} placeholder="Nhập ghi chú" value={note} onChange={e=>edit(()=>setNote(e.target.value))}/></label></div>
          {transfer?<p className="work-hint">Hệ thống ghi một phiếu chi ở quỹ chuyển và một phiếu thu ở quỹ nhận. Chuyển quỹ không tính vào kết quả kinh doanh.</p>
          :<label className="work-choice"><input type="checkbox" disabled={!categoryId||capital} checked={accounted} onChange={e=>edit(()=>setAccounted(e.target.checked))}/> Hạch toán kết quả kinh doanh</label>}
          <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Xác nhận khoản tiền đã thực {transfer?'chuyển':receipt?'thu':'chi'}</label>
        </fieldset>
        <div className="dialog-foot">
          {mutation.error&&<p role="alert" className="status-error">{mutation.error.message}</p>}
          <p className="work-hint dialog-foot-note" id={hint}>{missing.length>0&&'Còn thiếu: '+missing.join(', ')+'.'}</p>
          <Dialog.Close asChild><button type="button" className="button secondary" disabled={mutation.isPending}>Bỏ qua</button></Dialog.Close>
          {!transfer&&<button type="button" className="button secondary" aria-describedby={hint} disabled={!!missing.length||busy} onClick={e=>{if(e.currentTarget.form?.reportValidity())submit(true);}}>Lưu và in</button>}
          <button type="submit" className="button" aria-describedby={hint} disabled={!!missing.length||busy}>{mutation.isPending?'Đang ghi…':'Lưu'}</button>
        </div>
      </form>
      {dismiss.confirming&&<DiscardNotice onKeep={dismiss.keep} onDiscard={close} />}
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
  return {triggers,notice,dialog};
}
