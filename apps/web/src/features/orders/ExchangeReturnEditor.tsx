import type {ExchangeSeed} from './SalesReturnSource.js';
import {useEffect,useImperativeHandle,useRef,useState,type ReactNode,type Ref} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {Link} from 'react-router';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {MoneyInput} from '../../app/MoneyInput.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {returnedValue} from './SalesDiscountControl.js';
import {ReturnActionError,useReturnAction} from './return-action-error.js';

type ExchangeBody=paths['/api/v1/sales-returns/exchange']['post']['requestBody']['content']['application/json'];
type QuickBody=paths['/api/v1/sales-returns/quick']['post']['requestBody']['content']['application/json'];
type PreviewBody=paths['/api/v1/sales-returns/exchange-preview']['post']['requestBody']['content']['application/json'];
type Items=paths['/api/v1/sales-returns/exchange-items']['get']['responses'][200]['content']['application/json']['items'];
type Pick=Items[number];
type Selected=Pick&{qty:string;refund:string;sellable:boolean};
const validQty=(value:string)=>/^[1-9]\d*$/u.test(value)&&Number.isSafeInteger(Number(value))&&Number(value)<=2147483647;
const validMoney=(value:string)=>/^(0|[1-9]\d{0,17})$/u.test(value);
const itemKey=(item:Pick)=>item.productId+'/'+item.unitId;
const money=(amount:string|bigint)=>formatVnd(String(amount));
const errorMessage=(r:{error?:{detail?:string};response:Response})=>new ReturnActionError(r.error?.detail??'Không xác minh được giao dịch.',r.response.status>=500||[401,403,408,429].includes(r.response.status));
function useOptions(enabled:boolean){
  return useQuery({queryKey:['exchange-options'],enabled,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/exchange-options',{signal});
    if(!r.data)throw new Error('Không tải được lựa chọn đổi/trả hàng.');
    return r.data;
  }});
}
type Options=NonNullable<ReturnType<typeof useOptions>['data']>;
function Funds({funds,value,change,label='Quỹ hoàn tiền',empty='Chọn quỹ'}:{funds:Options['funds'];value:string;change:(v:string)=>void;label?:string;empty?:string}){
  return <label className="field">{label}<select value={value} onChange={e=>change(e.target.value)}><option value="">{empty}</option>
    {funds.map(f=><option key={f.id} value={f.id}>{f.kind==='CASH'?'Tiền mặt: ':'Chuyển khoản: '}{f.name}</option>)}</select></label>;
}
/** Kết quả hoặc giao dịch chưa rõ, nằm trên hai cột của form. */
function Notice({tone,children}:{tone:'success'|'error';children:ReactNode}){
  return <div className="work-notice return-notice" data-tone={tone} role={tone==='error'?'alert':'status'}>{children}</div>;
}
function ItemPicker({warehouseId,selected,change,quick=false,active}:{warehouseId:string;selected:Selected[];change:(items:Selected[])=>void;quick?:boolean;active:boolean}){
  const [search,setSearch]=useState('');
  const choices=useQuery({queryKey:['exchange-items',warehouseId,search],enabled:active&&!!warehouseId&&!!search.trim(),retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/exchange-items',{signal,params:{query:{warehouseId,q:search.trim(),pageSize:20}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tìm được hàng.');
    return r.data.items;
  }});
  function add(item:Pick){
    if(!quick&&item.unitPriceVnd===null)return;
    const existing=selected.find(x=>itemKey(x)===itemKey(item));
    const next=existing?selected.map(x=>x===existing?{...x,qty:String((Number(x.qty)||0)+1)}:x):[...selected,{...item,qty:'1',refund:'',sellable:true}];
    change(next);setSearch('');
  }
  function update(index:number,value:Partial<Selected>){change(selected.map((x,i)=>i===index?{...x,...value}:x));}
  const title=quick?'Hàng trả nhanh':'Hàng đổi lấy';
  return <section className="return-group" aria-label={title}>
    <div className="return-group-head"><h2>{title}</h2>
      <label className="field">Tìm {quick?'hàng trả nhanh':'hàng đổi'}<input type="search" value={search} disabled={!warehouseId} onChange={e=>setSearch(e.target.value)} placeholder="Mã hoặc tên hàng"/></label>
      {choices.isLoading&&<p role="status">Đang tìm hàng…</p>}{choices.error&&<p role="alert">{choices.error.message}</p>}
      {choices.data&&search&&<div className="work-inset receipt-entry-results">{choices.data.length?choices.data.map(item=>
        <button type="button" key={itemKey(item)} className="return-choice" disabled={!quick&&item.unitPriceVnd===null} onClick={()=>add(item)}>
          <strong>{item.name}</strong>{!quick&&<span>{item.unitPriceVnd===null?'Chưa có giá':money(item.unitPriceVnd)}</span>}
          <small>{item.sku} · {item.unitName}{!quick&&' · Tồn '+item.onHand+(item.factor>1?' đơn vị cơ bản':'')}</small></button>):<p>Không tìm thấy hàng.</p>}</div>}
    </div>
    {selected.length>0&&<table className="work-table" aria-label={quick?'Dòng trả nhanh':'Dòng hàng đổi'}>
      <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Số lượng</th><th scope="col" className="numeric">{quick?'Giá hoàn':'Đơn giá'}</th>
        {quick?<th scope="col">Còn bán được</th>:<th scope="col" className="numeric">Thành tiền</th>}<th scope="col"><span className="sr-only">Bỏ dòng</span></th></tr></thead>
      <tbody>{selected.map((item,i)=><tr key={itemKey(item)}><td className="receipt-entry-sku"><span>{item.sku}</span></td><td className="receipt-entry-name"><strong>{item.name}</strong></td><td className="receipt-entry-unit">{item.unitName}</td>
        <td className="numeric" data-label="Số lượng"><input className="receipt-entry-quantity" type="number" min={1} max={2147483647} step={1} aria-label={'Số lượng '+(quick?'trả nhanh ':'đổi ')+item.sku} value={item.qty} onChange={e=>update(i,{qty:e.target.value})}/></td>
        <td className="numeric" data-label={quick?'Giá hoàn':'Đơn giá'}>{quick?<MoneyInput className="receipt-entry-price" aria-label={'Giá hoàn '+item.sku} value={item.refund} onValueChange={refund=>update(i,{refund})}/>:money(item.unitPriceVnd??'0')}</td>
        {quick?<td data-label="Còn bán được"><input type="checkbox" aria-label={'Hàng còn bán được '+item.sku} checked={item.sellable} onChange={e=>update(i,{sellable:e.target.checked})}/></td>
          :<td className="numeric" data-label="Thành tiền">{validQty(item.qty)&&item.unitPriceVnd!==null?money(BigInt(item.qty)*BigInt(item.unitPriceVnd)):'—'}</td>}
        <td className="receipt-entry-remove"><button type="button" aria-label={'Bỏ '+item.sku} title="Bỏ dòng" onClick={()=>change(selected.filter((_,index)=>index!==i))}><ListToolbarIcon name="trash"/></button></td></tr>)}</tbody></table>}
  </section>;
}
/** Form giữ nguyên khi quay về danh sách; `begin` mở form và mang theo hàng trả đang lập nếu có. */
export function ExchangeReturnEditor({admin,canPrint,seed,active,begin,onOpen,onCompleted}:{admin:boolean;canPrint:boolean;seed?:ExchangeSeed|null;active:boolean;begin?:Ref<()=>void>;onOpen:()=>void;onCompleted?:()=>void}){
  const searchField=useRef<HTMLInputElement>(null);
  const [kind,setKind]=useState<'POS'|'DELIVERY'>('POS'),[search,setSearch]=useState(''),[term,setTerm]=useState(''),[picked,setPicked]=useState<string>();
  const [quantity,setQuantity]=useState<Record<string,string>>({}),[damaged,setDamaged]=useState<Record<string,boolean>>({});
  const [selected,setSelected]=useState<Selected[]>([]),[reason,setReason]=useState(''),[fund,setFund]=useState(''),[bank,setBank]=useState(''),[method,setMethod]=useState<'CASH'|'BANK'>('CASH'),[confirm,setConfirm]=useState(false);
  const options=useOptions(active);
  const client=useQueryClient();
  const invoices=useQuery({queryKey:['exchange-invoices',kind,term],enabled:active&&!!term,retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{sourceKind:kind,code:term,pageSize:10}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tìm được hóa đơn.');
    return r.data.items;
  }});
  const invoiceId=picked??invoices.data?.find(x=>x.code.toUpperCase()===term.toUpperCase())?.id??'';
  const source=useQuery({queryKey:['exchange-source',kind,invoiceId],enabled:!!invoiceId&&active,retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/exchange-source',{signal,params:{query:{sourceKind:kind,invoiceId}}});
    if(!r.data)throw new Error(r.error?.detail??'Hóa đơn không đủ điều kiện.');
    return r.data;
  }});
  const returnLines=(source.data?.lines??[]).flatMap(l=>validQty(quantity[l.invoiceLineId]??'')&&Number(quantity[l.invoiceLineId])<=l.quantityRemaining?[{invoiceLineId:l.invoiceLineId,quantity:Number(quantity[l.invoiceLineId]),sellable:!damaged[l.invoiceLineId]}]:[]);
  const returnValid=returnLines.length>0&&Object.values(quantity).filter(x=>x!==''&&x!=='0').length===returnLines.length;
  const totalReturn=returnLines.reduce((n,x)=>{const src=source.data!.lines.find(l=>l.invoiceLineId===x.invoiceLineId)!;return n+returnedValue(src.netVnd,src.quantitySold,src.quantityRemaining,x.quantity);},0n);
  const newValid=selected.length>0&&selected.every(x=>validQty(x.qty)&&x.unitPriceVnd!==null);
  const newTotal=selected.reduce((n,x)=>n+(validQty(x.qty)&&x.unitPriceVnd!==null?BigInt(x.qty)*BigInt(x.unitPriceVnd):0n),0n);
  const body:PreviewBody={sourceKind:kind,invoiceId,lines:returnLines,expectedValueVnd:String(totalReturn),expectedNewTotalVnd:String(newTotal)};
  const fingerprint=JSON.stringify([body,selected.map(x=>[itemKey(x),x.qty,x.factor,x.unitPriceVnd])]);
  const quote=useMutation({mutationFn:async({input,key}:{input:PreviewBody;key:string})=>{
    const r=await api.POST('/api/v1/sales-returns/exchange-preview',{body:input});if(!r.data)throw new Error(r.error?.detail??'Không tính được tiền đổi.');return {...r.data,key};
  },onSuccess:()=>setConfirm(false)});
  const preview=quote.data?.key===fingerprint?quote.data:undefined;
  function reset(){setQuantity({});setDamaged({});setSelected([]);setReason('');setConfirm(false);setFund('');setBank('');quote.reset();}
  const transaction=useReturnAction(['pending-sales-exchange'],async (input:ExchangeBody)=>{
    const r=await api.POST('/api/v1/sales-returns/exchange',{body:input});if(!r.data)throw errorMessage(r);return r.data;
  },async()=>{
    reset();onCompleted?.();await Promise.all(['sales-returns','invoices','invoice','exchange-source','sales-return-options','pos-items','dashboard','cashbook'].map(key=>client.invalidateQueries({queryKey:[key]})));
  });
  const locked=!!transaction.attempt||transaction.isPending;
  function find(){setTerm(search.trim());setPicked(undefined);reset();transaction.reset();}
  function start(){
    if(!active&&seed&&!client.getQueryData(['pending-sales-exchange'])){
      setKind('POS');setPicked(seed.invoiceId);setSearch(seed.invoiceCode);setTerm(seed.invoiceCode);
      setQuantity(seed.quantities);setDamaged(Object.fromEntries(Object.keys(seed.quantities).map(k=>[k,seed.damaged])));
      setReason(seed.reason);if(seed.invoiceId!==invoiceId)setSelected([]);setConfirm(false);
    }
    onOpen();searchField.current?.focus();
  }
  useImperativeHandle(begin,()=>start);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='F7'){e.preventDefault();start();}};
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  });
  useEffect(()=>{if(active)searchField.current?.focus();},[active]);
  const additional=BigInt(preview?.additionalVnd??0),refundDue=BigInt(preview?.refundDueVnd??0);
  return <>
    {transaction.attempt&&<Notice tone="error">Chưa xác minh kết quả đổi hàng. Không lập phiếu mới. <button type="button" className="button" disabled={transaction.isPending} onClick={()=>transaction.submit(transaction.attempt!)}>Kiểm tra lại giao dịch đổi</button></Notice>}
    {active&&options.error&&<Notice tone="error">{options.error.message}</Notice>}
    {active&&!transaction.attempt&&transaction.error&&<Notice tone="error">{transaction.error.message}</Notice>}
    {active&&transaction.data&&<Notice tone="success"><p>Đã ghi phiếu trả {transaction.data.returnCode} và <Link className="text-link" to={'/orders/invoices?id='+transaction.data.invoiceId}>hóa đơn mới {transaction.data.invoiceCode}</Link>.</p>
      {BigInt(transaction.data.refundDueVnd)>0n&&!transaction.data.refundVoucherId&&<p>Chờ Admin hoàn tiền {money(transaction.data.refundDueVnd)}.</p>}
      {canPrint&&<><PrintSnapshotLinks kind={transaction.variables?.sourceKind==='DELIVERY'?'DELIVERY_SALES_RETURN':'SALES_RETURN'} id={transaction.data.returnId} formats={['A4','K80']}/><PrintSnapshotLinks kind="POS_INVOICE" id={transaction.data.invoiceId} formats={['A4','K80']}/></>}
    </Notice>}
    <div className="work-body" hidden={!active}>
      <fieldset disabled={locked} className="work-frame receipt-entry-lines" aria-label="Hàng trả và hàng đổi">
        <div className="return-source">
          <label className="field">Nguồn bán<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setPicked(undefined);setTerm('');reset();}}><option value="POS">Tại quầy</option><option value="DELIVERY">Giao hàng đã đối soát COD</option></select></label>
          <label className="field">Mã hóa đơn đổi<input ref={searchField} value={search} maxLength={100} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();find();}}}/></label>
          <button type="button" className="button secondary" onClick={find}>Tìm hóa đơn đổi</button>
          {!!invoices.data?.length&&<label className="field">Chọn hóa đơn đổi<select value={invoiceId} onChange={e=>{setPicked(e.target.value);reset();}}><option value="">Chọn hóa đơn</option>{invoices.data.map(x=><option key={x.id} value={x.id}>{x.code}</option>)}</select></label>}
          {invoices.error&&<p role="alert">{invoices.error.message}</p>}{source.error&&<p role="alert">{source.error.message}</p>}
          {source.isLoading&&<p role="status">Đang đối chiếu nguồn…</p>}
        </div>
        <div className="work-scroll">{source.data?<>
          <section className="return-group" aria-label="Hàng trả khi đổi"><div className="return-group-head"><h2>Hàng khách trả từ {source.data.invoiceCode}</h2></div>
            <table className="work-table"><thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Đơn giá</th><th scope="col" className="numeric">Còn trả</th><th scope="col" className="numeric">Số lượng trả</th><th scope="col">Còn bán được</th></tr></thead>
              <tbody>{source.data.lines.map((l,index)=><tr key={l.invoiceLineId}><td className="receipt-entry-sku"><span>{l.sku}</span></td><td className="receipt-entry-name"><strong>{l.name}</strong></td><td className="receipt-entry-unit">{l.unitName}</td>
                <td className="numeric" data-label="Đơn giá">{formatVnd(l.unitPriceVnd)}</td><td className="numeric" data-label="Còn trả">{l.quantityRemaining}</td>
                <td className="numeric" data-label="Số lượng trả"><input className="receipt-entry-quantity" type="number" min={0} max={l.quantityRemaining} step={1} disabled={!l.quantityRemaining} aria-label={'SL đổi trả '+l.sku+((source.data?.lines.filter(x=>x.sku===l.sku).length??0)>1?' dòng '+(index+1):'')} value={quantity[l.invoiceLineId]??''} onChange={e=>{setQuantity({...quantity,[l.invoiceLineId]:e.target.value});setConfirm(false);}}/></td>
                <td data-label="Còn bán được"><input type="checkbox" aria-label={'Hàng đổi còn bán được '+l.sku+((source.data?.lines.filter(x=>x.sku===l.sku).length??0)>1?' dòng '+(index+1):'')} checked={!damaged[l.invoiceLineId]} onChange={e=>{setDamaged({...damaged,[l.invoiceLineId]:!e.target.checked});setConfirm(false);}}/></td></tr>)}</tbody></table>
          </section>
          <ItemPicker warehouseId={source.data.warehouseId} selected={selected} change={x=>{setSelected(x);setConfirm(false);}} active={active}/>
        </>:!source.isLoading&&!source.error&&<p className="work-state">{invoices.data&&!invoices.data.length?'Không tìm thấy hóa đơn khớp mã.':'Nhập mã hóa đơn để chọn hàng khách trả và hàng đổi lấy.'}</p>}</div>
      </fieldset>
      {source.data&&<section className="work-frame receipt-entry-side" aria-label="Quyết toán đổi hàng">
        <fieldset disabled={locked} className="receipt-entry-fields">
          <dl className="work-totals"><div><dt>Giá trị hàng trả</dt><dd>{money(totalReturn)}</dd></div><div><dt>Tiền hàng đổi lấy</dt><dd>{money(newTotal)}</dd></div>
            {preview&&<><div><dt>Trừ nợ hóa đơn cũ</dt><dd>{money(preview.debtOffsetVnd)}</dd></div><div><dt>Trừ vào hóa đơn mới</dt><dd>{money(preview.creditVnd)}</dd></div></>}</dl>
          <label className="field">Lý do đổi hàng<input maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);setConfirm(false);}}/></label>
          {additional>0n&&<label className="field">Hình thức khách trả thêm<select value={method} onChange={e=>{setMethod(e.target.value as typeof method);setConfirm(false);}}><option value="CASH">Tiền mặt</option><option value="BANK">Chuyển khoản</option></select></label>}
          {additional>0n&&method==='BANK'&&<label className="field">Tài khoản nhận<select value={bank} onChange={e=>{setBank(e.target.value);setConfirm(false);}}><option value="">Chọn tài khoản</option>{options.data?.banks.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>}
          {refundDue>0n&&(admin?<><Funds funds={options.data?.funds??[]} value={fund} change={v=>{setFund(v);setConfirm(false);}} empty="Chưa hoàn tiền ngay"/><p className="work-hint">Chỉ chọn quỹ khi đã chi tiền. Chưa chọn thì phiếu ở trạng thái Chờ Admin hoàn tiền.</p></>:<p role="status">Chờ Admin hoàn tiền.</p>)}
          {quote.error&&<p role="alert">{quote.error.message}</p>}
        </fieldset>
        <div className="receipt-entry-foot">{preview?<>
          <dl className="receipt-entry-money" data-total><div><dt>{additional>0n?'Khách trả thêm':refundDue>0n?'Hoàn lại khách':'Chênh lệch'}</dt><dd>{money(additional>0n?additional:refundDue)}</dd></div></dl>
          <label className="work-choice"><input type="checkbox" disabled={locked} checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> {additional>0n?'Đã nhận hàng và thu đủ số tiền trên':refundDue===0n?'Đã nhận hàng, không thu hay chi thêm':admin&&fund?'Đã nhận hàng và chi đủ số tiền trên':'Đã nhận hàng, chưa hoàn tiền cho khách'}</label>
          <button className="button" type="button" disabled={locked||!confirm||!reason.trim()||(additional>0n&&method==='BANK'&&!bank)}
            onClick={()=>transaction.submit({...body,requestId:crypto.randomUUID(),expectedDebtOffsetVnd:preview.debtOffsetVnd,expectedCreditVnd:preview.creditVnd,
              cashTenderVnd:method==='CASH'?preview.additionalVnd:'0',bankVnd:method==='BANK'?preview.additionalVnd:'0',...(method==='BANK'&&additional>0n&&{bankAccountId:bank}),
              ...(admin&&fund&&refundDue>0n&&{refundAccountId:fund}),confirmed:true,reason:reason.trim(),
              newLines:selected.map(x=>({productId:x.productId,unitId:x.unitId,quantity:Number(x.qty),expectedFactor:x.factor,expectedUnitPriceVnd:x.unitPriceVnd!}))})}>Ghi nhận đổi hàng</button>
        </>:<>
          <p className="receipt-caption">{returnValid&&newValid?'Tính chênh lệch để biết khách trả thêm hay được hoàn bao nhiêu.':'Nhập số lượng trả và chọn hàng đổi lấy trước.'}</p>
          <button type="button" className="button" disabled={locked||!returnValid||!newValid||quote.isPending} onClick={()=>quote.mutate({input:body,key:fingerprint})}>Tính chênh lệch</button>
        </>}</div>
      </section>}
    </div>
  </>;
}

