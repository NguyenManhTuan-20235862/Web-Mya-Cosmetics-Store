import {SellerSelect} from './SellerSelect.js';
import {fetchCustomerDebt} from '../customers/CustomerDebt.js';
import {CustomerEditor} from '../customers/CustomerEditor.js';
import {useEffect,useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link,useSearchParams} from 'react-router';
import {DeliveryOrder} from '../delivery/DeliveryOrder.js';
import {fetchDeliverySettings,settingsKey} from '../delivery/DeliverySettings.js';
import {api,type paths} from '@mya/api-client';
import {PosPayment} from './PosPayment.js';
import {PosStockDialog} from './PosStockDialog.js';
import {PosPriceComparison,effectivePrice,pricedLines,type PosLine} from './PosPriceComparison.js';
import {DiscountControl,discountTotals,noDiscount,type DiscountRule} from './SalesDiscountControl.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {CheckList} from '../../app/CheckList.js';
import {productPhotoUrl} from '../products/ProductPhotos.js';
import {loadPosCopy,posCopySource,type PosSeed} from './pos-copy.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {storeProfilePath} from '../store-profile/store-profile-path.js';
import {MoneyInput} from '../../app/MoneyInput.js';
import {ProductCreateDialog} from '../products/ProductCreateDialog.js';
import {productCatalog,type CatalogProduct} from '../products/product-catalog.js';
import './pos.css';

export const posWorkspacePath='/orders/pos';
type Item=paths['/api/v1/pos/items']['get']['responses'][200]['content']['application/json']['items'][number];
type Customer={id:string;code:string;name:string};
type Line=PosLine;
const catalogSize=30;
const count=new Intl.NumberFormat('vi-VN');
const belowUnitCost=(price:string,cost:string)=>{const [whole='0',fraction='']=cost.split('.');return BigInt(price)*1000000n<BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));};
const stockText=(l:Item)=>'Tồn '+count.format(l.onHand)+(l.factor===1?'':' (đơn vị cơ bản)');
function lineNotes(l:Line) {
  const rule=l.discount;
  return [l.note?.trim(),rule&&rule.value!==''&&Number(rule.value)>0&&'Giảm '+(rule.kind==='PERCENT'?rule.value.replace('.',',')+'%':formatVnd(rule.value))].filter(Boolean).join(' · ');
}
const lineKey=(l:Item)=>l.productId+'/'+l.unitId;
type Mode='quick'|'regular'|'delivery';
const modeLabels:Record<Mode,string>={quick:'Bán nhanh',regular:'Bán thường',delivery:'Bán giao hàng'};
export function PosWorkspace({counterOnly=false,canDelivery=!counterOnly,canCollect=true,canCreateCustomer=false,canCreateProduct=false,canReadContact=false}:{canReadContact?:boolean;counterOnly?:boolean;canDelivery?:boolean;canCollect?:boolean;canCreateCustomer?:boolean;canCreateProduct?:boolean}) {
  const [query,setQuery]=useSearchParams();
  const [source,setSource]=useState(()=>posCopySource(query,!canDelivery));
  const copy=useQuery({queryKey:['pos-copy',source],enabled:!!source,retry:false,gcTime:0,staleTime:Infinity,queryFn:({signal})=>loadPosCopy(source!,signal)});
  const copied=!!copy.data;
  // Bỏ tham số sau khi đã chép để tải lại trang không dựng lại giỏ vừa bán xong.
  useEffect(()=>{if(copied)setQuery(old=>{old.delete('copy');return old;},{replace:true});},[copied,setQuery]);
  const settings=useQuery({queryKey:settingsKey,enabled:!counterOnly,queryFn:({signal})=>fetchDeliverySettings(signal)});
  if(source&&copy.isPending)return <p role="status">Đang chép hóa đơn…</p>;
  if(source&&copy.error)return <section className="card">
    <p role="alert">{copy.error.message}</p>
    <button type="button" className="button" onClick={()=>{setSource(undefined);setQuery({},{replace:true});}}>Mở hóa đơn trống</button>
    <Link className="button secondary" to={'/orders/invoices?id='+source.id}>Về hóa đơn cũ</Link>
  </section>;
  if(source&&copy.data)return <PosCarts initial={source.kind==='DELIVERY_INVOICE'?'delivery':'quick'} counterOnly={counterOnly} canDelivery={canDelivery} canCollect={canCollect} canCreateCustomer={canCreateCustomer} canCreateProduct={canCreateProduct} canReadContact={canReadContact} seed={copy.data}/>;
  if(counterOnly)return <PosCarts initial={canDelivery&&(query.get('mode')==='delivery'||!canCollect)?'delivery':'quick'} counterOnly canDelivery={canDelivery} canCollect={canCollect} canCreateCustomer={canCreateCustomer} canCreateProduct={canCreateProduct} canReadContact={canReadContact} />;
  if(settings.isPending)return <p role="status">Đang đọc thiết lập bán hàng…</p>;
  if(!settings.data)return <section className="card">
    <p role="alert">Không đọc được thiết lập bán hàng.</p>
    <button type="button" className="button" onClick={()=>void settings.refetch()}>Tải lại thiết lập</button>
  </section>;
  return <PosCarts initial={query.get('mode')==='delivery'||settings.data.defaultDelivery?'delivery':'quick'} canCreateCustomer={canCreateCustomer} canCreateProduct={canCreateProduct} canReadContact={canReadContact}/>;
}

