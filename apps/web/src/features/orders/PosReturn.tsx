import {useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api,type paths} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {MoneyInput} from '../../app/MoneyInput.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {cashDifference} from '../booking/BookingTender.js';
import {PrintSnapshotLinks,printSnapshotNote} from '../common-files/PrintSnapshotLinks.js';
import {DeliveryRefund} from '../delivery/DeliveryFinancialReturns.js';
import {fetchCopyDraft,returnCopyNotice,returnQuantities,type ReturnDraft} from './copy-draft.js';
import {Funds,returnError,useReturnFunds} from './ExchangeRefund.js';
import {suggestions} from './PosPayment.js';
import {useReturnAction} from './return-action-error.js';
import type {SourceKind} from './sales-labels.js';
import {returnedValue} from './SalesDiscountControl.js';
import {SalesRefund} from './SalesRefund.js';
import { dateTimeVn } from '../../shared/date-time.js';

/** Hóa đơn gốc của phiếu trả; `copyId` là phiếu trả tại quầy được sao chép. */
export type ReturnSource={id:string;kind:SourceKind;copyId?:string};
type Shared={admin:boolean;canPrint:boolean;active:boolean;/** Chỗ đặt ô tìm hàng trên thanh đầu. */find:HTMLElement|null;lock:(value:boolean)=>void;onCompleted:()=>void;onClose:()=>void};
type Post<Path extends keyof paths>=paths[Path] extends {post:{requestBody:{content:{'application/json':infer Body}}}}?Body:never;
type ReceiveBody=Post<'/api/v1/sales-returns'>;
type DeliveryBody=Post<'/api/v1/shipments/{id}/sales-returns'>;
type ExchangeBody=Post<'/api/v1/sales-returns/exchange'>;
type QuickBody=Post<'/api/v1/sales-returns/quick'>;
type PreviewBody=Post<'/api/v1/sales-returns/exchange-preview'>;
type Source=paths['/api/v1/sales-returns/exchange-source']['get']['responses'][200]['content']['application/json'];
type Invoice=paths['/api/v1/invoices/{id}']['get']['responses'][200]['content']['application/json'];
type Pick=paths['/api/v1/sales-returns/exchange-items']['get']['responses'][200]['content']['application/json']['items'][number];
type Selected=Pick&{qty:string;refund:string;sellable:boolean};
const stamp=dateTimeVn;
const validQty=(value:string)=>/^[1-9]\d*$/u.test(value)&&Number(value)<=2147483647;
const validMoney=(value:string)=>/^(0|[1-9]\d{0,17})$/u.test(value);
const itemKey=(item:Pick)=>item.productId+'/'+item.unitId;
const plain=(value:bigint)=>value.toLocaleString('vi-VN');
const money=(value:bigint|string)=>formatVnd(String(value));
const sum=<T,>(rows:readonly T[],value:(row:T)=>bigint)=>rows.reduce((total,row)=>total+value(row),0n);

/** Phím chức năng chỉ chạy ở tab đang mở và khi không có hộp thoại nào. */
function useKeys(active:boolean,keys:Record<string,()=>void>) {
  const current=useRef(keys);
  useEffect(()=>{current.current=keys;});
  useEffect(()=>{
    if(!active)return;
    const listen=(event:KeyboardEvent)=>{
      const run=current.current[event.key];
      if(!run||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||document.querySelector(':is([role="dialog"],[role="alertdialog"])[data-state="open"]'))return;
      event.preventDefault();run();
    };
    document.addEventListener('keydown',listen);
    return ()=>document.removeEventListener('keydown',listen);
  },[active]);
}
/** Khóa các tab khác khi giao dịch đang gửi hoặc chưa rõ kết quả. */
function useLock(locked:boolean,lock:(value:boolean)=>void) {
  const send=useRef(lock);
  useEffect(()=>{send.current=lock;});
  useEffect(()=>{if(!locked)return;send.current(true);return ()=>send.current(false);},[locked]);
}

