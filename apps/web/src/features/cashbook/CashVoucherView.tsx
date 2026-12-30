import {useId,useState,type ReactNode} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {DiscardNotice,useDraftDismiss} from '../attributes/catalog-form.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {formatVnd,useCashbookRequest} from './cashbook-request.js';
import { dateTimeVn } from '../../shared/date-time.js';
import { returnFocus } from '../../app/return-focus.js';

type Voucher=components['schemas']['CashVoucher'];
export const sourceNames:Record<string,string>={CUSTOMER_DEBT_RECEIPT:'Thu nợ khách hàng',SUPPLIER_PAYMENT:'Trả nợ nhà cung cấp',SUPPLIER_REFUND:'Nhận tiền NCC hoàn',POS_INVOICE:'Hóa đơn POS',POS_RETURN:'Trả hàng POS',QUICK_RETURN:'Trả nhanh',PURCHASE_RECEIPT:'Phiếu nhập',MANUAL:'Lập tay',TRANSFER:'Chuyển quỹ',REVERSAL:'Đảo phiếu',DEPOSIT:'Cọc Phiếu đặt',DEPOSIT_REFUND:'Hoàn cọc Phiếu đặt',DELIVERY_SALES_REFUND:'Hoàn hàng giao',DELIVERY_INVOICE_PAYMENT:'Thu hóa đơn giao hàng',DELIVERY_INVOICE_REFUND:'Hoàn tiền hủy hóa đơn giao hàng',DELIVERY_COD:'Thu COD vận đơn',DELIVERY_COD_FEE:'Phí hãng đã trừ'};
export const dateTime=dateTimeVn;
export const statusOf=(row:Voucher)=>row.cancelled?{label:'Đã hủy',tone:'error'}:row.sourceKind==='REVERSAL'?{label:'Phiếu đảo'}:{label:'Đã thanh toán',tone:'success'};
const incoming=(row:Voucher)=>BigInt(row.amountVnd)>0n;
const nameOf=(row:Voucher)=>incoming(row)?'phiếu thu':'phiếu chi';
const vietnamDay=(iso:string)=>new Date(new Date(iso).getTime()+7*3600000).toISOString().slice(0,10);
const voidable=['MANUAL','TRANSFER','SUPPLIER_REFUND','CUSTOMER_DEBT_RECEIPT'];
const Info=({title,children}:{title:string;children:ReactNode})=><div><dt>{title}</dt><dd>{children}</dd></div>;

/** Vế còn lại của một lần chuyển quỹ, tìm trong các phiếu chuyển quỹ cùng ngày. */
function useCounterpart(voucher:Voucher) {
  const day=vietnamDay(voucher.postedAt),categories=incoming(voucher)?'TRANSFER_EXPENSE':'TRANSFER_RECEIPT';
  return useQuery({queryKey:['cashbook','counterpart',voucher.id],enabled:voucher.sourceKind==='TRANSFER',retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/cashbook/vouchers',{signal,params:{query:{from:day,to:day,categories,page:1,pageSize:100}}});
    if(!r.data)throw new Error('Không tìm được phiếu đối ứng.');
    return r.data.items.find(row=>row.sourceId===voucher.sourceId&&row.id!==voucher.id)??null;
  }}).data;
}