function PosCarts({initial,counterOnly=false,seed,canDelivery=!counterOnly,canCollect=true,canCreateCustomer=false,canCreateProduct=false,canReadContact=false}:{canReadContact?:boolean;seed?:PosSeed;initial:Mode;counterOnly?:boolean;canDelivery?:boolean;canCollect?:boolean;canCreateCustomer?:boolean;canCreateProduct?:boolean}) {
  const nextId=useRef(2);
  const [carts,setCarts]=useState([1]);
  const [active,setActive]=useState(1);
  const [lockedCart,setLockedCart]=useState<number>();
  const dirty=useRef(new Set<number>(seed?[1]:[]));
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
  return <div className="pos">
    <header className="pos-top">
      {locked?<span className="button secondary pos-link" aria-disabled="true"><ListToolbarIcon name="back" /><span>Quản lý</span></span>
        :<Link className="button secondary pos-link" to="/" aria-label="Về trang quản lý" title="Về trang quản lý"><ListToolbarIcon name="back" /><span>Quản lý</span></Link>}
      <h1>Bán hàng POS</h1>
      <nav aria-label="Hóa đơn đang lập" className="pos-tabs">
        {carts.map(id=><span key={id} className="pos-tab" data-active={active===id||undefined}>
          <button type="button" aria-pressed={active===id}
            disabled={locked&&active!==id} onClick={()=>setActive(id)}>Hóa đơn {id}</button>
          <button type="button" className="pos-tab-close" disabled={locked} aria-label={'Đóng hóa đơn '+id}
            onClick={()=>close(id)}><ListToolbarIcon name="close" /></button>
        </span>)}
        <button type="button" className="button secondary list-toolbar-icon-button" disabled={locked} aria-label="Thêm hóa đơn" title="Thêm hóa đơn"
          onClick={newCart}><ListToolbarIcon name="plus" /></button>
      </nav>
      <div className="pos-links">
        {locked?<span className="button secondary" aria-disabled="true">Hóa đơn</span>:<Link className="button secondary" to="/orders/invoices">Hóa đơn</Link>}
        {!counterOnly&&!locked&&<Link className="button secondary list-toolbar-icon-button" to="/settings/orders" aria-label="Thiết lập Đơn hàng" title="Thiết lập Đơn hàng"><ListToolbarIcon name="settings" /></Link>}
      </div>
    </header>
    {locked&&<p role="status" className="work-notice pos-locked">Xác minh giao dịch hiện tại trước khi đổi hoặc đóng hóa đơn.</p>}
    {carts.map(id=><section key={id} className="pos-cart" hidden={active!==id} aria-label={'Giỏ hóa đơn '+id}
      onChangeCapture={()=>dirty.current.add(id)} onClickCapture={()=>dirty.current.add(id)}>
      <PosCart {...(id===1&&seed&&{seed})} active={active===id} initial={initial} counterOnly={counterOnly} canDelivery={canDelivery} canCollect={canCollect} canCreateCustomer={canCreateCustomer} canCreateProduct={canCreateProduct} canReadContact={canReadContact} onLock={value=>setLockedCart(current=>value?id:current===id?undefined:current)}
        onCompleted={()=>dirty.current.delete(id)}/>
    </section>)}
  </div>;
}

function PosPhoto({id}:{id:string|null}) {
  const [failed,setFailed]=useState(false);
  return <span className="pos-item-photo" aria-hidden="true">{id&&!failed
    ?<img src={productPhotoUrl(id)} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/>:<ListToolbarIcon name="parcel"/>}</span>;
}