type Choice={key:string;code:string;name:string;price?:string|undefined;stock?:string|undefined;disabled?:boolean};
function Finder({label,term,change,choices,message,disabled,input,onPick,onEnter}:{label:string;term:string;change:(term:string)=>void;choices:Choice[]|undefined;message:string;disabled:boolean;
  input:RefObject<HTMLInputElement|null>;onPick:(key:string)=>void;onEnter:(term:string)=>void}) {
  const [open,setOpen]=useState(false),box=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!open)return;
    const dismiss=(event:PointerEvent)=>{if(event.target instanceof Node&&!box.current?.contains(event.target))setOpen(false);};
    document.addEventListener('pointerdown',dismiss);
    return ()=>document.removeEventListener('pointerdown',dismiss);
  },[open]);
  return <div className="pos-find"><div ref={box} className="list-search" onKeyDown={e=>{
    if(e.key==='Escape'&&open){e.preventDefault();input.current?.focus();setOpen(false);}
    if(e.key==='Enter'&&e.target===input.current&&!e.nativeEvent.isComposing){e.preventDefault();if(term.trim()){onEnter(term.trim());input.current?.select();setOpen(false);}}
  }}>
    <label className="field list-search-field"><ListToolbarIcon name="search"/><input ref={input} type="search" aria-label={label} placeholder={label} disabled={disabled} value={term} maxLength={100}
      onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onChange={e=>{change(e.target.value);setOpen(true);}}/></label>
    {open&&!!term.trim()&&!disabled&&<section className="list-toolbar-popover pos-results" aria-label="Hàng có thể chọn">{choices?choices.length?<ul>{choices.map(x=><li key={x.key}>
      <button type="button" className="pos-item" disabled={x.disabled} onClick={()=>{onPick(x.key);input.current?.focus();input.current?.select();setOpen(false);}}>
        <span className="pos-item-photo" aria-hidden="true"><ListToolbarIcon name="parcel"/></span>
        <span className="pos-item-code">{x.code}</span> <span className="pos-item-name">{x.name}</span> {x.price&&<span className="pos-item-price">{x.price}</span>} {x.stock&&<span className="pos-item-stock">{x.stock}</span>}</button></li>)}</ul>
      :<p className="work-hint">Không tìm thấy hàng phù hợp.</p>:<p role="status" className="work-hint">{message}</p>}</section>}
  </div></div>;
}