export function CashVoucherView({voucher:v,onOpen}:{voucher:Voucher;onOpen:(id:string)=>void}) {
  const [popup,show]=useState<'edit'|'void'>();
  const other=useCounterpart(v),receipt=incoming(v),status=statusOf(v);
  const live=!v.cancelled&&v.sourceKind!=='REVERSAL';
  return <>
    <div className="work-doc-tab"><span>Thông tin</span></div>
    <div className="work-detail-head"><h3>{receipt?'Phiếu thu':'Phiếu chi'} {v.code}</h3>
      <span className="work-badge" data-tone={status.tone}>{status.label}</span>
      <span className="work-badge" data-tone={v.accounted?'info':undefined}>{v.accounted?'Có hạch toán':'Không hạch toán'}</span></div>
    <dl className="work-doc-facts">
      <Info title="Người tạo:">{v.creatorName??'—'}</Info>
      <Info title="Thời gian:">{dateTime.format(new Date(v.postedAt))}</Info>
      <Info title="Nguồn:">{sourceNames[v.sourceKind]??v.sourceKind}{v.sourceCode&&v.sourceCode!==v.code&&' '+v.sourceCode}</Info>
    </dl>
    <dl className="work-facts cash-facts">
      <Info title="Số tiền">{formatVnd(v.amountVnd)}</Info>
      <Info title={receipt?'Loại thu':'Loại chi'}>{v.categoryName}</Info>
      <Info title={receipt?'Đến quỹ':'Từ quỹ'}>{v.accountName}</Info>
      <Info title={receipt?'Người nộp':'Người nhận'}>{v.counterparty||'—'}</Info>
    </dl>
    {other&&<p className="cash-linked">{receipt?'Phiếu thu này đi cùng phiếu chi':'Phiếu chi này đi cùng phiếu thu'} <button type="button" className="text-link" onClick={()=>onOpen(other.id)}>{other.code}</button> ở {other.accountName}.</p>}
    {v.cancelled&&<p className="cash-linked">Đã hủy bằng một phiếu ngược lại; phiếu gốc được giữ.</p>}
    <p className="cash-note"><ListToolbarIcon name="note"/> {v.note||<span className="work-hint">Chưa có ghi chú</span>}</p>
    {!v.hasAccountSnapshot&&<p className="work-hint">Tên quỹ trên chứng từ cũ được đối chiếu theo danh mục hiện tại.</p>}
    <PrintSnapshotLinks kind={receipt?'CASH_RECEIPT':'CASH_PAYMENT'} id={v.id}/>
    {live&&<div className="work-detail-actions work-doc-foot">
      {voidable.includes(v.sourceKind)&&<button type="button" className="button secondary" onClick={()=>show('void')}><ListToolbarIcon name="trash"/> Hủy</button>}
      <div className="work-doc-foot-end"><button type="button" className="button" onClick={()=>show('edit')}><ListToolbarIcon name="pencil"/> Chỉnh sửa</button></div>
    </div>}
    {popup==='void'&&<VoidDialog voucher={v} other={other??undefined} close={()=>show(undefined)}/>}
    {popup==='edit'&&<EditDialog voucher={v} close={()=>show(undefined)}/>}
  </>;
}

function VoidDialog({voucher:v,other,close}:{voucher:Voucher;other:Voucher|undefined;close:()=>void}) {
  const request=useCashbookRequest(),cache=useQueryClient(),transfer=v.sourceKind==='TRANSFER',id=transfer?v.sourceId:v.id;
  const [reason,setReason]=useState('');
  const mutation=useMutation({mutationFn:async()=>{
    const options={params:{path:{id}},body:{reason,confirmed:true as const,requestId:request.issue({id,transfer,reason})}};
    const reply=transfer?await api.POST('/api/v1/cashbook/transfers/{id}/void',options):await api.POST('/api/v1/cashbook/vouchers/{id}/void',options);
    if(!reply.data)throw new Error(reply.error?.detail??'Không hủy được phiếu.');
  },onSuccess:async()=>{request.finish();await Promise.all(['cashbook','supplier-debt','supplier-finance','print-snapshot'].map(key=>cache.invalidateQueries({queryKey:[key]})));close();}});
  return <Dialog.Root open onOpenChange={open=>{if(!open&&!mutation.isPending)close();}}><Dialog.Portal><Dialog.Overlay className="dialog-overlay"/>
    <Dialog.Content {...returnFocus} className="dialog-content"><Dialog.Title>Hủy phiếu</Dialog.Title>
      <Dialog.Description>{transfer?'Hủy '+nameOf(v)+' '+v.code+' sẽ đồng thời hủy '+(other?nameOf(other)+' '+other.code:'phiếu đối ứng ở quỹ kia')+'.':'Hủy '+nameOf(v)+' '+v.code+' trị giá '+formatVnd(v.amountVnd)+'.'} Hệ thống ghi phiếu ngược lại và giữ nguyên phiếu gốc. Bạn chắc chắn muốn hủy?</Dialog.Description>
      <form className="work-form" onSubmit={e=>{e.preventDefault();if(reason.trim()&&!mutation.isPending)mutation.mutate();}}>
        <label className="field">Lý do hủy<input required maxLength={500} disabled={mutation.isPending} value={reason} onChange={e=>setReason(e.target.value)}/></label>
        <div className="dialog-foot">{mutation.error&&<p role="alert" className="status-error">{mutation.error.message}</p>}
          <button type="button" className="button secondary" disabled={mutation.isPending} onClick={close}>Bỏ qua</button>
          <button type="submit" className="button danger" disabled={!reason.trim()||mutation.isPending}>{mutation.isPending?'Đang hủy…':'Đồng ý hủy'}</button></div>
      </form></Dialog.Content></Dialog.Portal></Dialog.Root>;
}

