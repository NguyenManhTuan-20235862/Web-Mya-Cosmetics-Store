
import {Link,useSearchParams} from 'react-router';
import {useEffect,useId,useRef,useState} from 'react';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton} from '../../app/WorkSearch.js';
import {CheckList} from '../../app/CheckList.js';
import {distinctLabels} from '../../shared/distinct-labels.js';
import {matchesReportOption} from '../../shared/report-option-search.js';
import {formatVndDecimal} from '../../shared/vnd-format.js';
import {periodRange,reportPeriods,reportSections,type ReportPeriod} from './report-periods.js';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {ReportDownloads} from './ReportDownloads.js';
import './report-viewer.css';

type Page=components['schemas']['ReportSamplePage'];
type Filters=components['schemas']['ReportSampleInput'];
const stamp=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});
export const reportAmount=(v:string|null)=>v===null?'N/A':formatVndDecimal(v);
// Costs, profits and summary values carry their unit in the label.
const inVnd=(label:string)=>label.endsWith('(VND)');
const wholeNumber=new Intl.NumberFormat('vi-VN',{useGrouping:'always'});
/** Số lượng và tỷ lệ theo kiểu Việt Nam, giữ nguyên số chữ số lẻ máy chủ trả. */
const plainNumber=(value:string)=>{
  const match=/^(-?)(\d+)(?:\.(\d+))?$/u.exec(value);
  return match?match[1]+wholeNumber.format(BigInt(match[2]!))+(match[3]?','+match[3]:''):value;
};
const display=(label:string,value:string|null)=>value===null||value==='N/A'?'N/A':inVnd(label)?reportAmount(value):plainNumber(value);
const saleMethods={POS:'Tại quầy',DELIVERY:'Giao hàng'},paymentMethods={CASH:'Tiền mặt',BANK:'Ngân hàng'};
const bookingStates=[{id:'DRAFT',label:'Phiếu tạm'},{id:'OPEN',label:'Đang mở'},{id:'COMPLETED',label:'Đã lập hóa đơn'},{id:'FINISHED',label:'Đã kết thúc'}];
const groupings={SKU:'SKU / đơn vị bán',PRODUCT:'Hàng hóa',GROUP:'Nhóm hàng'};
/** Tên hai cột đầu và cột thời điểm theo từng báo cáo; null là mọi dòng cùng một thời điểm nên ghi một lần ở đầu. */
function rowHeads({report,groupBy}:Filters):{code:string;label:string;at:string|null}{
  const stock=report==='GOODS_STOCK_VALUE'||report==='GOODS_STOCK_MOVEMENT';
  if(report==='ENGINE_SAMPLE')return {code:'Mã',label:'Diễn giải',at:'Thời điểm'};
  if(report==='GOODS_STOCK_DETAIL')return {code:'Mã chứng từ',label:'Hàng hóa',at:'Thời điểm'};
  if((report==='GOODS_SALES'||report==='GOODS_PROFIT')&&groupBy==='GROUP')return {code:'Mã',label:'Nhóm hàng',at:'Gần nhất'};
  if(report.startsWith('GOODS_')||report.endsWith('_GOODS')&&report!=='DAILY_GOODS')return {code:'Mã hàng',label:'Tên hàng',at:stock?null:'Gần nhất'};
  if(report.startsWith('CUSTOMER_'))return {code:'Mã khách',label:'Khách hàng',at:'Gần nhất'};
  if(report.startsWith('SUPPLIER_'))return {code:'Mã NCC',label:'Nhà cung cấp',at:'Gần nhất'};
  if(report.startsWith('EMPLOYEE_')||report==='SALES_EMPLOYEES')return {code:'Mã nhân viên',label:'Người bán',at:'Gần nhất'};
  return {code:'Mã chứng từ',label:'Loại chứng từ',at:'Thời điểm'};
}
const sourceId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;
/** Mã trống hiện "—"; chứng từ thiếu mã chỉ hiện đoạn đầu của ID nguồn, ID đủ nằm ở chú thích và tệp xuất. */
const rowCode=(code:string)=>!code?'—':sourceId.test(code)?<span title={code}>Thiếu mã ({code.slice(0,8)})</span>:code;
/** Ghi chú làm đổi cách đọc số: luôn hiện. Các ghi chú còn lại là cách tính, để gập. */
const isWarning=(note:string)=>note.includes('đơn giao chưa lấy hàng')||note.includes('do tài khoản này');
const chartMicros=(value:string|null)=>{const v=value??'0',negative=v.startsWith('-'),[whole,fraction='']=v.replace(/^-/u,'').split('.');return BigInt(whole!+fraction.padEnd(6,'0'))*(negative?-1n:1n);};
const reportNames:Record<Filters['report'],string>={ENGINE_SAMPLE:'Báo cáo thử',DAILY_SALES:'Cuối ngày · Bán hàng',DAILY_GOODS:'Cuối ngày · Hàng hóa',DAILY_CASH:'Cuối ngày · Thu chi',SALES_TIME:'Bán hàng · Thời gian',SALES_GROSS_PROFIT:'Bán hàng · Lợi nhuận gộp',SALES_RETURNS:'Bán hàng · Trả hàng',BOOKING_GOODS:'Đặt hàng · Hàng hóa',CUSTOMER_SALES:'Khách hàng · Bán hàng',CUSTOMER_PROFIT:'Khách hàng · Lợi nhuận',CUSTOMER_DEBT:'Khách hàng · Công nợ',CUSTOMER_GOODS:'Khách hàng · Hàng bán theo khách',SUPPLIER_PURCHASES:'Nhà cung cấp · Nhập hàng',SUPPLIER_DEBT:'Nhà cung cấp · Công nợ',SUPPLIER_GOODS:'Nhà cung cấp · Hàng nhập theo NCC',EMPLOYEE_SALES:'Nhân viên · Bán hàng',EMPLOYEE_PROFIT:'Nhân viên · Lợi nhuận',EMPLOYEE_GOODS:'Nhân viên · Hàng bán theo người bán',GOODS_SALES:'Hàng hóa · Bán hàng',SALES_DISCOUNTS:'Bán hàng · Giảm giá hóa đơn',SALES_EMPLOYEES:'Bán hàng · Nhân viên',GOODS_PROFIT:'Hàng hóa · Lợi nhuận',GOODS_STOCK_VALUE:'Hàng hóa · Giá trị kho',GOODS_STOCK_MOVEMENT:'Hàng hóa · Xuất nhập tồn',GOODS_STOCK_DETAIL:'Hàng hóa · Xuất nhập tồn chi tiết'};
const amountLabel=(data:Page)=>data.projection?.amountLabel??(data.filters.report==='DAILY_CASH'?'Thu chi ngoài quỹ (VND)':data.filters.report==='ENGINE_SAMPLE'?'Giá trị mẫu':'Doanh thu (VND)');
const dayLabel=(date:string)=>date.split('-').reverse().join('/');
const keyFor=(accountId:string,id:string|undefined,page:number,find:string)=>['reports',accountId,id,page,find];

