import type {ExchangeSeed} from './SalesReturnSource.js';
import {useEffect,useRef,useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {Link} from 'react-router';
import {formatVnd} from '../cashbook/cashbook-request.js';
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
function Funds({funds,value,change,label='Quỹ hoàn tiền'}:{funds:Options['funds'];value:string;change:(v:string)=>void;label?:string}){
  return <label className="field">{label}<select value={value} onChange={e=>change(e.target.value)}><option value="">Chọn quỹ</option>
    {funds.map(f=><option key={f.id} value={f.id}>{f.kind==='CASH'?'Tiền mặt: ':'Chuyển khoản: '}{f.name}</option>)}</select></label>;
}
function ItemPicker({warehouseId,selected,change,quick=false,disabled=false}:{warehouseId:string;selected:Selected[];change:(items:Selected[])=>void;quick?:boolean;disabled?:boolean}){
  const [search,setSearch]=useState('');
  const choices=useQuery({queryKey:['exchange-items',warehouseId,search],enabled:!!warehouseId&&!!search.trim()&&!disabled,retry:false,queryFn:async({signal})=>{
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
  return <fieldset disabled={disabled||!warehouseId}><legend>{quick?'Hàng trả nhanh':'Hàng đổi (F7)'}</legend>
    <label className="field">Tìm {quick?'hàng trả nhanh':'hàng đổi'}<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Mã hoặc tên hàng"/></label>
    {choices.isLoading&&<p role="status">Đang tìm hàng…</p>}{choices.error&&<p role="alert">{choices.error.message}</p>}
    {choices.data&&search&&<div className="work-inset">{choices.data.length?choices.data.map(item=><p key={itemKey(item)}>
      <button type="button" className="button secondary" disabled={!quick&&item.unitPriceVnd===null} onClick={()=>add(item)}>{item.sku} · {item.name} · {item.unitName}{!quick&&' · '+(item.unitPriceVnd===null?'Chưa có giá':money(item.unitPriceVnd))}</button>
      {!quick&&<span> Tồn cơ sở: {item.onHand}</span>}</p>):<p>Không tìm thấy hàng.</p>}</div>}
    {selected.length>0&&<div className="work-inset" tabIndex={0} role="region" aria-label={quick?'Dòng trả nhanh':'Dòng hàng đổi'}><table className="work-table">
      <thead><tr><th scope="col">Hàng</th><th scope="col">Đơn vị</th><th scope="col">Số lượng</th><th scope="col">{quick?'Giá hoàn / đơn vị':'Đơn giá'}</th>{quick&&<th scope="col">Còn bán được</th>}<th scope="col">Thao tác</th></tr></thead>
      <tbody>{selected.map((item,i)=><tr key={itemKey(item)}><td>{item.sku} · {item.name}</td><td>{item.unitName}</td>
        <td><input className="work-cell-input" type="number" min={1} max={2147483647} step={1} aria-label={'Số lượng '+(quick?'trả nhanh ':'đổi ')+item.sku} value={item.qty} onChange={e=>update(i,{qty:e.target.value})}/></td>
        <td>{quick?<input className="work-cell-input" inputMode="numeric" aria-label={'Giá hoàn '+item.sku} value={item.refund} onChange={e=>update(i,{refund:e.target.value})}/>:money(item.unitPriceVnd??'0')}</td>
        {quick&&<td><input type="checkbox" aria-label={'Hàng còn bán được '+item.sku} checked={item.sellable} onChange={e=>update(i,{sellable:e.target.checked})}/></td>}
        <td><button className="button secondary" type="button" aria-label={'Bỏ '+item.sku} onClick={()=>change(selected.filter((_,index)=>index!==i))}>Bỏ</button></td></tr>)}</tbody></table></div>}
  </fieldset>;
}
export function ExchangeReturnEditor({admin,canPrint,seed,onCompleted}:{admin:boolean;canPrint:boolean;seed?:ExchangeSeed|null;onCompleted?:()=>void}){
  const details=useRef<HTMLDetailsElement>(null),searchField=useRef<HTMLInputElement>(null);
  const [open,setOpen]=useState(false);
  const [kind,setKind]=useState<'POS'|'DELIVERY'>('POS'),[search,setSearch]=useState(''),[term,setTerm]=useState(''),[invoiceId,setId]=useState('');
  const [quantity,setQuantity]=useState<Record<string,string>>({}),[damaged,setDamaged]=useState<Record<string,boolean>>({});
  const [selected,setSelected]=useState<Selected[]>([]),[reason,setReason]=useState(''),[fund,setFund]=useState(''),[bank,setBank]=useState(''),[method,setMethod]=useState<'CASH'|'BANK'>('CASH'),[confirm,setConfirm]=useState(false);
  const options=useOptions(open);
  const client=useQueryClient();
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.key!=='F7')return;
      e.preventDefault();
      if(details.current&&!details.current.contains(document.activeElement)&&seed&&!client.getQueryData(['pending-sales-exchange'])){
        setKind('POS');setId(seed.invoiceId);setSearch(seed.invoiceCode);setTerm(seed.invoiceCode);
        setQuantity(seed.quantities);setDamaged(Object.fromEntries(Object.keys(seed.quantities).map(k=>[k,seed.damaged])));
        setReason(seed.reason);if(seed.invoiceId!==invoiceId)setSelected([]);setConfirm(false);
      }
      if(details.current)details.current.open=true;
      setOpen(true);searchField.current?.focus();
    };
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[seed,invoiceId,client]);
  const invoices=useQuery({queryKey:['exchange-invoices',kind,term],enabled:open&&!!term,retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{sourceKind:kind,code:term,pageSize:10}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tìm được hóa đơn.');
    return r.data.items;
  }});
  const source=useQuery({queryKey:['exchange-source',kind,invoiceId],enabled:!!invoiceId&&open,retry:false,queryFn:async({signal})=>{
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
  return <details ref={details} className="work-fold" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Đổi hàng (F7)</summary>
    <div className="work-form">
      {transaction.attempt&&<div role="alert">Chưa xác minh kết quả đổi hàng. Không lập phiếu mới. <button type="button" className="button" disabled={transaction.isPending} onClick={()=>transaction.submit(transaction.attempt!)}>Kiểm tra lại giao dịch đổi</button></div>}
      <fieldset disabled={locked}><legend>Hóa đơn nguồn</legend>
        <label className="field">Nguồn bán<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setId('');setTerm('');reset();}}><option value="POS">Tại quầy</option><option value="DELIVERY">Giao hàng đã đối soát COD</option></select></label>
        <div className="work-inline"><label className="field">Mã hóa đơn đổi<input ref={searchField} value={search} maxLength={100} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setTerm(search.trim());setId('');reset();}}}/></label>
        <button type="button" className="button secondary" onClick={()=>{setTerm(search.trim());setId('');reset();}}>Tìm hóa đơn đổi</button></div>
        {invoices.data&&<label className="field">Chọn hóa đơn đổi<select value={invoiceId} onChange={e=>{setId(e.target.value);reset();}}><option value="">Chọn hóa đơn</option>{invoices.data.map(x=><option key={x.id} value={x.id}>{x.code}</option>)}</select></label>}
        {invoices.error&&<p role="alert">{invoices.error.message}</p>}{source.error&&<p role="alert">{source.error.message}</p>}
        {source.isLoading&&<p role="status">Đang đối chiếu nguồn…</p>}
      </fieldset>
      {source.data&&<>
        <fieldset disabled={locked}><legend>Hàng trả từ {source.data.invoiceCode}</legend>
          <div className="work-inset" tabIndex={0} role="region" aria-label="Hàng trả khi đổi"><table className="work-table"><thead><tr><th scope="col">Hàng</th><th scope="col">Còn trả</th><th scope="col">SL trả</th><th scope="col">Còn bán được</th></tr></thead>
          <tbody>{source.data.lines.map(l=><tr key={l.invoiceLineId}><td>{l.sku} · {l.name} · {l.unitName}</td><td>{l.quantityRemaining}</td><td>
            <input className="work-cell-input" type="number" min={0} max={l.quantityRemaining} step={1} disabled={!l.quantityRemaining} aria-label={'SL đổi trả '+l.sku} value={quantity[l.invoiceLineId]??''} onChange={e=>{setQuantity({...quantity,[l.invoiceLineId]:e.target.value});setConfirm(false);}}/></td>
            <td><input type="checkbox" aria-label={'Hàng đổi còn bán được '+l.sku} checked={!damaged[l.invoiceLineId]} onChange={e=>{setDamaged({...damaged,[l.invoiceLineId]:!e.target.checked});setConfirm(false);}}/></td></tr>)}</tbody>
          </table></div>
        </fieldset>
        <ItemPicker warehouseId={source.data.warehouseId} selected={selected} change={x=>{setSelected(x);setConfirm(false);}} disabled={locked}/>
        <fieldset disabled={locked}><legend>Quyết toán đổi hàng</legend>
          <p>Giá trị trả: <strong>{money(totalReturn)}</strong> · Hàng mới: <strong>{money(newTotal)}</strong></p>
          <button type="button" className="button secondary" disabled={!returnValid||!newValid||quote.isPending} onClick={()=>quote.mutate({input:body,key:fingerprint})}>Tính chênh lệch</button>
          {quote.error&&<p role="alert">{quote.error.message}</p>}
          {preview&&<>
            <dl className="work-facts"><div><dt>Cấn nợ hóa đơn cũ</dt><dd>{money(preview.debtOffsetVnd)}</dd></div><div><dt>Bù hóa đơn mới (không thu/chi)</dt><dd>{money(preview.creditVnd)}</dd></div><div><dt>Khách trả thêm</dt><dd>{money(preview.additionalVnd)}</dd></div><div><dt>Shop hoàn khách</dt><dd>{money(preview.refundDueVnd)}</dd></div></dl>
            {BigInt(preview.additionalVnd)>0n&&<label className="field">Hình thức khách trả thêm<select value={method} onChange={e=>{setMethod(e.target.value as typeof method);setConfirm(false);}}><option value="CASH">Tiền mặt</option><option value="BANK">Chuyển khoản</option></select></label>}
            {BigInt(preview.additionalVnd)>0n&&method==='BANK'&&<label className="field">Tài khoản nhận<select value={bank} onChange={e=>{setBank(e.target.value);setConfirm(false);}}><option value="">Chọn tài khoản</option>{options.data?.banks.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>}
            {BigInt(preview.refundDueVnd)>0n&&(admin?<><Funds funds={options.data?.funds??[]} value={fund} change={v=>{setFund(v);setConfirm(false);}}/><p className="work-hint">Không chọn quỹ: để Chờ Admin hoàn tiền. Chỉ chọn quỹ khi thực chi.</p></>:<p role="status">Chờ Admin hoàn tiền.</p>)}
            <label className="field">Lý do đổi hàng<input maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);setConfirm(false);}}/></label>
            <label className="work-choice"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> Xác nhận đã nhận hàng và thu/chi đúng phần chênh thực tế</label>
            <button className="button" type="button" disabled={locked||!confirm||!reason.trim()||(BigInt(preview.additionalVnd)>0n&&method==='BANK'&&!bank)}
              onClick={()=>transaction.submit({...body,requestId:crypto.randomUUID(),expectedDebtOffsetVnd:preview.debtOffsetVnd,expectedCreditVnd:preview.creditVnd,
                cashTenderVnd:method==='CASH'?preview.additionalVnd:'0',bankVnd:method==='BANK'?preview.additionalVnd:'0',...(method==='BANK'&&BigInt(preview.additionalVnd)>0n&&{bankAccountId:bank}),
                ...(admin&&fund&&BigInt(preview.refundDueVnd)>0n&&{refundAccountId:fund}),confirmed:true,reason:reason.trim(),
                newLines:selected.map(x=>({productId:x.productId,unitId:x.unitId,quantity:Number(x.qty),expectedFactor:x.factor,expectedUnitPriceVnd:x.unitPriceVnd!}))})}>Ghi nhận đổi hàng</button>
          </>}
        </fieldset>
      </>}
      {options.error&&<p role="alert">{options.error.message}</p>}{!transaction.attempt&&transaction.error&&<p role="alert">{transaction.error.message}</p>}
      {transaction.data&&<div role="status"><p>Đã ghi phiếu trả {transaction.data.returnCode} và <Link to={'/orders/invoices?id='+transaction.data.invoiceId}>hóa đơn mới {transaction.data.invoiceCode}</Link>.</p>
        {BigInt(transaction.data.refundDueVnd)>0n&&!transaction.data.refundVoucherId&&<p>Chờ Admin hoàn tiền {money(transaction.data.refundDueVnd)}.</p>}
        {canPrint&&<><PrintSnapshotLinks kind={transaction.variables?.sourceKind==='DELIVERY'?'DELIVERY_SALES_RETURN':'SALES_RETURN'} id={transaction.data.returnId} formats={['A4','K80']}/><PrintSnapshotLinks kind="POS_INVOICE" id={transaction.data.invoiceId} formats={['A4','K80']}/></>}
      </div>}
    </div>
  </details>;
}