/** Tìm hàng trong kho cho phần đổi lấy và phiếu trả nhanh. */
function StockFinder({warehouseId,label,quick=false,active,disabled,input,add,fail}:{warehouseId:string;label:string;quick?:boolean;active:boolean;disabled:boolean;input:RefObject<HTMLInputElement|null>;add:(item:Pick)=>void;fail:(message:string)=>void}) {
  const cache=useQueryClient(),[term,setTerm]=useState('');
  const query=(q:string)=>({queryKey:['exchange-items',warehouseId,q],retry:false,queryFn:async({signal}:{signal:AbortSignal})=>{
    const r=await api.GET('/api/v1/sales-returns/exchange-items',{signal,params:{query:{warehouseId,q,pageSize:20}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tìm được hàng.');
    return r.data;
  }});
  const found=useQuery({...query(term.trim()),enabled:active&&!!warehouseId&&!!term.trim()});
  const usable=(item:Pick)=>quick||item.unitPriceVnd!==null;
  async function enter(code:string) {
    fail('');
    try{
      const {items,total}=await cache.fetchQuery(query(code));
      if(!items.length){fail('Không tìm thấy hàng có mã '+code+'.');return;}
      const exact=items.filter(x=>x.sku.toLowerCase()===code.toLowerCase());
      const matched=exact.length?exact:total===items.length&&items.every(x=>x.productId===items[0]!.productId)?items:[];
      // ADR 0007: mã hàng và mã vạch chỉ ra đơn vị cơ bản.
      const item=matched.find(x=>x.factor===1);
      if(!item)fail('Có nhiều hàng khớp '+code+'. Chọn trong danh sách.');
      else if(!usable(item))fail(item.sku+' chưa có giá bán.');
      else add(item);
    }catch(error){fail('Chưa thêm được '+code+'. '+(error instanceof Error&&!(error instanceof TypeError)?error.message:'Kiểm tra kết nối rồi thử lại.'));}
  }
  return <Finder label={label} term={term} change={setTerm} input={input} disabled={disabled||!warehouseId} message={found.error?found.error.message:'Đang tìm hàng…'} onEnter={code=>void enter(code)}
    choices={found.data?.items.map(x=>({key:itemKey(x),code:x.sku,name:x.name,price:x.unitPriceVnd===null?quick?undefined:'Chưa có giá':money(x.unitPriceVnd)+' / '+x.unitName,stock:'Tồn '+x.onHand.toLocaleString('vi-VN')+(x.factor>1?' (đơn vị cơ bản)':''),disabled:!usable(x)}))}
    onPick={key=>{const item=found.data?.items.find(x=>itemKey(x)===key);fail('');if(item)add(item);}}/>;
}
const addItem=(items:Selected[],item:Pick):Selected[]=>items.some(x=>itemKey(x)===itemKey(item))?items.map(x=>itemKey(x)===itemKey(item)?{...x,qty:String((Number(x.qty)||0)+1)}:x):[...items,{...item,qty:'1',refund:'',sellable:true}];

function Quantity({sku,label,value,min,max,disabled=false,change}:{sku:string;label:string;value:string;min:number;max?:number;disabled?:boolean;change:(value:string)=>void}) {
  const now=Number(value)||0;
  return <div className="pos-quantity">
    <button type="button" aria-label={'Bớt 1 '+sku} disabled={disabled||now<=min} onClick={()=>change(String(now-1))}>−</button>
    <label><span className="sr-only">{label}</span><input type="number" min={min} max={max} step={1} disabled={disabled} value={value} onFocus={e=>e.target.select()} onChange={e=>change(e.target.value)}/></label>
    {max!==undefined&&<span className="pos-ordered" title="Số lượng còn được trả">/{max}</span>}
    <button type="button" aria-label={'Thêm 1 '+sku} disabled={disabled||max!==undefined&&now>=max} onClick={()=>change(String(now+1))}>+</button>
  </div>;
}
const Sellable=({label,checked,change}:{label:string;checked:boolean;change:(value:boolean)=>void})=><label className="work-choice pos-sellable"><input type="checkbox" aria-label={label} checked={checked} onChange={e=>change(e.target.checked)}/> {checked?'Còn bán được':'Hàng hỏng, không nhập tồn bán được'}</label>;

/** Dòng hàng chọn từ kho: hàng đổi lấy hoặc hàng trả nhanh. */
function PickedLines({items,change,quick=false}:{items:Selected[];change:(items:Selected[])=>void;quick?:boolean}) {
  return <ul>{items.map((item,index)=>{
    const patch=(next:Partial<Selected>)=>change(items.map((x,i)=>i===index?{...x,...next}:x));
    const unit=quick?item.refund:item.unitPriceVnd??'',ready=validQty(item.qty)&&validMoney(unit);
    return <li key={itemKey(item)} className="pos-line" data-return="" aria-label={(quick?'Hàng trả ':'Hàng đổi ')+item.sku}>
      <span className="pos-line-order" aria-hidden="true">{index+1}</span>
      <button type="button" className="pos-line-remove" aria-label={'Bỏ '+item.sku} title="Bỏ dòng" onClick={()=>change(items.filter((_,i)=>i!==index))}><ListToolbarIcon name="trash"/></button>
      <span className="pos-line-sku">{item.sku}</span>
      <div className="pos-line-name"><strong>{item.name}</strong><span className="work-hint">{item.unitName}{!quick&&' · Tồn '+item.onHand.toLocaleString('vi-VN')}</span>
        {!quick&&validQty(item.qty)&&Number(item.qty)*item.factor>item.onHand&&<span role="status" className="pos-alert">Vượt tồn kho hiện có.</span>}
        {quick&&<Sellable label={'Hàng còn bán được '+item.sku} checked={item.sellable} change={sellable=>patch({sellable})}/>}</div>
      <Quantity sku={item.sku} label={'Số lượng '+(quick?'trả ':'đổi ')+item.sku} value={item.qty} min={1} change={qty=>patch({qty})}/>
      <span className="pos-line-price">{quick?<MoneyInput className="pos-refund-price" aria-label={'Giá trả lại '+item.sku} placeholder="Giá trả" value={item.refund} onValueChange={refund=>patch({refund})}/>:<span>{plain(BigInt(unit||0))}</span>}</span>
      <span className="pos-line-sum">{ready?plain(BigInt(item.qty)*BigInt(unit)):'—'}</span></li>;})}</ul>;
}
const Row=({label,count,children,className=''}:{label:string;count?:number;children:ReactNode;className?:string})=><p className={'pos-row '+className}><span>{label}{count!==undefined&&<> <span className="pos-count" title="Số lượng">{count.toLocaleString('vi-VN')}</span></>}</span><span>{children}</span></p>;
const count=(rows:readonly {quantity:number}[])=>rows.reduce((total,row)=>total+row.quantity,0);

function Done({title,children,returnId,onClose}:{title:string;children?:ReactNode;returnId:string;onClose:()=>void}) {
  return <div className="pos-done pos-return-done"><div role="status" className="pos-return-result"><ListToolbarIcon name="check"/><h2>{title}</h2></div>{children}
    <div className="work-inline"><button type="button" className="button" onClick={onClose}>Đóng tab</button><Link className="button secondary" to={'/orders/sales-returns?id='+returnId}>Xem phiếu trả</Link></div></div>;
}

export function PosReturn({source,...shared}:Shared&{source:ReturnSource|'quick'}) {
  return source==='quick'?<QuickReturn {...shared}/>:<InvoiceReturn source={source} {...shared}/>;
}

function InvoiceReturn({source,...shared}:Shared&{source:ReturnSource}) {
  const origin=useQuery({queryKey:['exchange-source',source.kind,source.id],retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/exchange-source',{signal,params:{query:{sourceKind:source.kind,invoiceId:source.id}}});
    if(!r.data)throw new Error(r.error?.detail??'Hóa đơn không đủ điều kiện trả hàng.');
    return r.data;
  }});
  const invoice=useQuery({queryKey:['invoice',source.id,source.kind],retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/invoices/{id}',{signal,params:{path:{id:source.id},query:{sourceKind:source.kind}}});
    if(!r.data)throw new Error(r.error?.detail??'Không đọc được hóa đơn gốc.');
    return r.data;
  }});
  const copy=useQuery({queryKey:['return-copy',source.copyId],enabled:!!source.copyId,retry:false,gcTime:0,staleTime:Infinity,queryFn:async({signal})=>{
    const draft=await fetchCopyDraft('POS_RETURN',source.copyId!,signal);
    if(draft.kind!=='RETURN')throw new Error('Không sao chép được phiếu trả.');
    return draft;
  }});
  if(origin.data&&invoice.data&&(!source.copyId||copy.data))return <ReturnForm {...shared} source={source} origin={origin.data} invoice={invoice.data} copied={copy.data}/>;
  const failed=[origin,invoice,copy].find(x=>x.error);
  return <div className="pos-done">{failed?<><p role="alert">{failed.error!.message}</p><div className="work-inline"><button type="button" className="button" onClick={()=>void failed.refetch()}>Tải lại</button>
    <button type="button" className="button secondary" onClick={shared.onClose}>Đóng tab</button></div></>:<p role="status">Đang mở hóa đơn gốc…</p>}</div>;
}

function ReturnForm({source,origin,invoice,copied,admin,canPrint,active,find,lock,onCompleted,onClose}:Shared&{source:ReturnSource;origin:Source;invoice:Invoice;copied:ReturnDraft|undefined}) {
  const cache=useQueryClient(),delivery=source.kind==='DELIVERY',shipmentId=invoice.shipmentId??'';
  const returnInput=useRef<HTMLInputElement>(null),exchangeInput=useRef<HTMLInputElement>(null);
  const [quantity,setQuantity]=useState<Record<string,string>>(()=>returnQuantities(copied)),[damaged,setDamaged]=useState<Record<string,boolean>>({});
  const [selected,setSelected]=useState<Selected[]>([]),[reason,setReason]=useState(''),[term,setTerm]=useState(''),[error,setError]=useState('');
  const [method,setMethod]=useState<'CASH'|'BANK'>('CASH'),[bank,setBank]=useState(''),[fund,setFund]=useState(''),[cash,setCash]=useState(''),[consent,setConsent]=useState('');
  const options=useReturnFunds(true);
  const label=(id:string)=>{const line=origin.lines.find(x=>x.invoiceLineId===id)!,same=origin.lines.filter(x=>x.sku===line.sku);return line.sku+(same.length>1?' dòng '+(origin.lines.indexOf(line)+1):'');};
  const lines=origin.lines.flatMap(l=>{const raw=quantity[l.invoiceLineId]??'';return validQty(raw)&&Number(raw)<=l.quantityRemaining?[{invoiceLineId:l.invoiceLineId,quantity:Number(raw),sellable:!damaged[l.invoiceLineId]}]:[];});
  const wrong=Object.values(quantity).filter(x=>x!==''&&x!=='0').length!==lines.length;
  const from=(id:string)=>origin.lines.find(x=>x.invoiceLineId===id)!;
  const lineValue=(l:{invoiceLineId:string;quantity:number})=>{const src=from(l.invoiceLineId);return returnedValue(src.netVnd,src.quantitySold,src.quantityRemaining,l.quantity);};
  const value=sum(lines,lineValue),gross=sum(lines,l=>BigInt(from(l.invoiceLineId).unitPriceVnd)*BigInt(l.quantity));
  const exchanging=selected.length>0,itemsValid=selected.every(x=>validQty(x.qty)&&x.unitPriceVnd!==null);
  const total=sum(selected,x=>validQty(x.qty)&&x.unitPriceVnd!==null?BigInt(x.qty)*BigInt(x.unitPriceVnd):0n);
  // Phiếu trả không đổi hàng chỉ ghi một tình trạng cho cả phiếu.
  const mixed=!exchanging&&new Set(lines.map(l=>l.sellable)).size>1,ready=lines.length>0&&!wrong&&itemsValid;
  const body:PreviewBody={sourceKind:source.kind,invoiceId:source.id,lines,expectedValueVnd:String(value),expectedNewTotalVnd:String(total)};
  const key=JSON.stringify(body),[settled,setSettled]=useState('');
  useEffect(()=>{const timer=window.setTimeout(()=>setSettled(key),300);return ()=>window.clearTimeout(timer);},[key]);
  const refresh=async()=>{onCompleted();await Promise.all(['sales-returns','sales-return','invoices','invoice','exchange-source','delivery-return-options','shipment','delivery-cod','pos-items','dashboard','cashbook','print-snapshot'].map(name=>cache.invalidateQueries({queryKey:[name]})));};
  const receive=useReturnAction(['pending-sales-return'],async(input:ReceiveBody)=>{const r=await api.POST('/api/v1/sales-returns',{body:input});if(!r.data)throw returnError(r);return r.data;},refresh);
  const deliver=useReturnAction(['delivery-return-pending',shipmentId],async(input:DeliveryBody)=>{const r=await api.POST('/api/v1/shipments/{id}/sales-returns',{params:{path:{id:shipmentId}},body:input});if(!r.data)throw returnError(r);return r.data;},refresh);
  const exchange=useReturnAction(['pending-sales-exchange'],async(input:ExchangeBody)=>{const r=await api.POST('/api/v1/sales-returns/exchange',{body:input});if(!r.data)throw returnError(r);return r.data;},refresh);
  const actions=[receive,deliver,exchange],pending=actions.some(x=>x.isPending),stuck=actions.some(x=>!!x.attempt),locked=pending||stuck;
  useLock(active&&locked,lock);
  const quote=useQuery({queryKey:['exchange-preview',key],enabled:active&&ready&&settled===key&&!locked,retry:false,gcTime:0,staleTime:Infinity,refetchOnWindowFocus:false,queryFn:async()=>{
    const r=await api.POST('/api/v1/sales-returns/exchange-preview',{body});
    if(!r.data)throw new Error(r.error?.detail??'Không tính được tiền trả khách.');
    return r.data;
  }});
  const preview=ready&&settled===key?quote.data:undefined;
  const additional=BigInt(preview?.additionalVnd??0),refundDue=BigInt(preview?.refundDueVnd??0);
  const tender=additional>0n&&method==='CASH'?cashDifference(additional,cash):undefined;
  // Đổi bất kỳ số nào thì phải xác nhận lại.
  const consentKey=JSON.stringify([key,preview,selected.map(x=>[itemKey(x),x.qty]),method,bank,fund]),confirmed=!!preview&&consent===consentKey;
  const allowed=!!preview&&confirmed&&!mixed&&!!reason.trim()&&!locked&&(!delivery||exchanging||!!shipmentId)&&(additional===0n||(method==='CASH'?tender?.shortfall===0n:!!bank));
  function submit() {
    const kept=receive.attempt?()=>receive.submit(receive.attempt!):deliver.attempt?()=>deliver.submit(deliver.attempt!):exchange.attempt?()=>exchange.submit(exchange.attempt!):undefined;
    if(pending)return;
    if(kept){kept();return;}
    if(!allowed||!preview)return;
    const requestId=crypto.randomUUID(),why=reason.trim();
    if(exchanging)exchange.submit({...body,requestId,expectedDebtOffsetVnd:preview.debtOffsetVnd,expectedCreditVnd:preview.creditVnd,cashTenderVnd:method==='CASH'?preview.additionalVnd:'0',bankVnd:method==='BANK'?preview.additionalVnd:'0',
      ...(method==='BANK'&&additional>0n&&{bankAccountId:bank}),...(admin&&fund&&refundDue>0n&&{refundAccountId:fund}),confirmed:true,reason:why,
      newLines:selected.map(x=>({productId:x.productId,unitId:x.unitId,quantity:Number(x.qty),expectedFactor:x.factor,expectedUnitPriceVnd:x.unitPriceVnd!}))});
    else {
      const sellable=lines.every(l=>l.sellable),rest={requestId,reason:why,expectedValueVnd:String(value),confirmedSellable:sellable,...(!sellable&&{confirmedReceived:true as const}),lines:lines.map(({invoiceLineId,quantity})=>({invoiceLineId,quantity}))};
      if(delivery)deliver.submit(rest);else receive.submit({...rest,invoiceId:source.id});
    }
  }
  useKeys(active,{F3:()=>{returnInput.current?.focus();returnInput.current?.select();},F7:()=>{exchangeInput.current?.focus();exchangeInput.current?.select();},F9:submit});
  const setLine=(id:string,next:string)=>{setQuantity(old=>({...old,[id]:next}));setError('');};
  const plus=(id:string)=>{const max=from(id).quantityRemaining,now=Number(quantity[id])||0;if(now>=max)setError(label(id)+' chỉ còn được trả '+max+'.');else setLine(id,String(now+1));};
  const words=term.trim().toLowerCase(),matches=words?origin.lines.filter(l=>(l.sku+' '+l.name).toLowerCase().includes(words)):[];
  function enter() {
    const exact=matches.filter(l=>l.sku.toLowerCase()===words),hits=exact.length?exact:matches,open=hits.filter(l=>l.quantityRemaining>(Number(quantity[l.invoiceLineId])||0));
    if(!hits.length)setError('Hóa đơn không có hàng '+term.trim()+'.');
    else if(hits.length===1||exact.length)plus((open[0]??hits[0]!).invoiceLineId);
    else setError('Có nhiều hàng khớp '+term.trim()+'. Chọn trong danh sách.');
  }

  const swapped=exchange.data,returned=receive.data??deliver.data;
  if(swapped)return <Done title={'Đã ghi phiếu trả '+swapped.returnCode+' và hóa đơn đổi '+swapped.invoiceCode} returnId={swapped.returnId} onClose={onClose}>
    {BigInt(swapped.refundDueVnd)>0n&&<p>{swapped.refundVoucherId?'Đã trả khách '+money(swapped.refundDueVnd)+' · Phiếu chi '+swapped.refundVoucherCode:'Chờ Admin hoàn tiền '+money(swapped.refundDueVnd)+'.'}</p>}
    {BigInt(swapped.additionalVnd)>0n&&<p>Khách đã trả thêm {money(swapped.additionalVnd)}.</p>}
    {canPrint&&<div className="work-section delivery-prints"><p className="work-hint">{printSnapshotNote}</p><PrintSnapshotLinks kind={exchange.variables?.sourceKind==='DELIVERY'?'DELIVERY_SALES_RETURN':'SALES_RETURN'} id={swapped.returnId} formats={['A4','K80']} title="Phiếu trả" label="Bản in phiếu trả"/><PrintSnapshotLinks kind="POS_INVOICE" id={swapped.invoiceId} formats={['A4','K80']} title="Hóa đơn đổi" label="Bản in hóa đơn đổi"/></div>}
  </Done>;
  if(returned)return <Done title={'Đã ghi phiếu trả '+returned.code} returnId={returned.id} onClose={onClose}>
    <p>{BigInt(returned.debtOffsetVnd)>0n&&'Đã trừ nợ '+money(returned.debtOffsetVnd)+' · '}Cần trả khách {money(returned.refundDueVnd)}</p>
    {canPrint&&<PrintSnapshotLinks kind={deliver.data?'DELIVERY_SALES_RETURN':'SALES_RETURN'} id={returned.id} formats={['A4','K80']}/>}
    {BigInt(returned.refundDueVnd)>0n&&(admin?<div className="pos-return-refund">{deliver.data?<DeliveryRefund id={returned.id}/>:<SalesRefund id={returned.id}/>}</div>:<p>Chờ Admin hoàn tiền cho khách.</p>)}
  </Done>;

  const failure=stuck&&!pending?'Chưa rõ kết quả. Hãy kiểm tra lại đúng yêu cầu, không lập phiếu mới.':actions.map(x=>x.error?.message).find(Boolean);
  return <div className="pos-body" data-view="checkout">
    {active&&find&&createPortal(<Finder label="Tìm hàng trả (F3)" term={term} change={setTerm} input={returnInput} disabled={locked} message="" onEnter={enter} onPick={plus}
      choices={matches.map(l=>({key:l.invoiceLineId,code:l.sku,name:l.name,price:money(l.unitPriceVnd)+' / '+l.unitName,stock:'Còn trả '+l.quantityRemaining+'/'+l.quantitySold,disabled:!l.quantityRemaining}))}/>,find)}
    <fieldset className="pos-sale" disabled={locked}><legend className="sr-only">Hàng trả và hàng đổi</legend>
      <div className="pos-lines">
        {error&&<p role="alert" className="pos-alert">{error}</p>}
        {copied&&<p role="status" className="pos-notice">{returnCopyNotice(copied)}</p>}
        <section className="pos-list" aria-label="Hàng khách trả"><ul>{origin.lines.map((l,index)=>{
          const id=l.invoiceLineId,mine=lines.find(x=>x.invoiceLineId===id),net=mine?lineValue(mine):0n,off=mine?BigInt(l.unitPriceVnd)*BigInt(mine.quantity)-net:0n,raw=quantity[id]??'';
          return <li key={id} className="pos-line" data-fixed="" data-off={!mine||undefined} data-over={raw!==''&&raw!=='0'&&!mine||undefined} aria-label={'Hàng trả '+label(id)}>
            <span className="pos-line-order" aria-hidden="true">{index+1}</span><span className="pos-line-sku">{l.sku}</span>
            <div className="pos-line-name"><strong>{l.name}</strong><span className="work-hint">{l.unitName} · Đã mua {l.quantitySold}{l.quantityRemaining<l.quantitySold&&' · Đã trả '+(l.quantitySold-l.quantityRemaining)}</span>
              {raw!==''&&raw!=='0'&&!mine&&<span role="alert" className="pos-alert">Chỉ còn được trả {l.quantityRemaining}.</span>}
              {mine&&<Sellable label={'Hàng còn bán được '+label(id)} checked={!damaged[id]} change={ok=>setDamaged(old=>({...old,[id]:!ok}))}/>}</div>
            <Quantity sku={label(id)} label={'Số lượng trả '+label(id)} value={raw||'0'} min={0} max={l.quantityRemaining} disabled={!l.quantityRemaining} change={next=>setLine(id,next)}/>
            <span className="pos-line-price"><span>{plain(BigInt(l.unitPriceVnd))}</span>{off>0n&&<small className="pos-line-off">−{plain(off)}</small>}</span>
            <span className="pos-line-sum">{plain(net)}</span></li>;})}</ul></section>
        <div className="pos-swap"><StockFinder warehouseId={origin.warehouseId} label="Tìm hàng đổi (F7)" active={active} disabled={locked} input={exchangeInput} add={item=>setSelected(old=>addItem(old,item))} fail={setError}/></div>
        <section className="pos-list" aria-label="Hàng đổi lấy">{exchanging?<PickedLines items={selected} change={setSelected}/>:<p className="pos-swap-empty work-hint">Khách đổi lấy hàng khác thì tìm và thêm ở đây.</p>}</section>
      </div>
    </fieldset>
    <aside className="pos-pay" aria-label="Tiền trả hàng">
      <div className="pos-head">
        <div className="pos-meta"><ListToolbarIcon name="undo"/><strong>Trả hàng</strong><span>/ {origin.invoiceCode}</span><span className="work-hint">{stamp.format(new Date(invoice.completedAt))}</span></div>
        <div className="pos-chosen"><ListToolbarIcon name="user"/><strong>{invoice.customerName??'Khách lẻ'}</strong>{invoice.customerCode&&<span className="work-hint">{invoice.customerCode}</span>}</div>
      </div>
      <div className="pos-checkout">
        <div className="pos-summary">
          <Row label="Tổng giá gốc hàng mua" count={count(lines)}>{plain(gross)}</Row>
          {gross>value&&<Row label="Giảm giá khi mua">−{plain(gross-value)}</Row>}
          <Row label="Tổng tiền hàng trả">{plain(value)}</Row>
          {preview&&BigInt(preview.debtOffsetVnd)>0n&&<Row label="Trừ nợ của hóa đơn">−{plain(BigInt(preview.debtOffsetVnd))}</Row>}
          {exchanging&&<><h3 className="pos-return-buy">Mua hàng</h3>
            <Row label="Tổng tiền hàng đổi" count={selected.reduce((n,x)=>n+(Number(x.qty)||0),0)}>{plain(total)}</Row>
            {preview&&<Row label="Trừ từ hàng trả">−{plain(BigInt(preview.creditVnd))}</Row>}</>}
          <p className="pos-row pos-due"><span>{additional>0n?'Khách cần trả':'Cần trả khách'}</span> <strong>{preview?money(additional>0n?additional:refundDue):ready?'…':money(0n)}</strong></p>
          {quote.error&&ready&&settled===key&&<p role="alert" className="pos-alert">{quote.error.message} <button type="button" className="text-link" onClick={()=>void quote.refetch()}>Tính lại</button></p>}
        </div>
        <section className="pos-payment" aria-label="Thanh toán trả hàng">
          <label className="field">Lý do trả hàng<input required maxLength={500} value={reason} disabled={locked} onChange={e=>setReason(e.target.value)}/></label>
          {additional>0n&&<>
            {method==='CASH'&&<label className="pos-row">Khách thanh toán<MoneyInput value={cash} disabled={locked} placeholder={plain(additional)} onValueChange={setCash}/></label>}
            <div className="pos-methods" role="radiogroup" aria-label="Hình thức khách trả thêm">{([['CASH','Tiền mặt'],['BANK','Chuyển khoản']] as const).map(([id,text])=><label key={id} className="work-choice"><input type="radio" name={'return-method-'+source.id} disabled={locked} checked={method===id} onChange={()=>setMethod(id)}/> {text}</label>)}</div>
            <div className="pos-tender">{method==='CASH'?<div className="pos-chips" role="group" aria-label="Gợi ý số tiền">{suggestions(additional).map(x=><button key={String(x)} type="button" disabled={locked} onClick={()=>setCash(String(x))}>{money(x)}</button>)}</div>
              :<label className="field">Tài khoản nhận<select value={bank} disabled={locked} onChange={e=>setBank(e.target.value)}><option value="">Chọn tài khoản</option>{options.data?.banks.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}</div>
            {tender&&cash&&<p role="status" className="pos-row pos-change">{tender.shortfall>0n?<>Còn thiếu <strong>{money(tender.shortfall)}</strong></>:<>Tiền thừa trả khách <strong>{money(tender.change)}</strong></>}</p>}
          </>}
          {refundDue>0n&&(!admin?<p className="work-hint">Phiếu sẽ ở trạng thái Chờ Admin hoàn tiền.</p>:exchanging?<><Funds funds={options.data?.funds??[]} value={fund} disabled={locked} change={setFund} label="Tiền trả khách từ quỹ" empty="Chưa trả tiền ngay"/>
            <p className="work-hint">Chỉ chọn quỹ khi đã chi tiền. Chưa chọn thì phiếu chờ hoàn tiền.</p></>:<p className="work-hint">Ghi hàng trả xong sẽ mở phần chọn quỹ và số tiền trả khách.</p>)}
          {options.error&&<p role="alert" className="pos-alert">{options.error.message}</p>}
          <div className="pos-submit">
            {mixed&&<p role="alert" className="pos-alert">Hàng còn bán được và hàng hỏng phải lập hai phiếu trả riêng.</p>}
            {delivery&&!shipmentId&&!exchanging&&<p role="alert" className="pos-alert">Không tìm thấy vận đơn của hóa đơn này.</p>}
            {failure&&<p role="alert" className="pos-alert">{failure}</p>}
            {preview&&!mixed&&!stuck&&<label className="work-choice"><input type="checkbox" checked={confirmed} disabled={locked} onChange={e=>setConsent(e.target.checked?consentKey:'')}/> {additional>0n?'Đã nhận hàng và thu đủ '+money(additional)
              :!exchanging||refundDue===0n?'Đã nhận đủ hàng khách trả':admin&&fund?'Đã nhận hàng và trả khách '+money(refundDue):'Đã nhận hàng, chưa trả tiền cho khách'}</label>}
            <button type="button" className="button" disabled={pending||(!stuck&&!allowed)} onClick={submit}>{pending?'Đang ghi nhận…':stuck?'Kiểm tra lại giao dịch':<>Trả hàng <span className="pos-key">(F9)</span></>}</button>
          </div>
        </section>
      </div>
    </aside>
  </div>;
}

function QuickReturn({canPrint,active,find,lock,onCompleted,onClose}:Shared) {
  const cache=useQueryClient(),options=useReturnFunds(true),input=useRef<HTMLInputElement>(null);
  const [warehouse,setWarehouse]=useState(''),[selected,setSelected]=useState<Selected[]>([]),[fund,setFund]=useState(''),[reason,setReason]=useState(''),[consent,setConsent]=useState(''),[error,setError]=useState('');
  const warehouses=options.data?.warehouses??[],warehouseId=warehouse||warehouses[0]?.id||'';
  const valid=selected.length>0&&selected.every(x=>validQty(x.qty)&&validMoney(x.refund));
  const total=sum(selected,x=>validQty(x.qty)&&validMoney(x.refund)?BigInt(x.qty)*BigInt(x.refund):0n);
  const post=useReturnAction(['pending-quick-return'],async(body:QuickBody)=>{const r=await api.POST('/api/v1/sales-returns/quick',{body});if(!r.data)throw returnError(r);return r.data;},
    async()=>{onCompleted();await Promise.all(['sales-returns','pos-items','dashboard','cashbook'].map(name=>cache.invalidateQueries({queryKey:[name]})));});
  const locked=!!post.attempt||post.isPending;
  useLock(active&&locked,lock);
  const key=JSON.stringify([warehouseId,fund,selected.map(x=>[itemKey(x),x.qty,x.refund,x.sellable])]),confirmed=valid&&!!fund&&consent===key,allowed=confirmed&&!!reason.trim()&&!!warehouseId&&!locked;
  function submit() {
    if(post.isPending)return;
    if(post.attempt){post.submit(post.attempt);return;}
    if(allowed)post.submit({requestId:crypto.randomUUID(),warehouseId,accountId:fund,reason:reason.trim(),confirmed:true,expectedValueVnd:String(total),
      lines:selected.map(x=>({productId:x.productId,unitId:x.unitId,quantity:Number(x.qty),expectedFactor:x.factor,unitRefundVnd:x.refund,sellable:x.sellable}))});
  }
  useKeys(active,{F3:()=>{input.current?.focus();input.current?.select();},F9:submit});
  if(post.data)return <Done title={'Đã ghi phiếu trả nhanh '+post.data.code} returnId={post.data.id} onClose={onClose}><p>Đã trả khách {money(post.data.returnValueVnd)}</p>
    {canPrint&&<PrintSnapshotLinks kind="SALES_RETURN" id={post.data.id} formats={['A4','K80']}/>}</Done>;
  return <div className="pos-body" data-view="checkout">
    {active&&find&&createPortal(<StockFinder warehouseId={warehouseId} label="Tìm hàng trả (F3)" quick active={active} disabled={locked} input={input} add={item=>setSelected(old=>addItem(old,item))} fail={setError}/>,find)}
    <fieldset className="pos-sale" disabled={locked}><legend className="sr-only">Hàng trả nhanh</legend><div className="pos-lines">
      {error&&<p role="alert" className="pos-alert">{error}</p>}
      <div className="pos-list">{selected.length?<PickedLines quick items={selected} change={setSelected}/>:<div className="pos-empty"><p>Chưa có hàng trả.</p><p><span className="pos-key">Nhấn F3 để tìm</span><span className="pos-touch">Tìm hàng ở ô phía trên</span>, rồi nhập giá trả lại khách.</p></div>}</div>
    </div></fieldset>
    <aside className="pos-pay" aria-label="Tiền trả hàng">
      <div className="pos-head"><div className="pos-meta"><ListToolbarIcon name="undo"/><strong>Trả hàng</strong><span className="work-hint">Không có hóa đơn gốc</span></div>
        {warehouses.length>1&&<label className="pos-source"><span>Kho</span><select value={warehouseId} disabled={locked} onChange={e=>{setWarehouse(e.target.value);setSelected([]);}}>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}</div>
      <div className="pos-checkout">
        <div className="pos-summary"><Row label="Tổng tiền hàng trả" count={selected.reduce((n,x)=>n+(Number(x.qty)||0),0)}>{plain(total)}</Row>
          <p className="pos-row pos-due"><span>Cần trả khách</span> <strong>{money(total)}</strong></p></div>
        <section className="pos-payment" aria-label="Thanh toán trả hàng">
          <Funds funds={options.data?.funds??[]} value={fund} disabled={locked} change={setFund} label="Tiền trả khách từ quỹ"/>
          <label className="field">Lý do trả hàng<input required maxLength={500} value={reason} disabled={locked} onChange={e=>setReason(e.target.value)}/></label>
          <p className="work-hint">Trả nhanh không gắn khách và không trừ công nợ.</p>
          {options.error&&<p role="alert" className="pos-alert">{options.error.message}</p>}
          <div className="pos-submit">
            {(post.error||post.attempt&&!post.isPending)&&<p role="alert" className="pos-alert">{post.attempt?'Chưa rõ kết quả. Hãy kiểm tra lại đúng yêu cầu, không lập phiếu mới.':post.error?.message}</p>}
            {valid&&!!fund&&!post.attempt&&<label className="work-choice"><input type="checkbox" checked={confirmed} disabled={locked} onChange={e=>setConsent(e.target.checked?key:'')}/> Đã nhận hàng và trả khách {money(total)}</label>}
            <button type="button" className="button" disabled={post.isPending||(!post.attempt&&!allowed)} onClick={submit}>{post.isPending?'Đang ghi nhận…':post.attempt?'Kiểm tra lại giao dịch':<>Trả hàng <span className="pos-key">(F9)</span></>}</button>
          </div>
        </section>
      </div>
    </aside>
  </div>;
}