function rangeError(from:string,to:string,fromTime:string,untilTime:string,badTime:boolean){
  const validDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/u.test(value)&&value>='2000-01-01'&&value<='2099-12-31'&&
    Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
  if(!validDate(from)||!validDate(to)||from>to||Date.parse(to)-Date.parse(from)>=31*86_400_000)
    return {field:'date',message:'Chọn khoảng không quá 31 ngày, ngày đầu không sau ngày cuối.'} as const;
  const minute=/^(?:[01]\d|2[0-3]):[0-5]\d$/u;
  if(badTime||((fromTime||untilTime)&&(from!==to||!minute.test(fromTime)||(!minute.test(untilTime)&&untilTime!=='24:00')||fromTime>=untilTime)))
    return {field:'time',message:'Lọc giờ chỉ hỗ trợ một ngày, nhập đủ giờ hợp lệ và giờ kết thúc phải sau giờ bắt đầu.'} as const;
}

/** Có số âm thì gốc 0 ở giữa; không có thì cột chạy hết bề ngang từ mép trái. */
const bar=(percent:number,negative:boolean,signed:boolean)=>signed?{width:percent/2+'%',left:negative?'auto':'50%',right:negative?'50%':'auto'}:{width:percent+'%',left:0};

function ReportChart({data,top=false}:{data:Page;top?:boolean}) {
  const [focus,setFocus]=useState<string>();
  const missing=top?false:data.series.some(x=>x.amountVnd===null);
  const points=top?(data.top10??[]).map(x=>({day:x.id,label:x.unit?x.label+' ('+x.unit+')':x.label,amountVnd:x.amountVnd})):data.series.map(x=>({...x,label:dayLabel(x.day)}));
  const scale=points.reduce((largest,p)=>{
    const n=chartMicros(p.amountVnd),abs=n<0n?-n:n;return abs>largest?abs:largest;
  },1n);
  const signed=points.some(p=>chartMicros(p.amountVnd)<0n);
  return <section aria-label={top?"Biểu đồ Top 10":"Biểu đồ theo ngày"}>
    {data.filters.report==='SALES_GROSS_PROFIT'&&<p>Doanh thu thuần (VND), không phải lợi nhuận gộp.</p>}
    {top&&<><h3>{'Top 10 · '+(data.projection?.topLabel??amountLabel(data))}</h3><p className="work-hint">Xếp giảm dần; dòng N/A không xếp.</p></>}
    {points.length===0?<p>Không có dữ liệu để vẽ.</p>:<>
      {(signed||missing)&&<p className="work-hint">{[signed&&'Trục giữa là 0, khoản âm nằm bên trái.',missing&&'N/A không có cột.'].filter(Boolean).join(' ')}</p>}
      <ol className="report-chart" data-names={top||undefined} data-signed={signed||undefined}>
        {points.map(p=>{
          const n=chartMicros(p.amountVnd),width=Number((n<0n?-n:n)*100n/scale);
          return <li key={p.day}>
            <button className="report-chart-row" type="button" onFocus={()=>setFocus(p.day)} onClick={()=>setFocus(p.day)}
              onPointerEnter={()=>setFocus(p.day)} aria-label={p.label+': '+reportAmount(p.amountVnd)}>
              <span>{p.label}</span>
              <span className="report-chart-track" aria-hidden="true">
                {p.amountVnd!==null&&n!==0n&&<i style={bar(Math.max(width,2),n<0n,signed)} />}
              </span><span>{reportAmount(p.amountVnd)}</span>
            </button>
          </li>;
        })}
      </ol>
      <p className="sr-only" aria-live="polite">{focus&&(points.find(p=>p.day===focus)?.label??'')+': '+reportAmount(points.find(p=>p.day===focus)?.amountVnd??null)}</p>
    </>}
  </section>;
}