function PosCart({seed,active,initial,counterOnly=false,canDelivery=!counterOnly,canCollect=true,canCreateCustomer=false,canCreateProduct=false,canReadContact=false,onLock,onCompleted}:{canReadContact?:boolean;seed?:PosSeed;active:boolean;initial:Mode;counterOnly?:boolean;canDelivery?:boolean;canCollect?:boolean;canCreateCustomer?:boolean;canCreateProduct?:boolean;onLock:(value:boolean)=>void;onCompleted:()=>void}) {
  const [warehouseId,warehouse]=useState(seed?.warehouseId??'');
  const [priceListId,priceList]=useState('');
  const [strictPriceList,setStrictPriceList]=useState(false);
  const [priceTarget,setPriceTarget]=useState<string>();
  const [stockTarget,setStockTarget]=useState<{line:Line;opener:HTMLButtonElement}>();
  const [invoiceNote,setInvoiceNote]=useState('');
  const priceInput=useRef<HTMLSelectElement>(null);
  const [mode,setMode]=useState<Mode>(initial);
  const [term,setTerm]=useState('');
  const [groupIds,setGroupIds]=useState<string[]>([]);
  const [catalogPage,setCatalogPage]=useState({source:'',page:1});
  const [name,setName]=useState('');
  const [quickOpen,setQuickOpen]=useState(false);
  const [sellerId,setSellerId]=useState('');
  const [customer,setCustomer]=useState<Customer|undefined>(seed?.customer);
  const [lines,setLines]=useState<Line[]>(()=>seed?.lines.map(line=>({...line,clientLineId:crypto.randomUUID()}))??[]);
  const [refreshingStock,setRefreshingStock]=useState(false);
  const cache=useQueryClient();
  const quickProductButton=useRef<HTMLButtonElement>(null);
  // Chỉ giỏ vừa đổi bảng giá mới chặn hàng thiếu giá riêng; giỏ trống trở lại quy tắc chung.
  if(strictPriceList&&!lines.length)setStrictPriceList(false);
  const [documentDiscount,setDocumentDiscount]=useState<DiscountRule>(noDiscount);
  const [notice,setNotice]=useState(seed?.notice??'');
  const [locked,setLocked]=useState(false);
  const [resultsOpen,setResultsOpen]=useState(false);
  const [scanError,setScanError]=useState('');
  // Tăng khi đổi kho, đổi bảng giá hoặc ghi hóa đơn để bỏ kết quả tra mã về muộn.
  const cartVersion=useRef(0);
  const finder=useRef<HTMLDivElement>(null);
  const productInput=useRef<HTMLInputElement>(null),customerInput=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if(!resultsOpen)return;
    const dismiss=(event:PointerEvent)=>{if(event.target instanceof Node&&!finder.current?.contains(event.target))setResultsOpen(false);};
    document.addEventListener('pointerdown',dismiss);
    return ()=>document.removeEventListener('pointerdown',dismiss);
  },[resultsOpen]);
  // Nghe trên document vì lúc vừa mở màn hoặc đổi hóa đơn, con trỏ chưa nằm trong giỏ. Chỉ giỏ đang hiện nhận phím.
  useEffect(()=>{
    if(!active||priceTarget!==undefined||stockTarget!==undefined)return;
    const shortcut=(event:KeyboardEvent)=>{
      if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.key!=='F3'&&event.key!=='F4')return;
      event.preventDefault();
      (event.key==='F3'?productInput:customerInput).current?.focus();
      if(event.key==='F3'){productInput.current?.select();setResultsOpen(true);}
    };
    document.addEventListener('keydown',shortcut);
    return ()=>document.removeEventListener('keydown',shortcut);
  },[active,priceTarget,stockTarget]);
  function lock(value:boolean){cartVersion.current++;setLocked(value);onLock(value);}
  const options=useQuery({queryKey:['pos-options'],queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/pos/options',{signal});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được kho và bảng giá.');
    return r.data;
  }});
  const picked=warehouseId||options.data?.warehouses[0]?.id||'';
  const groups=useQuery({queryKey:['catalog-settings','categories'],enabled:mode!=='quick',retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/catalog-settings/{kind}',{signal,params:{path:{kind:'categories'}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được nhóm hàng.');
    return r.data;
  }});
  // Lọc nhóm và chuyển trang chỉ có trên danh mục; Bán nhanh luôn tìm trong toàn bộ hàng.
  const categoryId=mode==='quick'?[]:groupIds;
  const source=JSON.stringify([picked,priceListId,strictPriceList,term,categoryId]);
  const page=catalogPage.source===source?catalogPage.page:1;
  const items=useQuery({queryKey:['pos-items',picked,priceListId,strictPriceList,term,categoryId,page],enabled:!!picked&&(mode!=='quick'||!!term.trim()),queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/pos/items',{signal,params:{query:{warehouseId:picked,...(priceListId&&{priceListId}),...(strictPriceList&&priceListId&&{requireListPrice:'1' as const}),...(categoryId.length&&{categoryId}),q:term,page,pageSize:catalogSize}}});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được hàng.');
    return r.data;
  }});
  const customers=useQuery({queryKey:['pos-customers',name],enabled:!!name.trim(),queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/pos/customers',{signal,params:{query:{q:name}}});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được khách.');
    return r.data.items;
  }});
  const debt=useQuery({queryKey:['customer-debt','pos',customer?.id],enabled:!!customer&&!counterOnly,retry:false,gcTime:0,
    queryFn:({signal})=>fetchCustomerDebt(customer!.id,signal)});
  const pricing=discountTotals(pricedLines(lines),documentDiscount),total=pricing?.net??0n;
  const cartLines=lines.map(l=>({clientLineId:l.clientLineId,productId:l.productId,unitId:l.unitId,quantity:l.quantity,expectedFactor:l.factor,expectedUnitPriceVnd:l.unitPriceVnd!,
    ...(!counterOnly&&l.overrideUnitPriceVnd!==undefined&&{overrideUnitPriceVnd:l.overrideUnitPriceVnd}),
    ...(l.discount&&l.discount.value!=='0'&&{discount:l.discount}),...(l.note?.trim()&&{note:l.note.trim()})}));
  const discountPayload=documentDiscount.value==='0'?{}:{documentDiscount};
  const demand=new Map<string,number>();
  for(const l of lines) demand.set(l.productId,(demand.get(l.productId)??0)+l.quantity*l.factor);
  function add(item:Item) {
    if(item.unitPriceVnd===null) return;
    const key=lineKey(item),clientLineId=crypto.randomUUID();
    setLines(previous=>{
      const target=previous.find(l=>lineKey(l)===key&&!l.separate&&!l.note?.trim()&&(!l.discount||l.discount.value==='0')&&l.overrideUnitPriceVnd===undefined);
      const updated=previous.map(l=>l.productId===item.productId?{...l,onHand:item.onHand}:l);
      return target?updated.map(l=>l.clientLineId===target.clientLineId?{...l,quantity:l.quantity+1}:l):[{...item,clientLineId,quantity:1},...updated];
    });
  }
  function addSeparate(line:Line) {
    const clientLineId=crypto.randomUUID();
    setLines(previous=>previous.flatMap(l=>l.clientLineId===line.clientLineId?[l,{...l,clientLineId,quantity:1,overrideUnitPriceVnd:undefined,discount:noDiscount,note:'',separate:true,open:true}]:[l]));
  }
  async function refreshStock() {
    if(refreshingStock||!lines.length)return;
    setRefreshingStock(true);setNotice('');
    const version=cartVersion.current,productId=[...new Set(lines.map(l=>l.productId))],stocks=new Map<string,number>(),costs=new Map<string,string|null>();
    try{
      for(let page=1;;page++){
        const r=await api.GET('/api/v1/pos/items',{params:{query:{warehouseId:picked,productId,page,pageSize:100}}});
        if(!r.data)throw new Error(r.error?.detail??'Không tải được tồn kho.');
        for(const item of r.data.items){stocks.set(item.productId,item.onHand);if(item.unitCostVnd!==undefined)costs.set(lineKey(item),item.unitCostVnd);}
        if(page*100>=r.data.total||!r.data.items.length)break;
      }
      if(version!==cartVersion.current)return;
      setLines(previous=>previous.map(l=>({...l,onHand:stocks.get(l.productId)??0,...(costs.has(lineKey(l))&&{unitCostVnd:costs.get(lineKey(l))!})})));
      setNotice('Đã cập nhật tồn kho, giữ nguyên giá và nội dung giỏ.');
    }catch(error){setNotice(error instanceof Error?error.message:'Không tải được tồn kho.');}
    finally{setRefreshingStock(false);}
  }
  async function createdProduct(product:CatalogProduct) {
    const version=cartVersion.current;
    try{
      const r=await api.GET('/api/v1/pos/items',{params:{query:{warehouseId:picked,productId:[product.id],page:1,pageSize:100,
        ...(priceListId&&{priceListId}),...(strictPriceList&&priceListId&&{requireListPrice:'1' as const})}}});
      void cache.invalidateQueries({queryKey:['pos-items']});
      const item=r.data?.items.find(i=>i.factor===1);
      if(version!==cartVersion.current||!item||item.unitPriceVnd===null){setNotice('Đã tạo '+product.sku+'. Chưa thêm vào giỏ: kiểm tra kho và giá của bảng giá đang dùng.');return;}
      add(item);
      setNotice('Đã tạo '+product.sku+' và thêm vào giỏ. Cần nhập kho trước khi bán.');
    }catch{setNotice('Đã tạo '+product.sku+'. Chưa tải được giá; tìm lại hàng để thêm vào giỏ.');}
  }
  function pick(item:Item) {
    add(item);
    if(mode!=='quick')return;
    // Bôi đen từ khóa để gõ hoặc quét mã tiếp ngay; focus mở lại danh sách nên đóng sau cùng.
    productInput.current?.focus();productInput.current?.select();setResultsOpen(false);
  }
  /** Enter sau khi gõ hoặc quét mã. Trùng đúng mã hàng thì lấy hàng đó; nếu không, chỉ thêm khi cả kết quả là một hàng. */
  async function scan(code:string) {
    // Bôi đen ngay để lần quét kế tiếp thay mã này, không chờ máy chủ.
    productInput.current?.select();setResultsOpen(false);setScanError('');
    const version=cartVersion.current;
    try {
      const r=await api.GET('/api/v1/pos/items',{params:{query:{warehouseId:picked,...(priceListId&&{priceListId}),...(strictPriceList&&priceListId&&{requireListPrice:'1' as const}),q:code,page:1,pageSize:100}}});
      if(version!==cartVersion.current){setScanError('Chưa thêm '+code+' vì hóa đơn vừa thay đổi. Hãy quét lại.');return;}
      if(!r.data)throw new Error(r.error?.detail??'Không tải được hàng.');
      const all=r.data.items;
      if(!all.length){setScanError('Không tìm thấy hàng có mã '+code+'.');return;}
      const exact=all.filter(i=>i.sku.toLowerCase()===code.toLowerCase());
      const matched=exact.length?exact:r.data.total===all.length&&all.every(i=>i.productId===all[0]!.productId)?all:[];
      // ADR 0007: mã hàng và mã vạch chỉ ra đơn vị cơ bản.
      const item=matched.find(i=>i.factor===1);
      if(!item){setResultsOpen(true);return;}
      if(item.unitPriceVnd===null){setScanError(item.sku+' chưa có giá bán.');return;}
      add(item);
    } catch(error) {
      setScanError('Chưa thêm được '+code+'. '+(error instanceof Error&&!(error instanceof TypeError)?error.message:'Kiểm tra kết nối rồi thử lại.'));
    }
  }
  function changeSource(kind:'warehouse'|'price',value:string) {
    cartVersion.current++;
    if(kind==='price'&&lines.length){setPriceTarget(value);return;}
    if(kind==='warehouse'&&lines.length&&!window.confirm('Đổi kho sẽ xóa các dòng đang chọn. Bạn có muốn tiếp tục?'))return;
    setLines([]);setDocumentDiscount(noDiscount);setNotice('');
    if(kind==='warehouse') warehouse(value); else {priceList(value);setStrictPriceList(false);}
  }
  const stockValid=lines.every(l=>(demand.get(l.productId)??0)<=l.onHand);
  const found=items.data?.items,foundTotal=items.data?.total??0,pages=Math.max(1,Math.ceil(foundTotal/catalogSize));
  const catalog=found&&<>
    {found.length===0&&<p className="work-hint">Không tìm thấy hàng.</p>}
    <ul>{found.map(i=><li key={lineKey(i)}><button type="button" className="pos-item" disabled={i.unitPriceVnd===null} onClick={()=>pick(i)}>
      <PosPhoto key={i.primaryImageId} id={i.primaryImageId}/>
      <span className="pos-item-code">{i.sku}</span> <span className="pos-item-name">{i.name}</span>{' '}
      <span className="pos-item-price">{i.unitPriceVnd===null?'Chưa có giá':formatVnd(i.unitPriceVnd)+' / '+i.unitName}</span>{' '}
      <span className="pos-item-stock"><span data-empty={i.onHand<=0||undefined}>Tồn {count.format(i.onHand)}</span>{i.bookedQuantity!=null&&Number(i.bookedQuantity)>0&&<>{' · '}<span>{'Khách đặt '+count.format(Number(i.bookedQuantity))}</span></>}</span></button></li>)}</ul>
    {mode==='quick'&&foundTotal>found.length&&<p className="work-hint">Còn {count.format(foundTotal-found.length)} hàng khác. Gõ thêm để thu hẹp.</p>}</>;
  return <div className="pos-body" data-mode={mode}>
    <fieldset className="pos-sale" disabled={locked}><legend className="sr-only">Giỏ bán hàng</legend>
      <div className="pos-lines">
        <div className="pos-find">
          <div ref={finder} className="list-search" onKeyDown={e=>{
            if(e.key==='Escape'&&resultsOpen){e.preventDefault();productInput.current?.focus();setResultsOpen(false);}
            // Enter khi đang ghép dấu tiếng Việt là chốt chữ, chưa phải lệnh thêm hàng.
            if(e.key==='Enter'&&e.target===productInput.current&&!e.nativeEvent.isComposing){
              e.preventDefault();
              const code=productInput.current.value.trim();
              if(code&&picked)void scan(code);
            }
          }}>
            <label className="field list-search-field"><ListToolbarIcon name="search" />
              <input type="search" ref={productInput} aria-label="Hàng hóa (F3)" placeholder="Tìm mã, tên, mã vạch (F3)" value={term} maxLength={100}
                onFocus={()=>setResultsOpen(true)} onClick={()=>setResultsOpen(true)} onChange={e=>{setTerm(e.target.value);setResultsOpen(true);}}/></label>
            {mode==='quick'&&resultsOpen&&!!term.trim()&&catalog&&<section className="list-toolbar-popover pos-results" aria-label="Hàng có thể chọn">{catalog}</section>}
          </div>
          <label className="field pos-source">Kho<select value={picked} onChange={e=>changeSource('warehouse',e.target.value)}>{options.data?.warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
          <label className="field pos-source">Bảng giá<select ref={priceInput} value={priceListId} onChange={e=>changeSource('price',e.target.value)}><option value="">Bảng giá chung</option>
            {options.data?.priceLists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          {!counterOnly&&canCreateProduct&&picked&&<ProductCreateDialog catalog={productCatalog} singleOnly requireSalePrice canManageUnits onCreated={()=>{}} onSingleCreated={product=>void createdProduct(product)}
            launcher={{button:<button ref={quickProductButton} type="button" className="button secondary">Thêm hàng mới</button>,restoreFocus:()=>quickProductButton.current?.focus()}}/>}
          {lines.length>0&&<button type="button" className="button secondary" disabled={refreshingStock} onClick={()=>void refreshStock()}>{refreshingStock?'Đang cập nhật tồn…':'Cập nhật tồn kho'}</button>}
        </div>
        {scanError&&<p role="alert" className="pos-alert">{scanError}</p>}
        {options.error&&<p role="alert" className="pos-alert">{options.error.message}</p>}
        {options.data&&!picked&&<p role="alert" className="pos-alert">Chưa có kho đang hoạt động.</p>}
        {items.error&&<p role="alert" className="pos-alert">{items.error.message}</p>}
        <h2 className="sr-only">Giỏ hàng</h2>
        <div className="pos-list">
          {!lines.length&&<div className="pos-empty"><p>Chưa có hàng.</p><p><span className="pos-key">Nhấn F3 để tìm</span><span className="pos-touch">Tìm hàng ở ô phía trên</span> theo mã, tên hoặc mã vạch.</p></div>}
          {lines.length>0&&<ul>{lines.map((l,index)=>{
            const over=(demand.get(l.productId)??0)>l.onHand;
            const extra=counterOnly?'Ghi chú':'Ghi chú, giảm giá';
            const effective=effectivePrice(l);
            const belowCost=!counterOnly&&effective!==null&&l.unitCostVnd!=null&&belowUnitCost(effective,l.unitCostVnd);
            const change=(n:number)=>{if(Number.isInteger(n)&&n>=1&&n<=1000000)setLines(lines.map(x=>x.clientLineId===l.clientLineId?{...x,quantity:n}:x));};
            return <li key={l.clientLineId} aria-label={'Dòng '+(index+1)+' · '+l.sku} className="pos-line" data-over={over||undefined}>
              <div className="pos-line-name"><strong>{l.name}</strong>
                <span className="work-hint">{l.sku} · {l.unitName} · {stockText(l)}</span>
                <span className="pos-line-links"><button type="button" aria-label={'Xem tồn '+l.sku} onClick={e=>setStockTarget({line:l,opener:e.currentTarget})}>Xem tồn</button>
                <button type="button" disabled={lines.length>=100} aria-label={'Thêm dòng riêng '+l.sku} onClick={()=>addSeparate(l)}>Thêm dòng riêng</button></span>
                {belowCost&&<span role="status" className="pos-alert">Giá bán thấp hơn giá vốn.</span>}
                {!l.open&&l.overrideUnitPriceVnd!==undefined&&effective!==null&&<span className="work-hint pos-line-notes">Giá đã sửa: {formatVnd(effective)} (giá bảng: {formatVnd(l.unitPriceVnd!)})</span>}
                {!l.open&&lineNotes(l)&&<span className="work-hint pos-line-notes">{lineNotes(l)}</span>}
                {over&&<span role="alert" className="pos-alert">Số lượng bán vượt tồn kho.</span>}</div>
              <div className="pos-quantity">
                <button type="button" aria-label={'Bớt 1 '+l.sku} disabled={l.quantity<=1} onClick={()=>change(l.quantity-1)}>−</button>
                <label><span className="sr-only">Số lượng</span><input type="number" min="1" max="1000000" value={l.quantity} onChange={e=>change(e.target.valueAsNumber)}/></label>
                <button type="button" aria-label={'Thêm 1 '+l.sku} disabled={l.quantity>=1000000} onClick={()=>change(l.quantity+1)}>+</button>
              </div>
              <span className="pos-line-price">{effective===null?'—':formatVnd(effective)}</span>
              <span className="pos-line-sum">{effective===null?'—':formatVnd(String(BigInt(effective)*BigInt(l.quantity)))}</span>
              <button type="button" className="pos-line-edit" aria-expanded={!!l.open} aria-label={extra+' '+l.sku} title={extra}
                onClick={()=>setLines(lines.map(x=>x.clientLineId===l.clientLineId?{...x,open:!x.open}:x))}><ListToolbarIcon name="note" /></button>
              <button type="button" className="pos-line-remove" aria-label={'Bỏ dòng '+l.sku} title={'Bỏ dòng '+l.sku}
                onClick={()=>setLines(lines.filter(x=>x.clientLineId!==l.clientLineId))}><ListToolbarIcon name="trash" /></button>
              {l.open&&<div className="pos-line-extra">
                <input className="pos-line-note" aria-label={'Ghi chú dòng '+l.sku} placeholder="Ghi chú dòng" maxLength={500} value={l.note??''}
                  onChange={e=>setLines(lines.map(x=>x.clientLineId===l.clientLineId?{...x,note:e.target.value}:x))}/>
              {!counterOnly&&<div className="pos-price-edit"><label>Đơn giá bán <MoneyInput aria-label={'Đơn giá bán '+l.sku} value={l.overrideUnitPriceVnd??l.unitPriceVnd??''} onValueChange={overrideUnitPriceVnd=>setLines(previous=>previous.map(x=>x.clientLineId===l.clientLineId?{...x,overrideUnitPriceVnd}:x))}/></label>
                {l.overrideUnitPriceVnd!==undefined&&<span>Giá bảng: {formatVnd(l.unitPriceVnd!)} <button type="button" className="text-link" onClick={()=>setLines(previous=>previous.map(x=>x.clientLineId===l.clientLineId?{...x,overrideUnitPriceVnd:undefined}:x))}>Khôi phục giá bảng</button></span>}</div>}
              {!counterOnly&&<DiscountControl text="Giảm giá" label={'Giảm giá dòng '+l.sku} rule={l.discount??noDiscount} onChange={discount=>setLines(lines.map(x=>x.clientLineId===l.clientLineId?{...x,discount}:x))}/>}</div>}
            </li>;})}</ul>}
        </div>
        <div className="pos-modes" role="group" aria-label="Chế độ">
          {(Object.keys(modeLabels) as Mode[]).filter(m=>m==='delivery'?canDelivery:canCollect).map(m=><button key={m} type="button" aria-pressed={mode===m} onClick={()=>setMode(m)}>{modeLabels[m]}</button>)}
        </div>
      </div>
      {mode!=='quick'&&<section className="pos-catalog" aria-label="Hàng có thể chọn"><h2>Danh mục hàng</h2>
        {groups.isError?<p role="alert" className="pos-alert">{groups.error.message} <button type="button" className="text-link" onClick={()=>void groups.refetch()}>Tải lại</button></p>
          :<CheckList label="Nhóm hàng" options={(groups.data??[]).map(g=>({id:g.id,label:g.name}))} value={groupIds} onChange={setGroupIds}/>}
        {items.isLoading&&<p role="status" className="work-hint">Đang tải hàng…</p>}{catalog}
        {pages>1&&<nav className="pos-pages" aria-label="Trang danh mục hàng">
          <button type="button" className="button secondary" disabled={page<=1} onClick={()=>setCatalogPage({source,page:page-1})}>Trước</button>
          <span role="status">Trang {page}/{pages}</span>
          <button type="button" className="button secondary" disabled={page>=pages} onClick={()=>setCatalogPage({source,page:page+1})}>Sau</button></nav>}</section>}
    </fieldset>
    {priceTarget!==undefined&&active&&<PosPriceComparison warehouseId={picked} priceListId={priceTarget} lines={lines} documentDiscount={documentDiscount}
      listName={options.data?.priceLists.find(p=>p.id===priceTarget)?.name??'Bảng giá chung'} close={()=>setPriceTarget(undefined)}
      restoreFocus={()=>priceInput.current?.focus()} confirm={(newLines,newDocument)=>{setLines(newLines);setDocumentDiscount(newDocument);priceList(priceTarget);setStrictPriceList(!!priceTarget);setPriceTarget(undefined);setNotice('Đã đổi bảng giá. Xác nhận lại tiền khách đưa.');}}/>}
    {stockTarget&&active&&<PosStockDialog line={stockTarget.line} warehouseId={picked} close={()=>setStockTarget(undefined)} restoreFocus={()=>stockTarget.opener.focus()}/>}
    <div className="pos-pay">
      {notice&&<p role="status" className="pos-notice">{notice}</p>}
      <fieldset className="pos-summary" disabled={locked}><legend className="sr-only">Khách hàng và tổng tiền</legend>
        <div className="pos-customer">
          <div className="pos-customer-find">
            <label className="field">Khách hàng (F4)<input ref={customerInput} value={name} maxLength={100} placeholder="Tìm theo mã, tên, điện thoại" onChange={e=>setName(e.target.value)}/></label>
            {canCreateCustomer && <button type="button" className="button secondary" disabled={locked} onClick={()=>setQuickOpen(true)}>Thêm khách</button>}
          </div>
          {quickOpen && canCreateCustomer && active && <CustomerEditor quick canEditAddress={false}
            initialQuery={customers.data?.length===0 && !customers.isFetching?name:''} onClose={()=>setQuickOpen(false)}
            onSaved={(_id, item)=>{setCustomer(item);setName('');setQuickOpen(false);}} />}
          {customers.data?.length?<ul className="pos-people">{customers.data.map(c=><li key={c.id}><button type="button" onClick={()=>{setCustomer(c);setName('');}}>{c.code} · {c.name}</button></li>)}</ul>:null}
          {customers.error&&<p role="alert" className="pos-alert">{customers.error.message}</p>}
          <div className="pos-chosen"><p>Khách: <strong>{customer?customer.code+' · '+customer.name:'Khách lẻ'}</strong></p>
            {customer&&<button type="button" className="text-link pos-unpick" onClick={()=>setCustomer(undefined)}>Bỏ chọn khách</button>}</div>
          {customer&&!counterOnly&&<div role="status" className="work-hint">{debt.data?<><dl className="pos-debt">
            <div><dt>Số dư ghi nhận</dt><dd>{formatVnd(debt.data.ledgerBalanceVnd)}</dd></div>
            <div><dt>Nợ POS có thể thu</dt><dd>{formatVnd(debt.data.receivableVnd)}</dd></div>
            <div><dt>COD còn theo dõi</dt><dd>{formatVnd(debt.data.carrierOutstandingVnd)}</dd></div></dl>
            {!debt.data.openingVerified&&<p>Chưa xác nhận số dư đầu kỳ</p>}</>:debt.isError?'Không đối chiếu được số nợ.':'Đang tải nợ…'}</div>}
        </div>
        <SellerSelect value={sellerId} change={setSellerId} disabled={locked}/>
        <label className="field">Ghi chú hóa đơn<input maxLength={500} value={invoiceNote} onChange={e=>setInvoiceNote(e.target.value)}/></label>
        {!counterOnly&&<DiscountControl label="Giảm giá toàn phiếu" rule={documentDiscount} onChange={setDocumentDiscount}/>}
        {pricing?<><p className="pos-sums"><span>Tạm tính: {formatVnd(String(pricing.gross))}</span><span>Giảm giá: {formatVnd(String(pricing.gross-pricing.net))}</span></p>
          <p className="pos-due">Tổng tiền hàng: <strong>{formatVnd(String(total))}</strong></p></>:<p role="alert" className="pos-alert">Giảm giá không hợp lệ.</p>}
      </fieldset>
      {mode==='delivery'&&options.data?.pickupAddressConfigured===false&&<p role="alert" className="pos-alert">Chưa có địa chỉ lấy hàng. {counterOnly?'Báo Admin bổ sung tại Thông tin cửa hàng.':<Link to={storeProfilePath} className="text-link" target="_blank" rel="noopener">Bổ sung trong Thông tin cửa hàng (mở tab mới)</Link>} Bạn vẫn có thể lập hóa đơn giao hàng.</p>}
      {mode==='delivery'?<DeliveryOrder customer={customer} canReadContact={canReadContact} canCollect={canCollect} staff={counterOnly} goods={total} validPricing={pricing!==undefined&&stockValid} locked={locked} lock={lock}
        cart={{warehouseId:picked,...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(strictPriceList&&priceListId&&{requireListPrice:true as const}),...(customer&&{customerId:customer.id}),
          lines:cartLines,...discountPayload,...(invoiceNote.trim()&&{note:invoiceNote.trim()})}}
        complete={r=>{setNotice('Đã lập '+r.invoiceCode+' · Vận đơn '+r.code);setSellerId('');setInvoiceNote('');setLines([]);setDocumentDiscount(noDiscount);setCustomer(undefined);setTerm('');setScanError('');onCompleted();}}/>
        :<PosPayment allowCredit={!counterOnly} banks={options.data?.banks??[]} allowed={!!picked&&lines.length>0&&lines.length<=100
        &&pricing!==undefined&&total<=999999999999999999n&&stockValid}
        cart={{warehouseId:picked,...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(strictPriceList&&priceListId&&{requireListPrice:true as const}),...(customer&&{customerId:customer.id}),expectedTotalVnd:String(total),
          lines:cartLines,...discountPayload,...(invoiceNote.trim()&&{note:invoiceNote.trim()})}}
        lock={lock} completed={r=>{setNotice('Đã lưu '+r.code+' · Tiền thối: '+formatVnd(r.changeVnd));setSellerId('');setInvoiceNote('');setLines([]);setDocumentDiscount(noDiscount);setCustomer(undefined);setTerm('');setScanError('');onCompleted();}}/>}
    </div>
  </div>;
}