export function QuickReturnEditor({canPrint}:{canPrint:boolean}){
  const [open,setOpen]=useState(false),[warehouse,setWarehouse]=useState(''),[selected,setSelected]=useState<Selected[]>([]),[fund,setFund]=useState(''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
  const options=useOptions(open),client=useQueryClient();
  const warehouseId=warehouse||options.data?.warehouses[0]?.id||'';
  const valid=selected.length>0&&selected.every(x=>validQty(x.qty)&&validMoney(x.refund));
  const total=selected.reduce((n,x)=>n+(validQty(x.qty)&&validMoney(x.refund)?BigInt(x.qty)*BigInt(x.refund):0n),0n);
  const tx=useReturnAction(['pending-quick-return'],async (body:QuickBody)=>{const r=await api.POST('/api/v1/sales-returns/quick',{body});if(!r.data)throw errorMessage(r);return r.data;},async()=>{
    setSelected([]);setReason('');setConfirmed(false);await Promise.all(['sales-returns','pos-items','dashboard','cashbook'].map(key=>client.invalidateQueries({queryKey:[key]})));
  });
  const locked=!!tx.attempt||tx.isPending;
  return <details className="work-fold" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Trả nhanh (không hóa đơn)</summary><div className="work-form">
    {tx.attempt&&<p role="alert">Chưa xác minh giao dịch. <button type="button" className="button" disabled={tx.isPending} onClick={()=>tx.submit(tx.attempt!)}>Kiểm tra lại trả nhanh</button></p>}
    <fieldset disabled={locked}><legend>Nhận hàng trả nhanh</legend>
      <p className="work-hint">Không có hóa đơn gốc; không cấn công nợ. Hàng hỏng không vào tồn bán được.</p>
      <label className="field">Kho nhận<select value={warehouseId} onChange={e=>{setWarehouse(e.target.value);setSelected([]);setConfirmed(false);}}><option value="">Chọn kho</option>{options.data?.warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
      <ItemPicker warehouseId={warehouseId} selected={selected} change={x=>{setSelected(x);setConfirmed(false);}} quick disabled={locked}/>
      <p>Tổng giá hoàn: <strong>{money(total)}</strong></p>
      <label className="field">Lý do trả nhanh<input required value={reason} maxLength={500} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label>
      <Funds funds={options.data?.funds??[]} value={fund} change={v=>{setFund(v);setConfirmed(false);}} label="Quỹ trả nhanh"/>
      <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Xác nhận nhận hàng và đã hoàn đúng tiền</label>
      <button type="button" className="button" disabled={locked||!confirmed||!valid||!reason.trim()||!fund||!warehouseId} onClick={()=>tx.submit({
        requestId:crypto.randomUUID(),warehouseId,accountId:fund,reason:reason.trim(),confirmed:true,expectedValueVnd:String(total),
        lines:selected.map(x=>({productId:x.productId,unitId:x.unitId,quantity:Number(x.qty),expectedFactor:x.factor,unitRefundVnd:x.refund,sellable:x.sellable})),
      })}>Ghi nhận trả nhanh</button>
    </fieldset>
    {options.error&&<p role="alert">{options.error.message}</p>}{!tx.attempt&&tx.error&&<p role="alert">{tx.error.message}</p>}
    {tx.data&&<div role="status"><p>Đã ghi phiếu trả nhanh {tx.data.code}.</p>{canPrint&&<PrintSnapshotLinks kind="SALES_RETURN" id={tx.data.id} formats={['A4','K80']}/>}</div>}
  </div></details>;
}

export function ExchangeRefundEditor({id}:{id:string}){
  const options=useOptions(true),client=useQueryClient();
  const [fund,setFund]=useState(''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
  type Refund=paths['/api/v1/sales-returns/exchanges/{id}/refund']['post']['requestBody']['content']['application/json'];
  const tx=useReturnAction(['pending-exchange-refund',id],async(body:Refund)=>{
    const r=await api.POST('/api/v1/sales-returns/exchanges/{id}/refund',{params:{path:{id}},body});if(!r.data)throw errorMessage(r);return r.data;
  },async()=>{await Promise.all(['sales-return','sales-returns','cashbook','dashboard'].map(key=>client.invalidateQueries({queryKey:[key]})));});
  return <div className="work-form">
    {tx.attempt?<p role="alert">Chưa xác minh khoản chi. <button className="button" type="button" disabled={tx.isPending} onClick={()=>tx.submit(tx.attempt!)}>Kiểm tra lại khoản hoàn đổi</button></p>:<>
      <p>Hoàn toàn bộ nghĩa vụ còn lại qua một phiếu chi.</p>
      <Funds funds={options.data?.funds??[]} value={fund} change={v=>{setFund(v);setConfirmed(false);}}/>
      <label className="field">Lý do hoàn<input value={reason} maxLength={500} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label>
      <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Đã hoàn đúng số tiền còn lại</label>
      <button className="button" type="button" disabled={!confirmed||!fund||!reason.trim()||tx.isPending} onClick={()=>tx.submit({requestId:crypto.randomUUID(),accountId:fund,reason:reason.trim(),confirmedDisbursed:true})}>Xác nhận hoàn tiền đổi hàng</button>
    </>}
    {tx.error&&!tx.attempt&&<p role="alert">{tx.error.message}</p>}{options.error&&<p role="alert">{options.error.message}</p>}
    {tx.data&&<p role="status">Đã ghi phiếu chi {tx.data.code}.</p>}
  </div>;
}
