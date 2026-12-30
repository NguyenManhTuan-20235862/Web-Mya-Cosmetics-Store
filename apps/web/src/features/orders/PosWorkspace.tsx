import {SellerSelect} from './SellerSelect.js';
import {fetchCustomerDebt} from '../customers/CustomerDebt.js';
import {CustomerEditor,CustomerEditorById} from '../customers/CustomerEditor.js';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link,useSearchParams} from 'react-router';
import {DeliveryOrder} from '../delivery/DeliveryOrder.js';
import {fetchDeliverySettings,settingsKey} from '../delivery/DeliverySettings.js';
import {api,type paths} from '@mya/api-client';
import {PosPayment} from './PosPayment.js';
import {PosLinePrice} from './PosLinePrice.js';
import {PosStockDialog} from './PosStockDialog.js';
import {PosPriceComparison,effectivePrice,pricedLines,type PosLine} from './PosPriceComparison.js';
import {DiscountControl,discountTotals,noDiscount,type DiscountRule} from './SalesDiscountControl.js';
import {formatVnd} from '../../shared/vnd-format.js';
import {CheckList} from '../../app/CheckList.js';
import {productPhotoUrl} from '../products/ProductPhotos.js';
import {loadPosCopy,posCopySource,type PosSeed} from './pos-copy.js';
import {PosBookingPayment} from '../booking/PosBookingPayment.js';
import {PosBookingPicker,canProcess} from '../booking/PosBookingPicker.js';
import {PosBookingProcess} from '../booking/PosBookingProcess.js';
import type {Booking} from '../booking/BookingDetail.js';
import {PosReturn,type ReturnSource} from './PosReturn.js';
import {PosReturnPicker} from './PosReturnPicker.js';
import {dropReturnTarget,returnTarget} from './return-link.js';
import {ListToolbarIcon,type ToolbarIconName} from '../../app/ListToolbarIcon.js';
import {MoreMenu} from '../../app/MoreMenu.js';
import {storeProfilePath} from '../store-profile/store-profile-path.js';
import {ProductCreateDialog} from '../products/ProductCreateDialog.js';
import {productCatalog,type CatalogProduct} from '../products/product-catalog.js';
import './pos.css';
import { dateTimeVn } from '../../shared/date-time.js';
import { askConfirm } from '../../app/confirm.js';