/** Số tiền, quỹ và người nộp/nhận đã ghi sổ thì khóa; chỉ ghi chú và hạch toán còn sửa được. */
function EditDialog({voucher:v,close}:{voucher:Voucher;close:()=>void}) {
  const cache=useQueryClient(),request=useCashbookRequest(),dismiss=useDraftDismiss(),receipt=incoming(v),hint=useId();
  const [note,setNote]=useState(v.note??''),[accounted,setAccounted]=useState(v.accounted);
  const noteChanged=note.trim()!==(v.note??''),accountedChanged=accounted!==v.accounted;
  const save=useMutation({mutationFn:async()=>{
    if(noteChanged){
      const r=await api.PATCH('/api/v1/sales-documents/{kind}/{id}/metadata',{params:{path:{kind:'CASHBOOK',id:v.id}},body:{expectedVersion:v.metadataVersion??0,note:note.trim()||null}});
      if(!r.data)throw new Error(r.error?.detail??'Không lưu được ghi chú.');
    }
    if(accountedChanged){
      const body={accounted,expectedVersion:v.accountingVersion};
      const r=await api.PATCH('/api/v1/cashbook/vouchers/{id}/accounting',{params:{path:{id:v.id}},body:{...body,requestId:request.issue(body)}});
      if(!r.data)throw new Error((noteChanged?'Đã lưu ghi chú nhưng chưa lưu được hạch toán. ':'')+(r.error?.detail??'Không lưu được hạch toán.'));
    }
  },onSuccess:()=>{request.finish();close();},
  // Lỗi giữa chừng vẫn đọc lại phiếu, để lần lưu sau chỉ gửi phần còn thiếu với phiên bản mới.
  onSettled:()=>cache.invalidateQueries({queryKey:['cashbook']})});
  const busy=save.isPending||dismiss.confirming,changed=noteChanged||accountedChanged;
  return <Dialog.Root open onOpenChange={open=>{if(!open&&!save.isPending)dismiss.request(changed,close);}}><Dialog.Portal><Dialog.Overlay className="dialog-overlay"/>
    <Dialog.Content {...returnFocus} className="dialog-content dialog-wide" aria-describedby={hint}><Dialog.Title>Sửa {nameOf(v)}</Dialog.Title>
      <form className="work-form" onSubmit={e=>{e.preventDefault();if(changed&&!busy)save.mutate();}}>
        <fieldset disabled={busy}><div className="work-fields cash-fields">
          <label className="field">Mã phiếu<input disabled value={v.code}/></label>
          <label className="field">Thời gian<input disabled value={dateTime.format(new Date(v.postedAt))}/></label>
          <label className="field">{receipt?'Loại thu':'Loại chi'}<input disabled value={v.categoryName}/></label>
          <label className="field">{receipt?'Quỹ thu':'Quỹ chi'}<input disabled value={v.accountName}/></label>
          <label className="field">{receipt?'Tên người nộp':'Tên người nhận'}<input disabled value={v.counterparty||'—'}/></label>
          <label className="field">Số tiền<input className="numeric" disabled value={formatVnd(v.amountVnd)}/></label>
          <label className="field work-wide">Ghi chú<input maxLength={500} placeholder="Nhập ghi chú" value={note} onChange={e=>setNote(e.target.value)}/></label></div>
          <label className="work-choice"><input type="checkbox" disabled={!v.canEditAccounting} checked={accounted} onChange={e=>setAccounted(e.target.checked)}/> Hạch toán kết quả kinh doanh</label>
          <p className="work-hint" id={hint}>Phiếu đã ghi sổ không đổi được số tiền, quỹ, thời gian hay người nộp/nhận. Nếu sai, hủy phiếu rồi lập phiếu mới.</p>
        </fieldset>
        <div className="dialog-foot">{save.error&&<p role="alert" className="status-error">{save.error.message}</p>}
          <Dialog.Close asChild><button type="button" className="button secondary" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
          <button type="submit" className="button" disabled={!changed||busy}>{save.isPending?'Đang lưu…':'Lưu'}</button></div>
      </form>
      {dismiss.confirming&&<DiscardNotice onKeep={dismiss.keep} onDiscard={close}/>}
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