function QuantityChart({items}:{items:NonNullable<NonNullable<Page['projection']>['quantityTop']>}){
  const [focus,setFocus]=useState('');
  const groups=new Map<string,typeof items>();
  for(const x of items){const key=x.unitKey??x.unit;groups.set(key,[...(groups.get(key)??[]),x]);}
  return <section aria-label="Top 10 số lượng"><h3>Top 10 số lượng theo đơn vị</h3>{[...groups].map(([key,rows])=>{
    const max=rows.reduce((n,x)=>{const v=BigInt(x.quantity),abs=v<0n?-v:v;return abs>n?abs:n;},1n);
    const signed=rows.some(x=>BigInt(x.quantity)<0n);
    return <section key={key}><h4>{rows[0]?.unit}</h4><ol className="report-chart" data-names data-signed={signed||undefined}>{rows.map((x,i)=>{
      const v=BigInt(x.quantity),id=key+':'+i,label=x.label+': '+plainNumber(x.quantity)+' '+x.unit;
      return <li key={id}><button type="button" className="report-chart-row" aria-label={label} onFocus={()=>setFocus(label)} onClick={()=>setFocus(label)} onPointerEnter={()=>setFocus(label)}>
       <span>{x.label}</span><span className="report-chart-track" aria-hidden="true">{v!==0n&&<i style={bar(Math.max(Number((v<0n?-v:v)*100n/max),2),v<0n,signed)}/>}</span><span>{plainNumber(x.quantity)} {x.unit}</span>
       </button></li>;
    })}</ol></section>;
  })}<p className="sr-only" aria-live="polite">{focus}</p></section>;
}
type Choices=readonly {id:string;label:string;searchText?:string|null}[];
type Options={customers:Choices;sellers:Choices;creators:Choices;categories:Choices;suppliers?:Choices};
/** Bộ lọc của chính bản đang xem, để số liệu không đọc nhầm thành toàn cửa hàng. */
function appliedFilters(f:Filters,options:Options|undefined){
  const names=(list:readonly {id:string;label:string}[]|undefined,ids:readonly string[]|undefined)=>{
    if(!ids?.length)return '';
    const known=distinctLabels(list??[]);
    return ids.map(id=>known.find(x=>x.id===id)?.label??'không rõ tên ('+id.slice(0,8)+')').join(', ');
  };
  return ([
    ['Khách hàng',f.customerWalkIn?'Khách lẻ':names(options?.customers,f.customerId?[f.customerId]:undefined)],
    ['Người bán',names(options?.sellers,f.sellerIds)],['Người lập',names(options?.creators,f.creatorIds)],
    ['Phương thức bán',f.saleMethod&&saleMethods[f.saleMethod]],['Phương thức thanh toán',f.paymentMethod&&paymentMethods[f.paymentMethod]],
    ['Nhà cung cấp',names(options?.suppliers,f.supplierIds)],['Trạng thái đặt',names(bookingStates,f.bookingStatuses)],
    ['Nhóm hàng',names(options?.categories,f.categoryIds)],['Gộp theo',f.groupBy&&f.groupBy!=='SKU'?groupings[f.groupBy]:''],
  ] as const).filter((x):x is readonly [typeof x[0],string]=>!!x[1]);
}
export function ReportViewer({accountId,daily=false,canExport=true,canPrint=true,canCash=false,admin=false,canMoney=false,canInvoices=false,canCustomers=false}:{accountId:string;daily?:boolean;canExport?:boolean;canPrint?:boolean;canCash?:boolean;admin?:boolean;canMoney?:boolean;canInvoices?:boolean;canCustomers?:boolean}) {
  const cache=useQueryClient();
  const [params,setParams]=useSearchParams();
  // Chỉ mở những nội dung tài khoản được xem; đường dẫn sai quyền rơi về Cuối ngày · Bán hàng.
  const sections=reportSections.filter(s=>admin||s.id==='daily').map(s=>({...s,reports:s.reports.filter(x=>x.report!=='DAILY_CASH'||canCash)}));
  const asked=params.get('report');
  const section=sections.find(s=>s.reports.some(x=>x.report===asked))??sections[0]!;
  const mode:Filters['report']=section.reports.find(x=>x.report===asked)?.report??'DAILY_SALES';
  const [period,setPeriod]=useState<ReportPeriod>('today');
  const [sku,setSku]=useState('');
  const [customerQuery,setCustomerQuery]=useState('');
  const [customerId,setCustomerId]=useState(''),[sellerIds,setSellerIds]=useState<string[]>([]),[creatorIds,setCreatorIds]=useState<string[]>([]);
  const [saleMethod,setSaleMethod]=useState<''|'POS'|'DELIVERY'>(''),[paymentMethod,setPaymentMethod]=useState<''|'CASH'|'BANK'>('');
  const [supplierIds,setSupplierIds]=useState<string[]>([]),[bookingStatuses,setBookingStatuses]=useState<string[]>([]),[expectedFrom,setExpectedFrom]=useState(''),[expectedTo,setExpectedTo]=useState('');
  const [categoryIds,setCategoryIds]=useState<string[]>([]),[groupBy,setGroupBy]=useState<'SKU'|'PRODUCT'|'GROUP'>('SKU');
  const newMode=(['BOOKING_GOODS','CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_DEBT','CUSTOMER_GOODS','SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS','EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS','SALES_EMPLOYEES','SALES_DISCOUNTS','GOODS_PROFIT','GOODS_STOCK_VALUE','GOODS_STOCK_MOVEMENT','GOODS_STOCK_DETAIL'] as const).find(x=>x===mode);
  const options=useQuery({queryKey:['report-filter-options',accountId,admin,canCustomers,newMode?mode:null],enabled:daily,retry:false,gcTime:0,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/reports/filter-options',{signal,...(newMode?{params:{query:{report:newMode}}}:{})});
    if(!r.data)throw Error(r.error?.detail??'Không tải được danh mục lọc.');
    return r.data;
  }});
  const scopeOf=(report:Filters['report'])=>{
    const booking=report==='BOOKING_GOODS',customer=report.startsWith('CUSTOMER_'),employee=report.startsWith('EMPLOYEE_')||report==='SALES_EMPLOYEES',supplier=report.startsWith('SUPPLIER_');
    const goods=report.startsWith('GOODS_'),old=!booking&&!customer&&!employee&&!supplier,people=daily&&old&&!goods,sales=people&&report!=='DAILY_CASH';
    return {people,sales,payment:people&&report.startsWith('DAILY_')&&canMoney,booking,supplier,customer:sales||booking||customer,walkIn:booking||customer&&report!=='CUSTOMER_DEBT',seller:sales||booking||employee,
      sku:report==='DAILY_GOODS'||goods||report.endsWith('_GOODS'),category:goods||['BOOKING_GOODS','CUSTOMER_GOODS','SUPPLIER_GOODS','EMPLOYEE_GOODS'].includes(report),old};
  };
  const {people,sales,payment,booking,supplier,customer,walkIn,seller,sku:skuFilter,category,old}=scopeOf(mode);
  const searchCustomers=admin&&(booking||mode.startsWith('CUSTOMER_'));
  const allCustomers=options.data?.customers??[];
  const customerById=new Map(allCustomers.map(o=>[o.id,o]));
  const customerChoices=distinctLabels(allCustomers).filter(o=>!searchCustomers||o.id===customerId||matchesReportOption(customerById.get(o.id)??o,customerQuery));
  // Chữ gõ ở ô tìm chỉ thu hẹp danh sách; báo cáo vẫn tính tất cả khách cho tới khi chọn một người.
  const customerHint=searchCustomers&&customerQuery.trim()&&!customerId&&options.data?
    customerChoices.length?customerChoices.length+' khách khớp. Chọn khách ở ô dưới, chưa chọn thì báo cáo tính tất cả khách.':'Không có khách khớp. Báo cáo đang tính tất cả khách.':'';
  const sourceLink=(row:Page['rows'][number])=>{
    if(!row.source)return undefined;
    const id=encodeURIComponent(row.source.id),code=encodeURIComponent(row.code);
    switch(row.source.kind){
     case 'invoice':return canInvoices||admin?'/orders/invoices?code='+code+'&id='+id:undefined;
     case 'shipment':return admin?'/orders/shipments?id='+id:undefined;
     case 'sales-return':return admin?'/orders/sales-returns?code='+code+'&id='+id:undefined;
     case 'cash-voucher':return admin?'/cashbook?id='+id:undefined;
     case 'customer':return admin?'/customers?id='+id:undefined;
     case 'supplier':return admin?'/purchase/suppliers?profile='+id:undefined;
     case 'employee':return admin?'/employees?id='+id:undefined;
     case 'purchase-receipt':return admin?'/warehouse/receipts?receipt='+id:undefined;
     case 'purchase-return':return admin?'/warehouse/purchase-returns?return='+id:undefined;
     case 'stocktake':return admin?'/inventory/stocktakes?draft='+id:undefined;
     case 'product':return admin&&mode.startsWith('GOODS_STOCK_')?'/products?q='+code+'&inspect='+id+'&businessStatus=all':undefined;
     default:return undefined;
    }
  };
  const [from,setFrom]=useState(()=>periodRange('today').from);
  const [to,setTo]=useState(()=>periodRange('today').to);
  const [fromTime,setFromTime]=useState('');
  const [untilTime,setUntilTime]=useState('');
  const startTimeInput=useRef<HTMLInputElement>(null);
  const [validationError,setValidationError]=useState<{field:'date'|'time';message:string}>();
  const validationErrorId=useId();
  const [findInput,setFindInput]=useState('');
  const [find,setFind]=useState('');
  const [page,setPage]=useState(1);
  const [targetPage,setTargetPage]=useState('');
  const [view,setView]=useState<'table'|'chart'|'top'>('table');
  const [orientation,setOrientation]=useState<'portrait'|'landscape'>('portrait');
  const [zoom,setZoom]=useState(100);
  const [screenError,setScreenError]=useState('');
  const viewer=useRef<HTMLElement>(null);
  const run=useMutation({mutationFn:async(input:Filters)=>{
    const {data,error}=await api.POST('/api/v1/reports/snapshots',{body:input});
    if(!data)throw new Error(error?.detail??'Không lập được báo cáo.');
    return data;
  },onSuccess:value=>{
    setView('table');setPage(1);setTargetPage('');setFind('');setFindInput('');
    cache.setQueryData(keyFor(accountId,value.id,1,''),value);
  }});
  // The URL updates a moment after a choice; a quick click must still build the newest one.
  const chosen=useRef(mode);
  useEffect(()=>{chosen.current=mode;},[mode]);
  function compose(report:Filters['report'],start:string,end:string):Filters{
    const scope=scopeOf(report);
    return {report:daily?report:'ENGINE_SAMPLE',from:start,to:end,...(daily&&scope.sku&&sku.trim()?{sku:sku.trim()}:{}),
      ...(scope.customer&&canCustomers&&customerId&&customerId!=='walk-in'?{customerId}:{}),...(scope.walkIn&&customerId==='walk-in'?{customerWalkIn:true as const}:{}),...(scope.seller&&sellerIds.length?{sellerIds}:{}),...(scope.people&&creatorIds.length?{creatorIds}:{}),
      ...(scope.sales&&saleMethod?{saleMethod}:{}),...(scope.payment&&paymentMethod?{paymentMethod}:{}),...(report==='GOODS_SALES'||report==='GOODS_PROFIT'?{groupBy}:{}),...(scope.category&&categoryIds.length?{categoryIds}:{}),
      ...(scope.supplier&&supplierIds.length?{supplierIds}:{}),
      ...(scope.booking&&bookingStatuses.length?{bookingStatuses:bookingStatuses as NonNullable<Filters['bookingStatuses']>}:{}),
      ...(scope.booking&&expectedFrom&&expectedTo?{expectedFrom,expectedTo}:{}),
      ...(scope.old&&fromTime?{fromTime}:{}),...(scope.old&&untilTime?{untilTime}:{})};
  }
  function build(next:{report?:Filters['report'];from?:string;to?:string}={}){
    const report=next.report??chosen.current,scope=scopeOf(report),start=next.from??from,end=next.to??to;
    const invalid=rangeError(start,end,scope.old?fromTime:'',scope.old?untilTime:'',scope.old&&(startTimeInput.current?.validity.badInput??false))??(scope.booking&&(expectedFrom||expectedTo)&&(!expectedFrom||!expectedTo||expectedFrom>expectedTo)?{field:'date',message:'Chọn đủ khoảng ngày giao dự kiến hợp lệ.'} as const:undefined);
    setValidationError(invalid);
    // The message sits in the filter panel, which may be closed.
    if(invalid){setOpen(true);return;}
    run.mutate(compose(report,start,end));
  }
  function choose(report:Filters['report']){
    if(report===chosen.current)return;
    chosen.current=report;setCustomerQuery('');
    if(customerId==='walk-in'&&!scopeOf(report).walkIn)setCustomerId('');
    setParams(report==='DAILY_SALES'?{}:{report},{replace:true});
    build({report});
  }
  function pickPeriod(next:ReportPeriod){
    setPeriod(next);
    if(next==='custom')return;
    const range=periodRange(next);
    setFrom(range.from);setTo(range.to);build(range);
  }
  const opening=useRef(build);
  useEffect(()=>{
    if(!daily)return;
    const timer=window.setTimeout(()=>opening.current(),0);
    return ()=>window.clearTimeout(timer);
  },[daily]);
  const id=run.data?.id;
  const result=useQuery({queryKey:keyFor(accountId,id,page,find),enabled:!!id,retry:false,staleTime:0,
    queryFn:async({signal})=>{
      const {data,error,response}=await api.GET('/api/v1/reports/snapshots/{id}',{
        params:{path:{id:id!},query:{page,...(find?{find}:{})}},signal});
      if(!data)throw new Error(error?.detail??(response.status===403?'Bạn chưa có quyền xem.':'Không đọc được bản báo cáo. Hãy làm mới.'));
      return data;
    }});
  // Numbers built with the previous filters must not stay under a rejected choice.
  const data=!validationError&&!run.isPending&&!run.isError&&!result.isError?result.data:undefined;
  // Grouped goods rows have no daily series; fall back to the table.
  const daySeries=data?scopeOf(data.filters.report).old&&!data.filters.report.startsWith('GOODS_'):false;
  const shown=view==='chart'&&!daySeries?'table':view;
  const lastInput=run.variables,draft=compose(mode,from,to);
  const stale=!!data&&!!lastInput&&JSON.stringify(draft)!==JSON.stringify(lastInput);
  const activeFilters=[draft.sku,draft.customerId??draft.customerWalkIn,draft.sellerIds,draft.creatorIds,draft.saleMethod,draft.paymentMethod,
    draft.categoryIds,draft.supplierIds,draft.bookingStatuses,draft.expectedFrom,draft.fromTime].filter(Boolean).length;
  const applied=data?appliedFilters(data.filters,options.data):[];
  const heads=data?rowHeads(data.filters):undefined;
  const cutoff=heads?.at===null?data?.rows[0]?.at:undefined;
  const warnings=data?.projection?.notes.filter(isWarning)??[],method=data?.projection?.notes.filter(note=>!isWarning(note))??[];
  // Trên điện thoại các loại báo cáo nằm một hàng vuốt ngang; đưa loại đang xem vào tầm nhìn.
  const kinds=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const center=()=>{
      const row=kinds.current,active=row?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if(row&&active)row.scrollLeft=active.offsetLeft-row.offsetLeft-(row.clientWidth-active.offsetWidth)/2;
    };
    center();
    // Font tải xong thì bề rộng nút đổi, phải canh lại.
    void document.fonts.ready.then(center);
  },[section.id]);
  const last=Math.max(1,Math.ceil((data?.matched??0)/(data?.pageSize??20)));
  function go(n:number){if(Number.isInteger(n)&&n>=1&&n<=last){setPage(n);setTargetPage('');}}
  async function fullscreen(){
    try{
      setScreenError('');
      if(document.fullscreenElement===viewer.current)await document.exitFullscreen();
      else if(viewer.current?.requestFullscreen)await viewer.current.requestFullscreen();
      else setScreenError('Trình duyệt này không hỗ trợ toàn màn hình.');
    }catch{setScreenError('Không thể mở toàn màn hình.');}
  }
  const panel=useId(),exportPanel=useId();
  const [exportOpen,setExportOpen]=useState(false);
  const [open,setOpen]=useState(()=>!daily||window.matchMedia('(width >= 75rem)').matches);
  return <div className="work-page">
    <header className="work-bar">
      <h1>{!daily?'Báo cáo thử · Report Viewer':section.title}</h1>
      {daily&&sections.length>1&&<div ref={kinds} className="report-views" role="group" aria-label="Loại báo cáo">{sections.map(s=><button key={s.id} type="button" className="button secondary"
        aria-pressed={s.id===section.id} disabled={run.isPending} onClick={()=>{if(s.id!==section.id)choose(s.reports[0]!.report);}}>{s.label}</button>)}</div>}
      <WorkFilterButton open={open} count={daily?activeFilters:0} controls={panel} onToggle={()=>setOpen(!open)} />
      <p className="work-hint">{daily?'Đọc chứng từ đã ghi nhận. Giờ Việt Nam.':<><strong>Dữ liệu giả lập</strong>. Không phải Báo cáo cuối ngày hoặc số liệu của cửa hàng.</>}</p>
    </header>
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Kỳ báo cáo">
        <form className="work-form" noValidate onSubmit={e=>{
          e.preventDefault();build();
        }}>
          {daily&&section.reports.length>1&&<label className="field">Nội dung<select value={mode} disabled={run.isPending} onChange={e=>choose(e.target.value as Filters['report'])}>
            {section.reports.map(x=><option key={x.report} value={x.report}>{x.label}</option>)}
          </select></label>}
          {daily&&<label className="field">Kỳ<select value={period} disabled={run.isPending} onChange={e=>pickPeriod(e.target.value as ReportPeriod)}>
            {Object.entries(reportPeriods).map(([key,text])=><option key={key} value={key}>{text}</option>)}
          </select></label>}
          <label className="field">Từ ngày<input type="date" required aria-invalid={validationError?.field==='date'} aria-describedby={validationError?.field==='date'?validationErrorId:undefined} value={from} onChange={e=>{setFrom(e.target.value);setPeriod('custom');}} /></label>
          <label className="field">Đến ngày<input type="date" required min={from} aria-invalid={validationError?.field==='date'} aria-describedby={validationError?.field==='date'?validationErrorId:undefined} value={to} onChange={e=>{setTo(e.target.value);setPeriod('custom');}} /></label>
          {old&&<><label className="field">Từ giờ (không bắt buộc)<input ref={startTimeInput} type="time" aria-invalid={validationError?.field==='time'} aria-describedby={validationError?.field==='time'?validationErrorId:undefined} value={fromTime} onChange={e=>setFromTime(e.target.value)} /></label>
          <label className="field">Đến trước giờ<input inputMode="numeric" placeholder="24:00" aria-invalid={validationError?.field==='time'} aria-describedby={validationError?.field==='time'?validationErrorId:undefined} value={untilTime} maxLength={5}
            onChange={e=>setUntilTime(e.target.value)} /></label></>}
          {mode==='GOODS_STOCK_VALUE'&&<p className="work-hint">Giá trị kho tại cuối ngày đến hoặc trước giờ kết thúc; hôm nay đến thời điểm lập báo cáo.</p>}
          {validationError&&<p id={validationErrorId} className="field-error" role="alert">{validationError.message}</p>}
          {daily&&skuFilter&&<label className="field">Mã SKU (không bắt buộc)<input value={sku} maxLength={100} onChange={e=>setSku(e.target.value)} /></label>}
          {daily&&options.isError&&<p role="alert">{options.error.message}</p>}
          {options.data?.truncated&&<p role="status">Danh mục lọc vượt giới hạn; một số lựa chọn không hiển thị.</p>}
          {customer&&canCustomers&&searchCustomers&&<label className="field">Tìm khách hàng<input type="search" placeholder="Mã, tên, điện thoại" value={customerQuery} maxLength={100} onChange={e=>setCustomerQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault();}}/></label>}
          {customer&&canCustomers&&customerHint&&<p className="work-hint" role="status">{customerHint}</p>}
          {customer&&canCustomers&&<label className="field">Khách hàng<select value={!walkIn&&customerId==='walk-in'?'':customerId} onChange={e=>setCustomerId(e.target.value)}><option value="">Tất cả</option>{walkIn&&<option value="walk-in">Khách lẻ</option>}{customerChoices.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
          {seller&&<CheckList label="Người bán" options={distinctLabels(options.data?.sellers??[])} value={sellerIds} onChange={setSellerIds} max={50}/>}
          {people&&<CheckList label="Người lập" options={distinctLabels(options.data?.creators??[])} value={creatorIds} onChange={setCreatorIds}/>}
          {sales&&<label className="field">Phương thức bán<select value={saleMethod} onChange={e=>setSaleMethod(e.target.value as typeof saleMethod)}><option value="">Tất cả</option><option value="POS">Tại quầy</option><option value="DELIVERY">Giao hàng</option></select></label>}
          {payment&&<label className="field">Phương thức thanh toán<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value as typeof paymentMethod)}><option value="">Tất cả</option><option value="CASH">Tiền mặt</option><option value="BANK">Ngân hàng</option></select></label>}
          {supplier&&<CheckList label="Nhà cung cấp" reportSearch options={options.data?.suppliers??[]} value={supplierIds} onChange={setSupplierIds} max={50}/>}
          {booking&&<><CheckList label="Trạng thái đặt" options={bookingStates} value={bookingStatuses} onChange={setBookingStatuses}/>
          <label className="field">Dự kiến giao từ<input type="date" value={expectedFrom} onChange={e=>setExpectedFrom(e.target.value)}/></label>
          <label className="field">Dự kiến giao đến<input type="date" value={expectedTo} onChange={e=>setExpectedTo(e.target.value)}/></label></>}
          {daily&&category&&<CheckList label="Nhóm hàng (gồm nhóm con)" options={options.data?.categories??[]} value={categoryIds} onChange={setCategoryIds} max={50}/>}
          {daily&&(mode==='GOODS_SALES'||mode==='GOODS_PROFIT')&&<><label className="field">Gộp theo<select value={groupBy} onChange={e=>setGroupBy(e.target.value as typeof groupBy)}><option value="SKU">SKU / đơn vị bán</option><option value="PRODUCT">Hàng hóa</option><option value="GROUP">Nhóm hàng</option></select></label></>}
          <div className="work-filter-actions"><button className="button" disabled={run.isPending}>Lập / Làm mới báo cáo</button>
            {daily&&<button type="button" className="button secondary" onClick={()=>{setCustomerId('');setCustomerQuery('');setSellerIds([]);setCreatorIds([]);setSaleMethod('');setPaymentMethod('');setCategoryIds([]);setGroupBy('SKU');setSku('');setSupplierIds([]);setBookingStatuses([]);setExpectedFrom('');setExpectedTo('');setFromTime('');setUntilTime('');
              // Ô giờ gõ dở có giá trị rỗng, đổi state không xóa được chữ đang hiện.
              if(startTimeInput.current)startTimeInput.current.value='';
              if(validationError?.field==='time')setValidationError(undefined);}}>Xóa bộ lọc</button>}</div>
        </form>
      </aside>
      <section ref={viewer} className="work-frame report-result" aria-label="Kết quả báo cáo" data-orientation={orientation}>
        {(run.isPending||(id&&result.isPending))&&<p className="work-state" role="status">Đang tải báo cáo…</p>}
        {!validationError&&run.isError&&<p className="work-state" role="alert">{run.error.message}</p>}
        {!validationError&&!run.isError&&result.isError&&<p className="work-state" role="alert">{result.error.message}</p>}
        {validationError&&<p className="work-state">Sửa bộ lọc rồi lập lại báo cáo.</p>}
        {!daily&&!validationError&&!id&&!run.isPending&&!run.isError&&<p className="work-state">Chọn kỳ và lập báo cáo để bắt đầu.</p>}
        {data&&<>
          {stale&&<div className="report-stale"><p role="status">Bộ lọc đã đổi. Số đang xem vẫn theo lần lập trước.</p>
            <button type="button" className="button secondary" onClick={()=>build()}>Lập lại</button></div>}
          <div className="report-meta">
            <h2>{daily?(data.filters.report==='DAILY_GOODS'?'Hàng hóa':data.filters.report==='DAILY_CASH'?'Thu chi':data.filters.report==='DAILY_SALES'?'Bán hàng':reportNames[data.filters.report])+' · '+data.storeName:data.storeName+' · Kết quả mẫu'}</h2>
            <p>Kỳ {dayLabel(data.filters.from)} – {dayLabel(data.filters.to)}
              {data.filters.fromTime?' · '+data.filters.fromTime+' đến trước '+data.filters.untilTime:''}
              {data.filters.sku?' · SKU: '+data.filters.sku:''}{data.filters.expectedFrom?' · Dự kiến giao '+dayLabel(data.filters.expectedFrom)+' – '+dayLabel(data.filters.expectedTo??data.filters.expectedFrom):''}{' · Lập lúc '+stamp.format(new Date(data.asOf))}</p>
            <p>{data.count} dòng{data.projection?.money!==false&&<> · {daily?amountLabel(data):'Tổng cả kỳ'}: <strong>{reportAmount(data.totalVnd)}</strong></>}</p>
            {cutoff&&<p>Tồn tính đến {stamp.format(new Date(cutoff))}</p>}
            {applied.length>0&&<p className="report-applied">Đang lọc: {applied.map(([name,value],i)=><span key={name}>{i>0&&'; '}{name}: <b>{value}</b></span>)}</p>}
            {warnings.map(note=><p className="report-warning" key={note}>{note}</p>)}
            {data.projection?.stats?.length? <details className="work-fold" open><summary>Tổng hợp</summary><dl className="work-facts">{data.projection.stats.map(item=><div key={item.label}><dt>{item.label}</dt><dd>{display(item.label,item.value)}</dd></div>)}</dl></details>:null}
            {method.length>0&&<details className="work-fold"><summary>Cách tính</summary><div>{method.map(note=><p className="work-hint" key={note}>{note}</p>)}</div></details>}
          </div>
          <div className="report-tools report-bar">
            {(daySeries||data.projection?.money!==false)&&<div className="report-views"><button type="button" className="button secondary" aria-pressed={shown==='table'} onClick={()=>setView('table')}>Bảng</button>
            {daySeries&&data.projection?.money!==false&&<button type="button" className="button secondary" aria-pressed={shown==='chart'} onClick={()=>setView('chart')}>Biểu đồ</button>}
            {data.projection?.money!==false&&<button type="button" className="button secondary" aria-pressed={shown==='top'} onClick={()=>setView('top')}>Top 10</button>}</div>}
            {shown==='table'&&<form className="report-find" onSubmit={e=>{e.preventDefault();setPage(1);setFind(findInput.trim());}}>
              <input type="search" aria-label="Tìm trong kết quả" placeholder="Tìm trong kết quả" value={findInput} onChange={e=>setFindInput(e.target.value)} maxLength={80} />
              <button type="submit" className="button secondary">Tìm</button>
            </form>}
            <div className="report-actions">
              {shown==='table'&&(canExport||canPrint)&&<button type="button" className="button secondary" aria-expanded={exportOpen} aria-controls={exportPanel} onClick={()=>setExportOpen(!exportOpen)}>{canExport?canPrint?'Xuất tệp, in':'Xuất tệp':'In'}</button>}
              <div className="report-zoom"><button type="button" className="button secondary" onClick={()=>setZoom(v=>Math.max(80,v-10))} disabled={zoom<=80} aria-label="Thu nhỏ">−</button>
              <span>{zoom}%</span>
              <button type="button" className="button secondary" onClick={()=>setZoom(v=>Math.min(140,v+10))} disabled={zoom>=140} aria-label="Phóng to">+</button></div>
              <button type="button" className="button secondary report-full" aria-label="Toàn màn hình" title="Toàn màn hình" onClick={()=>void fullscreen()}><ListToolbarIcon name="fullscreen" /></button>
            </div>
          </div>
          {screenError&&<p role="alert">{screenError}</p>}
          {shown==='table'&&(canExport||canPrint)&&<div className="report-tools report-export" id={exportPanel} hidden={!exportOpen}>
            <label>Hướng giấy<select value={orientation} onChange={e=>setOrientation(e.target.value==='landscape'?'landscape':'portrait')}>
              <option value="portrait">Dọc</option><option value="landscape">Ngang</option>
            </select></label>
            <ReportDownloads key={data.id+orientation} id={data.id} orientation={orientation} canExport={canExport} canPrint={canPrint} />
          </div>}
          <div className="report-body" style={{fontSize:0.875*zoom/100+'rem'}}>
            {shown!=='table'?<><ReportChart key={data.id+shown} data={data} top={shown==='top'}/>{shown==='top'&&data.projection?.quantityTop?.length? (newMode?<QuantityChart items={data.projection.quantityTop}/>:<section aria-label="Top 10 số lượng"><h3>Top 10 số lượng theo đơn vị</h3><ul>{data.projection.quantityTop.map((x,i)=><li key={i}>{x.label}: {x.quantity} {x.unit}</li>)}</ul></section>):null}</>:<>
              {data.rows.length===0?<p className="work-state" role="status">{data.count?'Không có dòng khớp nội dung tìm.':'Không có dữ liệu trong kỳ.'}</p>:
                <div className="report-table-scroll" tabIndex={0} role="region" aria-label="Bảng báo cáo"><table className="work-table" data-cards>
                  <caption className="sr-only">{daily&&data.filters.report.startsWith('DAILY_')?'Chứng từ cuối ngày':'Dòng báo cáo'}</caption>
                  <thead><tr><th scope="col">{heads!.code}</th><th scope="col">{heads!.label}</th>{heads!.at&&<th scope="col">{heads!.at}</th>}{data.projection?.money!==false&&<th scope="col" className="numeric">{amountLabel(data)}</th>}{data.projection?.columns.map(col=><th key={col.label} scope="col" className={col.money||col.numeric?'numeric':undefined}>{col.label}</th>)}</tr></thead>
                  <tbody>{data.rows.map(row=><tr key={row.id}><th scope="row" className="work-code">{sourceLink(row)?<Link className="report-link" to={sourceLink(row)!}>{rowCode(row.code)}</Link>:rowCode(row.code)}</th>
                    <td className="work-text" data-label={heads!.label}>{row.label}</td>{heads!.at&&<td className="work-code" data-label={heads!.at}>{stamp.format(new Date(row.at))}</td>}{data.projection?.money!==false&&<td className="numeric" data-label={amountLabel(data)}>{reportAmount(row.amountVnd)}</td>}{data.projection?.columns.map((col,i)=><td key={col.label} className={col.money||col.numeric?'numeric':(row.values?.[i]?.length??0)>18?'report-long':'report-short'} data-label={col.label}>{col.money?reportAmount(row.values?.[i]??null):col.numeric?display(col.label,row.values?.[i]??null):row.values?.[i]??'N/A'}</td>)}</tr>)}</tbody>
                </table></div>}
              {last>1&&<form className="report-tools report-pages" onSubmit={e=>{e.preventDefault();go(Number(targetPage));}}>
                <button type="button" className="button secondary" disabled={page===1} onClick={()=>go(1)}>Đầu</button>
                <button type="button" className="button secondary" disabled={page===1} onClick={()=>go(page-1)}>Trước</button>
                <label>Trang<input value={targetPage} onChange={e=>setTargetPage(e.target.value)} placeholder={String(page)}
                  type="number" min={1} max={last}/></label>
                <button className="button secondary" type="submit">Đến trang</button><span>{page}/{last}</span>
                <button type="button" className="button secondary" disabled={page===last} onClick={()=>go(page+1)}>Sau</button>
                <button type="button" className="button secondary" disabled={page===last} onClick={()=>go(last)}>Cuối</button>
              </form>}
            </>}
          </div>
        </>}
      </section>
    </div>
  </div>;
}