export const posWorkspacePath='/orders/pos';
type Item=paths['/api/v1/pos/items']['get']['responses'][200]['content']['application/json']['items'][number];
type Customer={id:string;code:string;name:string};
type Line=PosLine;
const catalogSize=30;
const clock=dateTimeVn;
const money=(value:bigint)=>formatVnd(value,'');
const count=new Intl.NumberFormat('vi-VN');
const belowUnitCost=(price:string,cost:string)=>{const [whole='0',fraction='']=cost.split('.');return BigInt(price)*1000000n<BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));};
const stockText=(l:Item)=>'Tồn '+count.format(l.onHand)+(l.factor===1?'':' (đơn vị cơ bản)');
const lineKey=(l:Item)=>l.productId+'/'+l.unitId;
type Mode='quick'|'regular'|'delivery';
/** Lối tắt trên thanh đầu; thiếu quyền thì bỏ trống. */
/** Quyền lập phiếu trả ngay trong trang Bán hàng; bỏ trống là không được trả. */
type ReturnRights={canPrint:boolean;canDelivery:boolean};
type PosLinks={bookings?:string|undefined;returns?:string|undefined;returning?:ReturnRights|undefined;banks?:string|undefined};
type CartKind='invoice'|'booking'|'return';
type Returning=ReturnSource|'quick';
type Processing={booking:Booking;warehouses:{id:string;name:string}[]};
/** Một thẻ trên thanh đầu: hóa đơn, phiếu đặt mới, phiếu đặt đang lập hóa đơn, hoặc phiếu trả. */
type Tab={id:number;kind:CartKind;label:string;processing?:Processing;returning?:Returning};
type BookingRights={canBook?:boolean|undefined;canFindBookings?:boolean|undefined;canViewCustomers?:boolean|undefined};
type Slots={find:HTMLElement|null;tools:HTMLElement|null};
const modeIcons:Record<Mode,ToolbarIconName>={quick:'bolt',regular:'grid',delivery:'truck'};
const modeLabels:Record<Mode,string>={quick:'Bán nhanh',regular:'Bán thường',delivery:'Bán giao hàng'};
export function PosWorkspace({counterOnly=false,canDelivery=!counterOnly,canCollect=true,canCreateCustomer=false,canEditCustomer=false,canCreateProduct=false,canReadContact=false,canBook=false,canFindBookings=false,canViewCustomers=false,links={}}:BookingRights&{links?:PosLinks;canReadContact?:boolean;counterOnly?:boolean;canDelivery?:boolean;canCollect?:boolean;canCreateCustomer?:boolean;canEditCustomer?:boolean;canCreateProduct?:boolean}) {
  const [query,setQuery]=useSearchParams();
  const [source,setSource]=useState(()=>posCopySource(query,!canDelivery));
  const copy=useQuery({queryKey:['pos-copy',source],enabled:!!source,retry:false,gcTime:0,staleTime:Infinity,queryFn:({signal})=>loadPosCopy(source!,signal)});
  const copied=!!copy.data;
  const [bookingId,setBookingId]=useState(()=>canFindBookings?query.get('booking')??'':'');
  const picked=useQuery({queryKey:['pos-booking',bookingId],enabled:!!bookingId,retry:false,gcTime:0,staleTime:Infinity,queryFn:async({signal}):Promise<Processing>=>{
    const r=await api.GET('/api/v1/bookings',{signal,params:{query:{id:bookingId}}}),booking=r.data?.items[0];
    if(!booking)throw new Error(r.error?.detail??'Không tìm thấy phiếu đặt.');
    if(!canProcess(booking,!counterOnly))throw new Error('Không lập được hóa đơn từ '+booking.code+'. Phiếu phải đang mở và tài khoản cần đủ quyền.');
    return {booking,warehouses:r.data?.cashWarehouses??[]};
  }});
  const chosen=!!picked.data;
  useEffect(()=>{if(chosen)setQuery(old=>{old.delete('booking');return old;},{replace:true});},[chosen,setQuery]);
  // Bỏ tham số sau khi đã chép để tải lại trang không dựng lại giỏ vừa bán xong.
  useEffect(()=>{if(copied)setQuery(old=>{old.delete('copy');return old;},{replace:true});},[copied,setQuery]);
  const settings=useQuery({queryKey:settingsKey,enabled:!counterOnly,queryFn:({signal})=>fetchDeliverySettings(signal)});
  if(source&&copy.isPending)return <p role="status">Đang chép chứng từ…</p>;
  if(source&&copy.error)return <section className="card">
    <p role="alert">{copy.error.message}</p>
    <button type="button" className="button" onClick={()=>{setSource(undefined);setQuery({},{replace:true});}}>Mở hóa đơn trống</button>
    <Link className="button secondary" to={(source.kind==='BOOKING'?'/orders/bookings?id=':'/orders/invoices?id=')+source.id}>Về chứng từ cũ</Link>
  </section>;
  if(bookingId&&picked.isPending)return <p role="status">Đang mở phiếu đặt…</p>;
  if(bookingId&&picked.error)return <section className="card">
    <p role="alert">{picked.error.message}</p>
    <button type="button" className="button" onClick={()=>{setBookingId('');setQuery({},{replace:true});}}>Mở hóa đơn trống</button>
    <Link className="button secondary" to={'/orders/bookings?id='+bookingId}>Về phiếu đặt</Link>
  </section>;
  const target=links.returning?returnTarget(query):undefined;
  const kind:CartKind=canBook&&query.get('mode')==='booking'?'booking':'invoice';
  if(source&&copy.data)return <PosCarts canBook={canBook} canFindBookings={canFindBookings} canViewCustomers={canViewCustomers} kind={source.kind==='BOOKING'?'booking':'invoice'} initial={source.kind==='DELIVERY_INVOICE'?'delivery':'quick'} counterOnly={counterOnly} canDelivery={canDelivery} canCollect={canCollect} canCreateCustomer={canCreateCustomer} canEditCustomer={canEditCustomer} canCreateProduct={canCreateProduct} canReadContact={canReadContact} links={links} seed={copy.data}/>;
  if(counterOnly)return <PosCarts canBook={canBook} canFindBookings={canFindBookings} canViewCustomers={canViewCustomers} kind={kind} processing={picked.data} target={target} initial={canDelivery&&(query.get('mode')==='delivery'||!canCollect)?'delivery':'quick'} counterOnly canDelivery={canDelivery} canCollect={canCollect} canCreateCustomer={canCreateCustomer} canEditCustomer={canEditCustomer} canCreateProduct={canCreateProduct} canReadContact={canReadContact} links={links} />;
  if(settings.isPending)return <p role="status">Đang đọc thiết lập bán hàng…</p>;
  if(!settings.data)return <section className="card">
    <p role="alert">Không đọc được thiết lập bán hàng.</p>
    <button type="button" className="button" onClick={()=>void settings.refetch()}>Tải lại thiết lập</button>
  </section>;
  return <PosCarts canBook={canBook} canFindBookings={canFindBookings} canViewCustomers={canViewCustomers} kind={kind} processing={picked.data} target={target} initial={query.get('mode')==='delivery'||settings.data.defaultDelivery?'delivery':'quick'} canCreateCustomer={canCreateCustomer} canEditCustomer={canEditCustomer} canCreateProduct={canCreateProduct} canReadContact={canReadContact} links={links}/>;
}

