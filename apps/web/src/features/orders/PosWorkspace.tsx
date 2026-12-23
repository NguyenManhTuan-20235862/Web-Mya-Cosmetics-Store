import {SellerSelect} from './SellerSelect.js';
import {fetchCustomerDebt} from '../customers/CustomerDebt.js';
import {useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link,useSearchParams} from 'react-router';
import {DeliveryOrder} from '../delivery/DeliveryOrder.js';
import {fetchDeliverySettings,settingsKey} from '../delivery/DeliverySettings.js';
import {api,type paths} from '@mya/api-client';
import {PosPayment} from './PosPayment.js';
import {DiscountControl,discountTotals,noDiscount,type DiscountRule} from './SalesDiscountControl.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

export const posWorkspacePath='/orders/pos';
type Item=paths['/api/v1/pos/items']['get']['responses'][200]['content']['application/json']['items'][number];
type Customer={id:string;code:string;name:string};
type Line=Item&{quantity:number;discount?:DiscountRule};
const lineKey=(l:Item)=>l.productId+'/'+l.unitId;
type Mode='quick'|'regular'|'delivery';
export function PosWorkspace({counterOnly=false}:{counterOnly?:boolean}) {
  const [query]=useSearchParams();
  const settings=useQuery({queryKey:settingsKey,enabled:!counterOnly,queryFn:({signal})=>fetchDeliverySettings(signal)});
  if(counterOnly)return <PosCarts initial='quick' counterOnly />;
  if(settings.isPending)return <p role="status">Đang đọc thiết lập bán hàng…</p>;
  if(!settings.data)return <section className="card">
    <p role="alert">Không đọc được thiết lập bán hàng.</p>
    <button type="button" className="button" onClick={()=>void settings.refetch()}>Tải lại thiết lập</button>
  </section>;
  return <PosCarts initial={query.get('mode')==='delivery'||settings.data.defaultDelivery?'delivery':'quick'}/>;
}

function PosCarts({initial,counterOnly=false}:{initial:Mode;counterOnly?:boolean}) {
  const nextId=useRef(2);
  const [carts,setCarts]=useState([1]);
  const [active,setActive]=useState(1);
  const [lockedCart,setLockedCart]=useState<number>();
  const dirty=useRef(new Set<number>());
  const locked=lockedCart!==undefined;
  function newCart() {
    const id=nextId.current++;
    setCarts(current=>[...current,id]);setActive(id);
  }
  function close(id:number) {
    if(locked||dirty.current.has(id)&&!window.confirm('Bỏ nội dung hóa đơn này? Hàng, khách và khoản thanh toán chưa ghi sẽ mất.'))return;
    dirty.current.delete(id);
    const remaining=carts.filter(cart=>cart!==id);
    if(!remaining.length){const replacement=nextId.current++;setCarts([replacement]);setActive(replacement);return;}
    setCarts(remaining);
    if(active===id)setActive(remaining[Math.min(carts.indexOf(id),remaining.length-1)]!);
  }
  return <main className="card">
    <h1>Bán hàng POS</h1>{!counterOnly&&!locked&&<p><Link to="/settings/orders">Thiết lập Đơn hàng</Link></p>}{locked?<span aria-disabled="true">Hóa đơn</span>:<Link to="/orders/invoices">Hóa đơn</Link>}
    <p>Môi trường thử, không dùng cho giao dịch cửa hàng.</p>
    <nav aria-label="Hóa đơn đang lập" className="form-fields">
      {carts.map(id=><span key={id}>
        <button type="button" className="button secondary" aria-pressed={active===id}
          disabled={locked&&active!==id} onClick={()=>setActive(id)}>Hóa đơn {id}</button>{' '}
        <button type="button" className="button secondary" disabled={locked} aria-label={'Đóng hóa đơn '+id}
          onClick={()=>close(id)}>×</button>
      </span>)}
      <button type="button" className="button secondary" disabled={locked} onClick={newCart}>Thêm hóa đơn</button>
    </nav>
    {locked&&<p role="status">Xác minh giao dịch hiện tại trước khi đổi hoặc đóng hóa đơn.</p>}
    {carts.map(id=><section key={id} hidden={active!==id} aria-label={'Giỏ hóa đơn '+id}
      onChangeCapture={()=>dirty.current.add(id)} onClickCapture={()=>dirty.current.add(id)}>
      <PosCart initial={initial} counterOnly={counterOnly} onLock={value=>setLockedCart(current=>value?id:current===id?undefined:current)}
        onCompleted={()=>dirty.current.delete(id)}/>
    </section>)}
  </main>;
}