export function QuickReturnEditor({canPrint,active}:{canPrint:boolean;active:boolean}){
  const [warehouse,setWarehouse]=useState(''),[selected,setSelected]=useState<Selected[]>([]),[fund,setFund]=useState(''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
  const options=useOptions(active),client=useQueryClient();
  const warehouseId=warehouse||options.data?.warehouses[0]?.id||'';
  const valid=selected.length>0&&selected.every(x=>validQty(x.qty)&&validMoney(x.refund));
  const total=selected.reduce((n,x)=>n+(validQty(x.qty)&&validMoney(x.refund)?BigInt(x.qty)*BigInt(x.refund):0n),0n);
  const tx=useReturnAction(['pending-quick-return'],async (body:QuickBody)=>{const r=await api.POST('/api/v1/sales-returns/quick',{body});if(!r.data)throw errorMessage(r);return r.data;},async()=>{
    setSelected([]);setReason('');setConfirmed(false);await Promise.all(['sales-returns','pos-items','dashboard','cashbook'].map(key=>client.invalidateQueries({queryKey:[key]})));
  });
  const locked=!!tx.attempt||tx.isPending;
  return <>
    {tx.attempt&&<Notice tone="error">Chưa xác minh giao dịch. <button type="button" className="button" disabled={tx.isPending} onClick={()=>tx.submit(tx.attempt!)}>Kiểm tra lại trả nhanh</button></Notice>}
    {active&&options.error&&<Notice tone="error">{options.error.message}</Notice>}
    {active&&!tx.attempt&&tx.error&&<Notice tone="error">{tx.error.message}</Notice>}
    {active&&tx.data&&<Notice tone="success"><p>Đã ghi phiếu trả nhanh {tx.data.code}.</p>{canPrint&&<PrintSnapshotLinks kind="SALES_RETURN" id={tx.data.id} formats={['A4','K80']}/>}</Notice>}
    <div className="work-body" hidden={!active}>
      <fieldset disabled={locked} className="work-frame receipt-entry-lines" aria-label="Dòng hàng trả nhanh"><div className="work-scroll">
        <ItemPicker warehouseId={warehouseId} selected={selected} change={x=>{setSelected(x);setConfirmed(false);if(tx.data)tx.reset();}} quick active={active}/>
        {!selected.length&&<p className="work-state">Tìm và chọn hàng khách trả, rồi nhập giá hoàn.</p>}
      </div></fieldset>
      <section className="work-frame receipt-entry-side" aria-label="Thông tin trả nhanh">
        <fieldset disabled={locked} className="receipt-entry-fields">
          <label className="field">Kho nhận<select value={warehouseId} onChange={e=>{setWarehouse(e.target.value);setSelected([]);setConfirmed(false);}}><option value="">Chọn kho</option>{options.data?.warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
          <Funds funds={options.data?.funds??[]} value={fund} change={v=>{setFund(v);setConfirmed(false);}} label="Quỹ trả nhanh"/>
          <label className="field">Lý do trả nhanh<input required value={reason} maxLength={500} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label>
          <p className="work-hint">Không trừ công nợ của khách. Hàng hỏng không cộng vào tồn bán được.</p>
        </fieldset>
        <div className="receipt-entry-foot">
          <dl className="receipt-entry-money" data-total><div><dt>Hoàn lại khách</dt><dd>{money(total)}</dd></div></dl>
          <label className="work-choice"><input type="checkbox" disabled={locked} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Đã nhận hàng và hoàn đúng số tiền trên</label>
          <button type="button" className="button" disabled={locked||!confirmed||!valid||!reason.trim()||!fund||!warehouseId} onClick={()=>tx.submit({
            requestId:crypto.randomUUID(),warehouseId,accountId:fund,reason:reason.trim(),confirmed:true,expectedValueVnd:String(total),
            lines:selected.map(x=>({productId:x.productId,unitId:x.unitId,quantity:Number(x.qty),expectedFactor:x.factor,unitRefundVnd:x.refund,sellable:x.sellable})),
          })}>Ghi nhận trả nhanh</button>
        </div>
      </section>
    </div>
  </>;
}

export function ExchangeRefundEditor({id,amountVnd}:{id:string;amountVnd?:string|undefined}){
  const options=useOptions(true),client=useQueryClient();
  const [fund,setFund]=useState(''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
  type Refund=paths['/api/v1/sales-returns/exchanges/{id}/refund']['post']['requestBody']['content']['application/json'];
  const tx=useReturnAction(['pending-exchange-refund',id],async(body:Refund)=>{
    const r=await api.POST('/api/v1/sales-returns/exchanges/{id}/refund',{params:{path:{id}},body});if(!r.data)throw errorMessage(r);return r.data;
  },async()=>{await Promise.all(['sales-return','sales-returns','cashbook','dashboard'].map(key=>client.invalidateQueries({queryKey:[key]})));});
  return <div className="work-form">
    {tx.attempt?<p role="alert">Chưa xác minh khoản chi. <button className="button" type="button" disabled={tx.isPending} onClick={()=>tx.submit(tx.attempt!)}>Kiểm tra lại khoản hoàn đổi</button></p>:<>
      <p>{amountVnd===undefined?'Hoàn hết số tiền còn lại qua một phiếu chi.':<>Còn phải hoàn <strong className="return-due">{money(amountVnd)}</strong>, chi hết trong một phiếu.</>}</p>
      <div className="work-fields"><Funds funds={options.data?.funds??[]} value={fund} change={v=>{setFund(v);setConfirmed(false);}}/>
      <label className="field">Lý do hoàn<input value={reason} maxLength={500} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label></div>
      <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Đã hoàn đúng số tiền còn lại</label>
      <div><button className="button" type="button" disabled={!confirmed||!fund||!reason.trim()||tx.isPending} onClick={()=>tx.submit({requestId:crypto.randomUUID(),accountId:fund,reason:reason.trim(),confirmedDisbursed:true})}>Xác nhận hoàn tiền đổi hàng</button></div>
    </>}
    {tx.error&&!tx.attempt&&<p role="alert">{tx.error.message}</p>}{options.error&&<p role="alert">{options.error.message}</p>}
    {tx.data&&<p role="status">Đã ghi phiếu chi {tx.data.code}.</p>}
  </div>;
}