function PosCarts({initial,kind,processing,target,canBook=false,canFindBookings=false,canViewCustomers=false,counterOnly=false,seed,canDelivery=!counterOnly,canCollect=true,canCreateCustomer=false,canEditCustomer=false,canCreateProduct=false,canReadContact=false,links={}}:BookingRights&{kind:CartKind;processing?:Processing|undefined;target?:Returning|'pick'|undefined;links?:PosLinks;canReadContact?:boolean;seed?:PosSeed;initial:Mode;counterOnly?:boolean;canDelivery?:boolean;canCollect?:boolean;canCreateCustomer?:boolean;canEditCustomer?:boolean;canCreateProduct?:boolean}) {
  const nextId=useRef(2);
  // Ô tìm hàng và nút cập nhật tồn thuộc về giỏ đang mở nhưng nằm trên thanh đầu.
  const [find,setFind]=useState<HTMLElement|null>(null),[tools,setTools]=useState<HTMLElement|null>(null);
  const slots={find,tools};
  const [,setQuery]=useSearchParams();
  const [start]=useState(target&&target!=='pick'&&(target!=='quick'||!counterOnly)?target:undefined);
  const counts=useRef({invoice:0,booking:0,return:start?1:0});
  function makeTab(id:number,next:CartKind,data?:Processing,returning?:Returning):Tab {
    if(returning)return {id,kind:'return',label:'Trả hàng '+(++counts.current.return),returning};
    return data?{id,kind:'invoice',label:data.booking.code,processing:data}:{id,kind:next,label:(next==='booking'?'Đặt hàng ':'Hóa đơn ')+(++counts.current[next])};
  }
  const [carts,setCarts]=useState<Tab[]>(()=>[start?{id:1,kind:'return',label:'Trả hàng 1',returning:start}:processing?{id:1,kind:'invoice',label:processing.booking.code,processing}:{id:1,kind,label:kind==='booking'?'Đặt hàng 1':'Hóa đơn 1'}]);
  const [picking,setPicking]=useState(false);
  const [returnPicking,setReturnPicking]=useState(target==='pick');
  // Bỏ tham số sau khi mở để tải lại trang không mở lại phiếu trả vừa ghi.
  useEffect(()=>{if(target)setQuery(old=>dropReturnTarget(old),{replace:true});},[target,setQuery]);
  const [active,setActive]=useState(1);
  const [lockedCart,setLockedCart]=useState<number>();
  const dirty=useRef(new Set<number>(seed?[1]:[]));
  const locked=lockedCart!==undefined;
  const tabs=useRef<HTMLElement>(null);
  // Nhiều thẻ thì thanh thẻ cuộn ngang; thẻ vừa mở phải nằm trong tầm nhìn.
  useEffect(()=>{tabs.current?.querySelector('[data-active]')?.scrollIntoView({block:'nearest',inline:'nearest'});},[active]);
  useEffect(()=>{if(!processing&&!start)counts.current[kind]=Math.max(1,counts.current[kind]);},[kind,processing]);
  function newCart(next:CartKind,data?:Processing,returning?:Returning) {
    const opened=data&&carts.find(cart=>cart.processing?.booking.id===data.booking.id);
    if(opened){setActive(opened.id);return;}
    const tab=makeTab(nextId.current++,next,data,returning);
    setCarts(current=>[...current,tab]);setActive(tab.id);
  }
  async function askClose(id:number) {
    if(locked)return;
    if(!dirty.current.has(id)||await askConfirm({title:'Bỏ nội dung tab này?',message:'Hàng, khách và khoản thanh toán chưa ghi sẽ mất.',action:'Bỏ nội dung',danger:true}))close(id);
  }
  function close(id:number) {
    if(locked)return;
    dirty.current.delete(id);
    const remaining=carts.filter(cart=>cart.id!==id);
    if(!remaining.length){const replacement=makeTab(nextId.current++,'invoice');setCarts([replacement]);setActive(replacement.id);return;}
    setCarts(remaining);
    if(active===id)setActive(remaining[Math.min(carts.findIndex(cart=>cart.id===id),remaining.length-1)]!.id);
  }
  return <div className="pos">
    <header className="pos-top">
      <h1 className="sr-only">Bán hàng</h1>
      <div ref={setFind} className="pos-slot" />
      <nav ref={tabs} aria-label="Chứng từ đang lập" className="pos-tabs">
        {carts.map(({id,label,kind:type,processing:data})=><span key={id} className="pos-tab" data-kind={data?'process':type} data-active={active===id||undefined}>
          <button type="button" aria-pressed={active===id}
            disabled={locked&&active!==id} onClick={()=>setActive(id)}>{type==='return'?<ListToolbarIcon name="undo"/>:(data||type==='booking')&&<ListToolbarIcon name="bag"/>}{label}</button>
          <button type="button" className="pos-tab-close" disabled={locked} aria-label={'Đóng '+(type==='invoice'&&!data?label.toLocaleLowerCase('vi'):label)}
            onClick={()=>void askClose(id)}><ListToolbarIcon name="close" /></button>
        </span>)}
        <button type="button" className="pos-top-icon pos-tab-add" disabled={locked} aria-label="Thêm hóa đơn" title="Thêm hóa đơn"
          onClick={()=>newCart('invoice')}><ListToolbarIcon name="plus" /></button>
        {canBook&&!locked&&<MoreMenu label="Thêm mới" icon="chevron">
          <button type="button" className="button secondary" onClick={()=>newCart('invoice')}><ListToolbarIcon name="note" /> Thêm mới hóa đơn</button>
          <button type="button" className="button secondary" onClick={()=>newCart('booking')}><ListToolbarIcon name="bag" /> Thêm mới đặt hàng</button>
        </MoreMenu>}
      </nav>
      <div className="pos-links">
        {!locked&&canFindBookings&&<button type="button" className="pos-top-icon" aria-label="Xử lý đặt hàng" title="Xử lý đặt hàng" onClick={()=>setPicking(true)}><ListToolbarIcon name="bag" /></button>}
        {!locked&&links.returns&&(links.returning?<button type="button" className="pos-top-icon" aria-label="Trả hàng" title="Trả hàng" onClick={()=>setReturnPicking(true)}><ListToolbarIcon name="undo" /></button>
          :<a className="pos-top-icon" href={links.returns} target="_blank" rel="noopener" aria-label="Danh sách trả hàng (mở thẻ mới)" title="Danh sách trả hàng (mở thẻ mới)"><ListToolbarIcon name="undo" /></a>)}
        <span ref={setTools} className="pos-slot-tools" />
        {!locked&&<MoreMenu label="Menu bán hàng" icon="menu">
          <Link className="button secondary" to="/" aria-label="Về trang quản lý"><ListToolbarIcon name="back" /> Quản lý</Link>
          {canFindBookings&&<button type="button" className="button secondary" onClick={()=>setPicking(true)}><ListToolbarIcon name="check" /> Xử lý đặt hàng</button>}
          {links.returning&&<button type="button" className="button secondary" onClick={()=>setReturnPicking(true)}><ListToolbarIcon name="undo" /> Chọn hóa đơn trả hàng</button>}
          {links.bookings&&<Link className="button secondary" to={links.bookings}><ListToolbarIcon name="bag" /> Đặt hàng</Link>}
          <Link className="button secondary" to="/orders/invoices"><ListToolbarIcon name="note" /> Hóa đơn</Link>
          {!counterOnly&&<Link className="button secondary" to="/settings/orders"><ListToolbarIcon name="settings" /> Thiết lập Đơn hàng</Link>}
        </MoreMenu>}
      </div>
    </header>
    {locked&&<p role="status" className="work-notice pos-locked">Xác minh giao dịch hiện tại trước khi đổi hoặc đóng tab.</p>}
    {picking&&<PosBookingPicker admin={!counterOnly} canViewCustomers={canViewCustomers} close={()=>setPicking(false)} pick={(booking,warehouses)=>{setPicking(false);newCart('invoice',{booking,warehouses});}}/>}
    {returnPicking&&links.returning&&<PosReturnPicker admin={!counterOnly} canDelivery={links.returning.canDelivery} close={()=>setReturnPicking(false)} pick={picked=>{setReturnPicking(false);newCart('return',undefined,picked);}}/>}
    {carts.map(({id,label,kind:type,processing:data,returning})=><section key={id} className="pos-cart" hidden={active!==id} aria-label={'Giỏ '+(type==='invoice'&&!data?label.toLocaleLowerCase('vi'):label)}
      onChangeCapture={()=>dirty.current.add(id)} onClickCapture={()=>dirty.current.add(id)}>
      {returning?<PosReturn source={returning} admin={!counterOnly} canPrint={!!links.returning?.canPrint} active={active===id} find={find}
        lock={value=>setLockedCart(current=>value?id:current===id?undefined:current)} onCompleted={()=>setTimeout(()=>dirty.current.delete(id))} onClose={()=>{dirty.current.delete(id);close(id);}}/>
      :data?<PosBookingProcess booking={data.booking} warehouses={data.warehouses} admin={!counterOnly} canCollect={canCollect} canReadContact={canReadContact} locked={lockedCart===id}
        lock={value=>setLockedCart(current=>value?id:current===id?undefined:current)} onCompleted={()=>setTimeout(()=>dirty.current.delete(id))} onClose={()=>{dirty.current.delete(id);close(id);}}/>
      :<PosCart booking={type==='booking'} canViewCustomers={canViewCustomers} {...(id===1&&seed&&{seed})} active={active===id} initial={initial} counterOnly={counterOnly} canDelivery={canDelivery} canCollect={canCollect} canCreateCustomer={canCreateCustomer} canEditCustomer={canEditCustomer} canCreateProduct={canCreateProduct} canReadContact={canReadContact} links={links} slots={slots} onLock={value=>setLockedCart(current=>value?id:current===id?undefined:current)}
        onCompleted={()=>dirty.current.delete(id)}/>}
    </section>)}
  </div>;
}