function PosCart({initial,counterOnly=false,onLock,onCompleted}:{initial:Mode;counterOnly?:boolean;onLock:(value:boolean)=>void;onCompleted:()=>void}) {
  const [warehouseId,warehouse]=useState('');
  const [priceListId,priceList]=useState('');
  const [mode,setMode]=useState<Mode>(initial);
  const [term,setTerm]=useState('');
  const [name,setName]=useState('');
  const [sellerId,setSellerId]=useState('');
  const [customer,setCustomer]=useState<Customer>();
  const [lines,setLines]=useState<Line[]>([]);
  const [documentDiscount,setDocumentDiscount]=useState<DiscountRule>(noDiscount);
  const [notice,setNotice]=useState('');
  const [locked,setLocked]=useState(false);
  const productInput=useRef<HTMLInputElement>(null),customerInput=useRef<HTMLInputElement>(null);
  function lock(value:boolean){setLocked(value);onLock(value);}
  const options=useQuery({queryKey:['pos-options'],queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/pos/options',{signal});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được kho và bảng giá.');
    return r.data;
  }});
  const picked=warehouseId||options.data?.warehouses[0]?.id||'';
  const items=useQuery({queryKey:['pos-items',picked,priceListId,term],enabled:!!picked&&(mode!=='quick'||!!term.trim()),queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/pos/items',{signal,params:{query:{warehouseId:picked,...(priceListId&&{priceListId}),q:term}}});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được hàng.');
    return r.data.items;
  }});
  const customers=useQuery({queryKey:['pos-customers',name],enabled:!!name.trim(),queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/pos/customers',{signal,params:{query:{q:name}}});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được khách.');
    return r.data.items;
  }});
  const debt=useQuery({queryKey:['customer-debt','pos',customer?.id],enabled:!!customer&&!counterOnly,retry:false,gcTime:0,
    queryFn:({signal})=>fetchCustomerDebt(customer!.id,signal)});
  const pricing=discountTotals(lines,documentDiscount),total=pricing?.net??0n;
  const cartLines=lines.map(l=>({productId:l.productId,unitId:l.unitId,quantity:l.quantity,expectedFactor:l.factor,expectedUnitPriceVnd:l.unitPriceVnd!,
    ...(l.discount&&l.discount.value!=='0'&&{discount:l.discount})}));
  const discountPayload=documentDiscount.value==='0'?{}:{documentDiscount};
  const demand=new Map<string,number>();
  for(const l of lines) demand.set(l.productId,(demand.get(l.productId)??0)+l.quantity*l.factor);
  function add(item:Item) {
    if(item.unitPriceVnd===null) return;
    const key=lineKey(item);
    setLines(previous=>previous.some(l=>lineKey(l)===key)?previous.map(l=>lineKey(l)===key?{...l,quantity:l.quantity+1}:l):[...previous,{...item,quantity:1}]);
  }
  function changeSource(kind:'warehouse'|'price',value:string) {
    if(lines.length&&!window.confirm('Đổi kho hoặc bảng giá sẽ xóa các dòng đang chọn. Bạn có muốn tiếp tục?')) return;
    setLines([]);setDocumentDiscount(noDiscount);setNotice('');
    if(kind==='warehouse') warehouse(value); else priceList(value);
  }
  return <div onKeyDown={e=>{
    if(e.key==='F3'||e.key==='F4'){e.preventDefault();(e.key==='F3'?productInput:customerInput).current?.focus();}
  }}>
    <fieldset disabled={locked}><legend>Giỏ bán hàng</legend><div className="form-fields">
      <SellerSelect value={sellerId} change={setSellerId} disabled={locked}/>
      <label className="field">Chế độ<select value={mode} onChange={e=>setMode(e.target.value as Mode)}><option value="quick">Bán nhanh</option><option value="regular">Bán thường</option>{!counterOnly&&<option value="delivery">Bán giao hàng</option>}</select></label>
      <label className="field">Kho<select value={picked} onChange={e=>changeSource('warehouse',e.target.value)}>{options.data?.warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
      <label className="field">Bảng giá<select value={priceListId} onChange={e=>changeSource('price',e.target.value)}><option value="">Bảng giá chung</option>
        {options.data?.priceLists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label className="field">Hàng hóa (F3)<input ref={productInput} value={term} maxLength={100} onChange={e=>setTerm(e.target.value)}/></label>
      <label className="field">Khách hàng (F4)<input ref={customerInput} value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label>
    </div>
    {options.error&&<p role="alert">{options.error.message}</p>}
    {options.data&&!picked&&<p role="alert">Chưa có kho đang hoạt động.</p>}
    {items.error&&<p role="alert">{items.error.message}</p>}
    {customers.error&&<p role="alert">{customers.error.message}</p>}
    <p>Khách: {customer?customer.code+' · '+customer.name:'Khách lẻ'} {customer&&<button type="button" onClick={()=>setCustomer(undefined)}>Bỏ chọn khách</button>}</p>
    {customer&&!counterOnly&&<p role="status">{debt.data?'Số dư ghi nhận: '+formatVnd(debt.data.ledgerBalanceVnd)+' · Nợ POS có thể thu: '+formatVnd(debt.data.receivableVnd)+' · COD còn theo dõi: '+formatVnd(debt.data.carrierOutstandingVnd)+(!debt.data.openingVerified?' · Chưa xác nhận số dư đầu kỳ.':''):debt.isError?'Không đối chiếu được số nợ.':'Đang tải nợ.'}</p>}
    {customers.data?.length?<ul>{customers.data.map(c=><li key={c.id}><button type="button" onClick={()=>{setCustomer(c);setName('');}}>{c.code} · {c.name}</button></li>)}</ul>:null}
    {items.data&&<section aria-label="Hàng có thể chọn">{items.data.length===0&&<p>Không tìm thấy hàng.</p>}
      <ul>{items.data.map(i=><li key={lineKey(i)}><button type="button" disabled={i.unitPriceVnd===null} onClick={()=>add(i)}>
        {i.sku} · {i.name} · {i.unitName} · {i.unitPriceVnd===null?'Chưa có giá':formatVnd(i.unitPriceVnd)}</button> · Tồn cơ bản {i.onHand}</li>)}</ul></section>}
    <h2>Giỏ hàng</h2>{!lines.length&&<p>Chưa có hàng.</p>}
    <ul>{lines.map(l=><li key={lineKey(l)}>{l.sku} · {l.name} ({l.unitName}) {formatVnd(l.unitPriceVnd!)}{' '}
      <label>Số lượng <input type="number" min="1" max="1000000" value={l.quantity} onChange={e=>{
        const n=e.target.valueAsNumber;
        if(Number.isInteger(n)&&n>=1&&n<=1000000)setLines(lines.map(x=>lineKey(x)===lineKey(l)?{...x,quantity:n}:x));
      }}/></label>{' '}
      {!counterOnly&&<DiscountControl label={'Gi\u1ea3m gi\u00e1 d\u00f2ng '+l.sku} rule={l.discount??noDiscount} onChange={discount=>setLines(lines.map(x=>lineKey(x)===lineKey(l)?{...x,discount}:x))}/>}
      <button type="button" onClick={()=>setLines(lines.filter(x=>lineKey(x)!==lineKey(l)))}>Bỏ dòng {l.sku}</button>
      {(demand.get(l.productId)??0)>l.onHand&&<span role="alert"> Tổng lượng quy đổi vượt tồn đã đọc.</span>}</li>)}</ul>
    {!counterOnly&&<DiscountControl label={'Gi\u1ea3m gi\u00e1 to\u00e0n phi\u1ebfu'} rule={documentDiscount} onChange={setDocumentDiscount}/>}
    {pricing?<><p>Tạm tính: {formatVnd(String(pricing.gross))} · Giảm giá: {formatVnd(String(pricing.gross-pricing.net))}</p><p><strong>Tổng tiền hàng: {formatVnd(String(total))}</strong></p></>:<p role="alert">Giảm giá không hợp lệ.</p>}</fieldset>
    {mode==='delivery'?<DeliveryOrder goods={total} validPricing={pricing!==undefined} locked={locked} lock={lock}
      cart={{warehouseId:picked,...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(customer&&{customerId:customer.id}),
        lines:cartLines,...discountPayload}}
      complete={r=>{setNotice('Đã lập '+r.invoiceCode+' · Vận đơn '+r.code);setSellerId('');setLines([]);setDocumentDiscount(noDiscount);setCustomer(undefined);onCompleted();}}/>
      :<PosPayment allowCredit={!counterOnly} banks={options.data?.banks??[]} allowed={!!picked&&lines.length>0&&lines.length<=100
      &&pricing!==undefined&&total<=999999999999999999n&&lines.every(l=>(demand.get(l.productId)??0)<=l.onHand)}
      cart={{warehouseId:picked,...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(customer&&{customerId:customer.id}),expectedTotalVnd:String(total),
        lines:cartLines,...discountPayload}}
      lock={lock} completed={r=>{setNotice('Đã lưu '+r.code+' · Tiền thối: '+formatVnd(r.changeVnd));setSellerId('');setLines([]);setDocumentDiscount(noDiscount);setCustomer(undefined);onCompleted();}}/>}
    {notice&&<p role="status">{notice}</p>}
  </div>;
}