function PosClock() {
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),15000);return ()=>window.clearInterval(timer);},[]);
  return <time className="pos-clock">{clock.format(now)}</time>;
}

function PosPhoto({id}:{id:string|null}) {
  const [failed,setFailed]=useState(false);
  return <span className="pos-item-photo" aria-hidden="true">{id&&!failed
    ?<img src={productPhotoUrl(id)} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/>:<ListToolbarIcon name="parcel"/>}</span>;
}

function PosCart({booking=false,canViewCustomers=false,seed,active,initial,counterOnly=false,canDelivery=!counterOnly,canCollect=true,canCreateCustomer=false,canEditCustomer=false,canCreateProduct=false,canReadContact=false,links={},slots,onLock,onCompleted}:{/** Giỏ đặt hàng: không giữ tồn nên không chặn khi vượt tồn, giá theo bảng giá. */booking?:boolean;canViewCustomers?:boolean;links?:PosLinks;slots:Slots;canReadContact?:boolean;seed?:PosSeed;active:boolean;initial:Mode;counterOnly?:boolean;canDelivery?:boolean;canCollect?:boolean;canCreateCustomer?:boolean;canEditCustomer?:boolean;canCreateProduct?:boolean;onLock:(value:boolean)=>void;onCompleted:()=>void}) {
  const [warehouseId,warehouse]=useState(seed?.warehouseId??'');
  const [priceListId,priceList]=useState('');
  const [strictPriceList,setStrictPriceList]=useState(false);
  const [priceTarget,setPriceTarget]=useState<string>();
  const [stockTarget,setStockTarget]=useState<{line:Line;opener:HTMLButtonElement}>();
  const [invoiceNote,setInvoiceNote]=useState('');
  const priceInput=useRef<HTMLSelectElement>(null);
  const [mode,setMode]=useState<Mode>(booking&&initial==='delivery'?'quick':initial);
  // Bán thường và Bán giao hàng dùng chung cột phải cho danh mục và phần thanh toán.
  const [checkout,setCheckout]=useState(!booking&&initial==='delivery');
  const browsing=mode!=='quick'&&!checkout;
  // Nhập thường: thêm hàng xong nhảy vào ô số lượng thay vì quét tiếp.
  const [manual,setManual]=useState(false);
  const typeQuantityFor=useRef<string>(undefined);
  const list=useRef<HTMLDivElement>(null),unpick=useRef<HTMLButtonElement>(null);
  const [term,setTerm]=useState('');
  const [groupIds,setGroupIds]=useState<string[]>([]);
  const [catalogPage,setCatalogPage]=useState({source:'',page:1});
  const [name,setName]=useState('');
  const [quickOpen,setQuickOpen]=useState(false);
  const [editingCustomer,setEditingCustomer]=useState(false);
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
  useEffect(()=>{
    const key=typeQuantityFor.current;
    if(!key)return;
    typeQuantityFor.current=undefined;
    const input=[...list.current?.querySelectorAll<HTMLElement>('[data-item]')??[]].find(row=>row.dataset.item===key)?.querySelector<HTMLInputElement>('input[type="number"]');
    input?.focus();input?.select();
  },[lines]);
  // Nghe trên document vì lúc vừa mở màn hoặc đổi hóa đơn, con trỏ chưa nằm trong giỏ. Chỉ giỏ đang hiện nhận phím.
  useEffect(()=>{
    if(!active||priceTarget!==undefined||stockTarget!==undefined)return;
    const shortcut=(event:KeyboardEvent)=>{
      if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!['F3','F4','F6'].includes(event.key)||document.querySelector('[role="alertdialog"]'))return;
      event.preventDefault();
      if(event.key==='F6'){setManual(value=>!value);return;}
      (event.key==='F3'?productInput.current:customerInput.current??unpick.current)?.focus();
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
  const groups=useQuery({queryKey:['catalog-settings','categories'],enabled:browsing,retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/catalog-settings/{kind}',{signal,params:{path:{kind:'categories'}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được nhóm hàng.');
    return r.data;
  }});
  // Lọc nhóm và chuyển trang chỉ có trên danh mục; ô tìm trên thanh đầu luôn tìm trong toàn bộ hàng.
  const categoryId=browsing?groupIds:[];
  const source=JSON.stringify([picked,priceListId,strictPriceList,term,categoryId]);
  const page=catalogPage.source===source?catalogPage.page:1;
  const items=useQuery({queryKey:['pos-items',picked,priceListId,strictPriceList,term,categoryId,page],enabled:!!picked&&(browsing||!!term.trim()),queryFn:async ({signal})=>{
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
    if(manual)typeQuantityFor.current=lineKey(item);
    add(item);
    if(browsing)return;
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
      if(manual)typeQuantityFor.current=lineKey(item);
      add(item);
    } catch(error) {
      setScanError('Chưa thêm được '+code+'. '+(error instanceof Error&&!(error instanceof TypeError)?error.message:'Kiểm tra kết nối rồi thử lại.'));
    }
  }
  async function changeSource(kind:'warehouse'|'price',value:string) {
    cartVersion.current++;
    if(kind==='price'&&lines.length){setPriceTarget(value);return;}
    if(kind==='warehouse'&&lines.length&&!await askConfirm({title:'Đổi kho?',message:'Các dòng đang chọn sẽ bị xóa khỏi giỏ.',action:'Đổi kho',danger:true}))return;
    setLines([]);setDocumentDiscount(noDiscount);setNotice('');
    if(kind==='warehouse') warehouse(value); else {priceList(value);setStrictPriceList(false);}
  }
  /** Mở danh mục thì bỏ từ khóa vừa quét, nếu không danh mục chỉ còn đúng hàng đó. */
  function browse(){setTerm('');setCheckout(false);}
  function chooseMode(next:Mode){setMode(next);if(next==='regular')browse();else setCheckout(next==='delivery');}
  const goods=lines.reduce((sum,l)=>sum+l.quantity,0);
  const stockValid=lines.every(l=>(demand.get(l.productId)??0)<=l.onHand);
  const found=items.data?.items,foundTotal=items.data?.total??0,pages=Math.max(1,Math.ceil(foundTotal/catalogSize));
  const catalog=found&&<>
    {found.length===0&&<p className="work-hint">Không tìm thấy hàng phù hợp.</p>}
    <ul>{found.map(i=><li key={lineKey(i)}><button type="button" className="pos-item" disabled={i.unitPriceVnd===null} onClick={()=>pick(i)}>
      <PosPhoto key={i.primaryImageId} id={i.primaryImageId}/>
      <span className="pos-item-code">{i.sku}</span> <span className="pos-item-name">{i.name}</span>{' '}
      <span className="pos-item-price">{i.unitPriceVnd===null?'Chưa có giá':formatVnd(i.unitPriceVnd)+' / '+i.unitName}</span>{' '}
      <span className="pos-item-stock"><span data-empty={i.onHand<=0||undefined}>Tồn {count.format(i.onHand)}</span>{i.bookedQuantity!=null&&Number(i.bookedQuantity)>0&&<>{' · '}<span>{'Khách đặt '+count.format(Number(i.bookedQuantity))}</span></>}</span></button></li>)}</ul>
    {!browsing&&foundTotal>found.length&&<p className="work-hint">Còn {count.format(foundTotal-found.length)} hàng khác. Gõ thêm để thu hẹp.</p>}</>;
  const showResults=!browsing&&resultsOpen&&!!term.trim()&&!locked;
  const finderBox=<div className="pos-find">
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
        <input type="search" ref={productInput} disabled={locked} aria-label="Hàng hóa (F3)" placeholder="Tìm hàng hóa (F3)" value={term} maxLength={100}
          onFocus={()=>setResultsOpen(true)} onClick={()=>setResultsOpen(true)} onChange={e=>{setTerm(e.target.value);setResultsOpen(true);}}/></label>
      {/* Luôn giữ nút tạo hàng trên trang để hộp đang mở không mất khi danh sách đóng. */}
      {!counterOnly&&canCreateProduct&&picked&&!locked&&<ProductCreateDialog catalog={productCatalog} singleOnly requireSalePrice canManageUnits onCreated={()=>{}} onSingleCreated={product=>void createdProduct(product)}
        launcher={{button:<button ref={quickProductButton} type="button" className="pos-find-add" aria-label="Thêm hàng mới" title="Thêm hàng mới"><ListToolbarIcon name="plus" /></button>,restoreFocus:()=>quickProductButton.current?.focus()}}/>}
      {showResults&&<section className="list-toolbar-popover pos-results" aria-label="Hàng có thể chọn">
        {catalog||<p role="status" className="work-hint">{items.error?'Không tải được hàng.':'Đang tìm hàng…'}</p>}
        {!counterOnly&&canCreateProduct&&picked&&<button type="button" className="pos-results-add" onClick={()=>quickProductButton.current?.click()}><ListToolbarIcon name="plus" /> Thêm mới hàng hóa</button>}
      </section>}
    </div>
    <button type="button" className="pos-top-icon" aria-pressed={manual} disabled={locked} aria-label="Nhập thường (F6)" onClick={()=>setManual(!manual)}
      title={manual?'Đang nhập thường: thêm hàng rồi gõ số lượng. Nhấn F6 để nhập nhanh':'Đang nhập nhanh: mỗi lần quét cộng 1. Nhấn F6 để nhập thường'}><ListToolbarIcon name="barcode" /></button>
  </div>;
  return <div className="pos-body" data-mode={mode} data-view={browsing?'catalog':'checkout'}>
    {active&&slots.find&&createPortal(finderBox,slots.find)}
    {active&&slots.tools&&lines.length>0&&createPortal(<button type="button" className="pos-top-icon" disabled={refreshingStock||locked} aria-label="Cập nhật tồn kho" title={refreshingStock?'Đang cập nhật tồn…':'Cập nhật tồn kho'}
      onClick={()=>void refreshStock()}><ListToolbarIcon name="refresh" /></button>,slots.tools)}
    <fieldset className="pos-sale" disabled={locked}><legend className="sr-only">Giỏ bán hàng</legend>
      <div className="pos-lines">
        {scanError&&<p role="alert" className="pos-alert pos-scan-error">{scanError}</p>}
        {options.error&&<p role="alert" className="pos-alert">{options.error.message}</p>}
        {options.data&&!picked&&<p role="alert" className="pos-alert">Chưa có kho đang hoạt động.</p>}
        {items.error&&<p role="alert" className="pos-alert">{items.error.message}</p>}
        <h2 className="sr-only">Giỏ hàng</h2>
        <div className="pos-list" ref={list}>
          {!lines.length&&<div className="pos-empty"><p>Chưa có hàng.</p><p><span className="pos-key">Nhấn F3 để tìm</span><span className="pos-touch">Tìm hàng ở ô phía trên</span> theo mã, tên hoặc mã vạch.</p></div>}
          {lines.length>0&&<ul>{lines.map((l,index)=>{
            const over=(demand.get(l.productId)??0)>l.onHand;
            const effective=effectivePrice(l);
            const net=effective===null?undefined:discountTotals([{...l,unitPriceVnd:effective}],noDiscount)?.net;
            const off=effective===null||net===undefined?0n:BigInt(effective)*BigInt(l.quantity)-net;
            const belowCost=!counterOnly&&effective!==null&&l.unitCostVnd!=null&&belowUnitCost(effective,l.unitCostVnd);
            const patch=(next:Partial<Line>)=>setLines(previous=>previous.map(x=>x.clientLineId===l.clientLineId?{...x,...next}:x));
            const change=(n:number)=>{if(Number.isInteger(n)&&n>=1&&n<=1000000)patch({quantity:n});};
            return <li key={l.clientLineId} aria-label={'Dòng '+(index+1)+' · '+l.sku} className="pos-line" data-item={lineKey(l)} data-over={over&&!booking||undefined}>
              <span className="pos-line-order" aria-hidden="true">{index+1}</span>
              <button type="button" className="pos-line-remove" aria-label={'Bỏ dòng '+l.sku} title={'Bỏ dòng '+l.sku}
                onClick={()=>setLines(lines.filter(x=>x.clientLineId!==l.clientLineId))}><ListToolbarIcon name="trash" /></button>
              <span className="pos-line-sku">{l.sku}</span>
              <div className="pos-line-name"><strong>{l.name}</strong>
                <span className="work-hint">{l.unitName} · {stockText(l)}</span>
                {belowCost&&<span role="status" className="pos-alert">Giá bán thấp hơn giá vốn.</span>}
                {!l.open&&l.note?.trim()&&<span className="work-hint pos-line-notes">{l.note.trim()}</span>}
                {over&&(booking?<span role="status" className="work-hint">Vượt tồn kho, vẫn đặt được.</span>:<span role="alert" className="pos-alert">Số lượng bán vượt tồn kho.</span>)}</div>
              <div className="pos-quantity">
                <button type="button" aria-label={'Bớt 1 '+l.sku} disabled={l.quantity<=1} onClick={()=>change(l.quantity-1)}>−</button>
                <label><span className="sr-only">Số lượng</span><input type="number" min="1" max="1000000" value={l.quantity} onChange={e=>change(e.target.valueAsNumber)}
                  onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();productInput.current?.focus();productInput.current?.select();setResultsOpen(false);}}}/></label>
                <button type="button" aria-label={'Thêm 1 '+l.sku} disabled={l.quantity>=1000000} onClick={()=>change(l.quantity+1)}>+</button>
              </div>
              <PosLinePrice line={l} effective={effective} off={off} net={net} editable={booking||!counterOnly} fixedPrice={booking} change={patch}/>
              <span className="pos-line-sum">{net===undefined?'—':money(net)}</span>
              <button type="button" className="pos-line-edit" disabled={lines.length>=100} aria-label={'Thêm dòng riêng '+l.sku} title="Thêm dòng riêng cùng mã" onClick={()=>addSeparate(l)}><ListToolbarIcon name="plus" /></button>
              <MoreMenu label={'Thao tác khác '+l.sku}>
                <button type="button" className="button secondary" aria-expanded={!!l.open} aria-label={'Ghi chú '+l.sku} onClick={()=>patch({open:!l.open})}><ListToolbarIcon name="note" /> {l.open?'Ẩn ô ghi chú':'Ghi chú dòng'}</button>
                <button type="button" className="button secondary" aria-label={'Xem tồn '+l.sku}
                  onClick={e=>setStockTarget({line:l,opener:e.currentTarget.closest('[data-more-menu]')?.querySelector<HTMLButtonElement>(':scope > button')??e.currentTarget})}><ListToolbarIcon name="parcel" /> Xem tồn</button>
              </MoreMenu>
              {l.open&&<input className="pos-line-note" aria-label={'Ghi chú dòng '+l.sku} placeholder="Ghi chú dòng" maxLength={500} value={l.note??''}
                onChange={e=>patch({note:e.target.value})}/>}
            </li>;})}</ul>}
        </div>
        <div className="pos-foot">
          <label className="pos-order-note"><ListToolbarIcon name="pencil" /><input aria-label={booking?'Ghi chú phiếu đặt':'Ghi chú hóa đơn'} placeholder="Ghi chú đơn hàng" maxLength={500} value={invoiceNote} onChange={e=>setInvoiceNote(e.target.value)}/></label>
          {browsing&&<p className="pos-foot-total"><span>Tổng tiền hàng</span> <span className="pos-count">{count.format(goods)}</span> <strong>{pricing?money(pricing.merchandise):'—'}</strong></p>}
        </div>
      </div>
    </fieldset>
    {priceTarget!==undefined&&active&&<PosPriceComparison warehouseId={picked} priceListId={priceTarget} lines={lines} documentDiscount={documentDiscount}
      listName={options.data?.priceLists.find(p=>p.id===priceTarget)?.name??'Bảng giá chung'} close={()=>setPriceTarget(undefined)}
      restoreFocus={()=>priceInput.current?.focus()} confirm={(newLines,newDocument)=>{setLines(newLines);setDocumentDiscount(newDocument);priceList(priceTarget);setStrictPriceList(!!priceTarget);setPriceTarget(undefined);setNotice('Đã đổi bảng giá. Xác nhận lại tiền khách đưa.');}}/>}
    {stockTarget&&active&&<PosStockDialog line={stockTarget.line} warehouseId={picked} close={()=>setStockTarget(undefined)} restoreFocus={()=>stockTarget.opener.focus()}/>}
    <aside className="pos-pay" aria-label="Khách hàng và thanh toán">
      <fieldset className="pos-head" disabled={locked}><legend className="sr-only">Khách hàng</legend>
        <div className="pos-meta"><ListToolbarIcon name="user" /><SellerSelect value={sellerId} change={setSellerId} disabled={locked}/><PosClock/></div>
        <div className="pos-meta">
          <label className="pos-source"><ListToolbarIcon name="tag" /><span>Bảng giá</span><select ref={priceInput} value={priceListId} onChange={e=>void changeSource('price',e.target.value)}><option value="">Bảng giá chung</option>
            {options.data?.priceLists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          {/* Cửa hàng có một kho thì không cần chọn. */}
          {(options.data?.warehouses.length??0)>1&&<label className="pos-source"><span>Kho</span><select value={picked} onChange={e=>void changeSource('warehouse',e.target.value)}>{options.data?.warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
        </div>
        <div className="pos-customer">
          {booking&&!canViewCustomers?<p className="work-hint">Đặt hàng cho Khách lẻ. Cần quyền xem khách hàng để chọn khách.</p>:customer?<div className="pos-chosen"><ListToolbarIcon name="user" />{canEditCustomer?<button type="button" className="pos-customer-name" title={'Sửa khách '+customer.code+' · '+customer.name} onClick={()=>setEditingCustomer(true)}>{customer.name}</button>:<strong title={customer.code+' · '+customer.name}>{customer.name}</strong>}<span className="work-hint">{customer.code}</span>
              <button ref={unpick} type="button" className="pos-unpick" aria-label="Bỏ chọn khách" title="Bỏ chọn khách" onClick={()=>{setCustomer(undefined);requestAnimationFrame(()=>customerInput.current?.focus());}}><ListToolbarIcon name="close" /></button></div>
            :<div className="pos-customer-find" onKeyDown={e=>{if(e.key==='Escape'&&name){e.preventDefault();setName('');customerInput.current?.focus();}}}>
              <ListToolbarIcon name="search" /><input ref={customerInput} value={name} maxLength={100} aria-label="Khách hàng (F4)" placeholder="Tìm khách hàng (F4)" autoComplete="off" onChange={e=>setName(e.target.value)}/>
              {canCreateCustomer&&<button type="button" className="pos-find-add" aria-label="Thêm khách" title="Thêm khách" onClick={()=>setQuickOpen(true)}><ListToolbarIcon name="plus" /></button>}
              {!!name.trim()&&customers.data&&(customers.data.length?<ul className="list-toolbar-popover pos-people">{customers.data.map(c=><li key={c.id}><button type="button" aria-label={c.code+' · '+c.name} onClick={()=>{setCustomer(c);setName('');requestAnimationFrame(()=>unpick.current?.focus());}}>
                  <strong>{c.name}</strong><span className="work-hint">Mã: {c.code}</span></button></li>)}</ul>
                :<p role="status" className="list-toolbar-popover pos-people work-hint">Không tìm thấy khách phù hợp.</p>)}
            </div>}
          {editingCustomer&&customer&&active&&<CustomerEditorById id={customer.id} canEditAddress={false} onClose={()=>setEditingCustomer(false)}
            onSaved={item=>{setCustomer(item);setEditingCustomer(false);}}/>}
          {quickOpen && canCreateCustomer && active && <CustomerEditor quick canEditAddress={false}
            initialQuery={customers.data?.length===0 && !customers.isFetching?name:''} onClose={()=>setQuickOpen(false)}
            onSaved={(_id, item)=>{setCustomer(item);setName('');setQuickOpen(false);}} />}
          {customers.error&&<p role="alert" className="pos-alert">{customers.error.message}</p>}
          {customer&&!counterOnly&&<div role="status" className="work-hint">{debt.data?<><dl className="pos-debt">
            <div><dt>Số dư ghi nhận</dt><dd>{formatVnd(debt.data.ledgerBalanceVnd)}</dd></div>
            <div><dt>Nợ POS có thể thu</dt><dd>{formatVnd(debt.data.receivableVnd)}</dd></div>
            <div><dt>COD còn theo dõi</dt><dd>{formatVnd(debt.data.carrierOutstandingVnd)}</dd></div></dl>
            {!debt.data.openingVerified&&<p>Chưa xác nhận số dư đầu kỳ</p>}</>:debt.isError?'Không đối chiếu được số nợ.':'Đang tải nợ…'}</div>}
        </div>
      </fieldset>
      {notice&&<p role="status" className="pos-notice">{notice}</p>}
      {browsing&&<section className="pos-catalog" aria-label="Hàng có thể chọn"><h2 className="sr-only">Danh mục hàng</h2>
        {groups.isError?<p role="alert" className="pos-alert">{groups.error.message} <button type="button" className="text-link" onClick={()=>void groups.refetch()}>Tải lại</button></p>
          :<CheckList label="Nhóm hàng" options={(groups.data??[]).map(g=>({id:g.id,label:g.name}))} value={groupIds} onChange={setGroupIds}/>}
        <div className="pos-catalog-list">{items.isLoading&&<p role="status" className="work-hint">Đang tải hàng…</p>}{catalog}</div>
        <div className="pos-catalog-foot">
          {pages>1&&<nav className="pos-pages" aria-label="Trang danh mục hàng">
            <button type="button" aria-label="Trang trước" disabled={page<=1} onClick={()=>setCatalogPage({source,page:page-1})}><ListToolbarIcon name="chevronLeft" /></button>
            <span role="status"><span className="sr-only">Trang </span>{page}/{pages}</span>
            <button type="button" aria-label="Trang sau" disabled={page>=pages} onClick={()=>setCatalogPage({source,page:page+1})}><ListToolbarIcon name="chevronRight" /></button></nav>}
          <button type="button" className="button" onClick={()=>setCheckout(true)}>{booking?'Thông tin đặt hàng':mode==='delivery'?'Thông tin giao hàng':'Thanh toán'}</button>
        </div></section>}
      {/* Ẩn chứ không bỏ, để số tiền và người nhận đã nhập còn nguyên khi quay lại chọn hàng. */}
      <div className="pos-checkout" hidden={browsing}>
        {mode!=='quick'&&<button type="button" className="pos-back" disabled={locked} onClick={browse}><ListToolbarIcon name="chevronLeft" /> Chọn từ danh mục hàng</button>}
        <fieldset className="pos-summary" disabled={locked}><legend className="sr-only">Tổng tiền</legend>
          {pricing?<p className="pos-row"><span>Tổng tiền hàng <span className="pos-count" title="Tổng số lượng">{count.format(goods)}</span></span><span>{money(pricing.merchandise)}</span></p>
            :<p role="alert" className="pos-alert">Giảm giá không hợp lệ.</p>}
          {(booking||!counterOnly)&&<DiscountControl segmented text="Giảm giá" label="Giảm giá toàn phiếu" rule={documentDiscount} onChange={setDocumentDiscount}/>}
          {documentDiscount.kind==='PERCENT'&&pricing&&pricing.documentVnd>0n&&<p className="pos-row pos-off"><span>Số tiền giảm</span><span>−{money(pricing.documentVnd)}</span></p>}
          {pricing&&<p className="pos-row pos-due"><span>{mode==='delivery'?'Tiền hàng sau giảm':'Khách cần trả'}</span> <strong>{formatVnd(total)}</strong></p>}
        </fieldset>
      {mode==='delivery'&&options.data?.pickupAddressConfigured===false&&<p role="alert" className="pos-alert">Chưa có địa chỉ lấy hàng. {counterOnly?'Báo Admin bổ sung tại Thông tin cửa hàng.':<Link to={storeProfilePath} className="text-link" target="_blank" rel="noopener">Bổ sung trong Thông tin cửa hàng (mở tab mới)</Link>} Bạn vẫn có thể lập hóa đơn giao hàng.</p>}
      {booking?<PosBookingPayment active={active} total={total} warehouseId={picked} canDeposit={!counterOnly} canReadContact={canReadContact} lock={lock}
        allowed={lines.length>0&&lines.length<=100&&pricing!==undefined}
        cart={{note:invoiceNote.trim(),...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(customer&&{customerId:customer.id}),...discountPayload,
          lines:cartLines.map(({clientLineId,productId,unitId,quantity,expectedUnitPriceVnd,discount,note})=>({clientLineId,productId,unitId,quantity,expectedUnitPriceVnd,...(discount&&{discount}),...(note&&{note})}))}}
        completed={message=>{setNotice(message);setSellerId('');setInvoiceNote('');setLines([]);setDocumentDiscount(noDiscount);setCustomer(undefined);setTerm('');setScanError('');setTimeout(onCompleted);}}/>
        :mode==='delivery'?<DeliveryOrder customer={customer} canReadContact={canReadContact} canCollect={canCollect} staff={counterOnly} goods={total} validPricing={pricing!==undefined&&stockValid} locked={locked} lock={lock}
        cart={{warehouseId:picked,...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(strictPriceList&&priceListId&&{requireListPrice:true as const}),...(customer&&{customerId:customer.id}),
          lines:cartLines,...discountPayload,...(invoiceNote.trim()&&{note:invoiceNote.trim()})}}
        complete={r=>{setNotice('Đã lập '+r.invoiceCode+' · Vận đơn '+r.code);setSellerId('');setInvoiceNote('');setLines([]);setDocumentDiscount(noDiscount);setCustomer(undefined);setTerm('');setScanError('');onCompleted();}}/>
        :<PosPayment allowCredit={!counterOnly} bankSettings={links.banks} banks={options.data?.banks??[]} allowed={!!picked&&lines.length>0&&lines.length<=100
        &&pricing!==undefined&&total<=999999999999999999n&&stockValid}
        cart={{warehouseId:picked,...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(strictPriceList&&priceListId&&{requireListPrice:true as const}),...(customer&&{customerId:customer.id}),expectedTotalVnd:String(total),
          lines:cartLines,...discountPayload,...(invoiceNote.trim()&&{note:invoiceNote.trim()})}}
        lock={lock} completed={r=>{setNotice('Đã lưu '+r.code+' · Tiền thừa: '+formatVnd(r.changeVnd));setSellerId('');setInvoiceNote('');setLines([]);setDocumentDiscount(noDiscount);setCustomer(undefined);setTerm('');setScanError('');onCompleted();}}/>}
      </div>
    </aside>
    <div className="pos-modes" role="group" aria-label="Chế độ">
      {(Object.keys(modeLabels) as Mode[]).filter(m=>booking?m!=='delivery':m==='delivery'?canDelivery:canCollect).map(m=><button key={m} type="button" aria-pressed={mode===m} disabled={locked} onClick={()=>chooseMode(m)}><ListToolbarIcon name={modeIcons[m]} /> {modeLabels[m]}</button>)}
    </div>
  </div>;
}
