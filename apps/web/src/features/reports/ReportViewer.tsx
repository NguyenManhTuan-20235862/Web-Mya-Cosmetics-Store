import {Navigate,useSearchParams} from 'react-router';
import {useEffect,useId,useRef,useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {FilterDate} from '../../app/FilterDate.js';
import {ListToolbarIcon,type ToolbarIconName} from '../../app/ListToolbarIcon.js';
import {MoreMenu} from '../../app/MoreMenu.js';
import {WorkFilterButton,WorkRetry} from '../../app/WorkSearch.js';
import {distinctLabels} from '../../shared/distinct-labels.js';
import {FilterGroup} from '../products/CatalogFilters.js';
import {CustomerPick} from './CustomerPick.js';
import {DayChart,QuantityChart,TopChart} from './ReportCharts.js';
import {useReportDownload} from './ReportDownloads.js';
import {ReportSheet,amountLabel,periodText} from './ReportSheet.js';
import {shortLabel} from './report-format.js';
import {periodGroups,periodRange,reportPeriods,reportSections,type ReportPeriod} from './report-periods.js';
import './report-viewer.css';

type Page=components['schemas']['ReportSamplePage'];
type Filters=components['schemas']['ReportSampleInput'];
type Section=(typeof reportSections)[number];
const saleMethods={POS:'Tại quầy',DELIVERY:'Giao hàng'},paymentMethods={CASH:'Tiền mặt',BANK:'Chuyển khoản'};
const bookingStates=[{id:'DRAFT',name:'Phiếu tạm'},{id:'OPEN',name:'Đang mở'},{id:'COMPLETED',name:'Đã lập hóa đơn'},{id:'FINISHED',name:'Đã kết thúc'}];
const groupings={SKU:'Mã hàng và đơn vị bán',PRODUCT:'Hàng hóa',GROUP:'Nhóm hàng'};
const titles:Record<Filters['report'],string>={ENGINE_SAMPLE:'Báo cáo thử',DAILY_SALES:'Báo cáo cuối ngày về bán hàng',DAILY_GOODS:'Báo cáo cuối ngày về hàng hóa',DAILY_CASH:'Báo cáo cuối ngày về thu chi',
  SALES_TIME:'Báo cáo bán hàng theo thời gian',SALES_GROSS_PROFIT:'Báo cáo lợi nhuận gộp theo hóa đơn',SALES_RETURNS:'Báo cáo trả hàng',SALES_DISCOUNTS:'Báo cáo giảm giá hóa đơn',SALES_EMPLOYEES:'Báo cáo bán hàng theo nhân viên',
  BOOKING_GOODS:'Báo cáo đặt hàng theo hàng hóa',GOODS_SALES:'Báo cáo bán hàng theo hàng hóa',GOODS_PROFIT:'Báo cáo lợi nhuận theo hàng hóa',GOODS_STOCK_VALUE:'Báo cáo giá trị kho',GOODS_STOCK_MOVEMENT:'Báo cáo xuất nhập tồn',GOODS_STOCK_DETAIL:'Báo cáo xuất nhập tồn chi tiết',
  CUSTOMER_SALES:'Báo cáo bán hàng theo khách',CUSTOMER_PROFIT:'Báo cáo lợi nhuận theo khách',CUSTOMER_DEBT:'Báo cáo công nợ khách hàng',CUSTOMER_GOODS:'Báo cáo hàng bán theo khách',
  SUPPLIER_PURCHASES:'Báo cáo nhập hàng theo nhà cung cấp',SUPPLIER_DEBT:'Báo cáo công nợ nhà cung cấp',SUPPLIER_GOODS:'Báo cáo hàng nhập theo nhà cung cấp',
  EMPLOYEE_SALES:'Báo cáo bán hàng theo nhân viên',EMPLOYEE_PROFIT:'Báo cáo lợi nhuận theo nhân viên',EMPLOYEE_GOODS:'Báo cáo hàng bán theo nhân viên'};
const groupedNames={SKU:'sản phẩm',PRODUCT:'hàng hóa',GROUP:'nhóm hàng'};
/** Tên hai biểu đồ Top 10. Báo cáo không có tên riêng thì ghép từ tên cột tiền máy chủ trả. */
function topTitles(data:Page):{value:string;quantity:string}{
  const goods=groupedNames[data.filters.groupBy??'SKU'],net=' (đã trừ trả hàng)';
  const value:Partial<Record<Filters['report'],string>>={GOODS_SALES:goods+' doanh thu cao nhất'+net,GOODS_PROFIT:goods+' lợi nhuận cao nhất'+net,GOODS_STOCK_VALUE:'sản phẩm có giá trị kho cao nhất',
    CUSTOMER_SALES:'khách hàng mua nhiều nhất'+net,CUSTOMER_PROFIT:'khách hàng mang lại lợi nhuận cao nhất'+net,CUSTOMER_DEBT:'khách hàng nợ nhiều nhất',CUSTOMER_GOODS:'mặt hàng theo khách có doanh thu cao nhất'+net,
    SUPPLIER_PURCHASES:'nhà cung cấp nhập hàng nhiều nhất'+net,SUPPLIER_DEBT:'nhà cung cấp cần trả nhiều nhất',SUPPLIER_GOODS:'mặt hàng theo nhà cung cấp có giá trị nhập cao nhất'+net,
    EMPLOYEE_SALES:'nhân viên doanh thu cao nhất'+net,SALES_EMPLOYEES:'nhân viên doanh thu cao nhất'+net,EMPLOYEE_PROFIT:'nhân viên mang lại lợi nhuận cao nhất'+net,EMPLOYEE_GOODS:'mặt hàng theo nhân viên có doanh thu cao nhất'+net};
  const quantity:Partial<Record<Filters['report'],string>>={BOOKING_GOODS:'hàng hóa được đặt nhiều nhất',GOODS_SALES:goods+' bán chạy theo số lượng'+net,GOODS_PROFIT:goods+' bán chạy theo số lượng'+net,
    GOODS_STOCK_VALUE:'sản phẩm tồn nhiều nhất',GOODS_STOCK_MOVEMENT:'sản phẩm tồn nhiều nhất',CUSTOMER_GOODS:'mặt hàng theo khách bán chạy theo số lượng'+net,
    SUPPLIER_GOODS:'mặt hàng theo nhà cung cấp nhập nhiều nhất theo số lượng'+net,EMPLOYEE_GOODS:'mặt hàng theo nhân viên bán chạy theo số lượng'+net};
  const report=data.filters.report;
  return {value:'Top 10 '+(value[report]??'theo '+shortLabel(data.projection?.topLabel??amountLabel(data)).toLocaleLowerCase('vi')),quantity:'Top 10 '+(quantity[report]??'theo số lượng')};
}
const keyFor=(accountId:string,id:string|undefined,page:number,find:string)=>['reports',accountId,id,page,find];
const deliveryPeriods=[{title:'Theo ngày',items:[['today',reportPeriods.today],['yesterday',reportPeriods.yesterday]] as const},{title:'Theo tuần',items:[['thisWeek',reportPeriods.thisWeek]] as const}];

const validDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/u.test(value)&&value>='2000-01-01'&&value<='2099-12-31'&&
  Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const validRange=(from:string,to:string)=>validDate(from)&&validDate(to)&&from<=to;
const reportRange=(from:string,to:string)=>validRange(from,to)&&Date.parse(to)-Date.parse(from)<31*86_400_000;

/** Máy chủ chỉ giữ một bản báo cáo cho mỗi tài khoản, nên các lần lập phải nối đuôi nhau để bản mới không bị bản cũ xóa. */
let lastBuild:Promise<unknown>=Promise.resolve();
function buildReport(input:Filters):Promise<Page>{
  const next=lastBuild.then(async()=>{
    const {data,error}=await api.POST('/api/v1/reports/snapshots',{body:input});
    if(!data)throw new Error(error?.detail??'Không lập được báo cáo.');
    return data;
  });
  lastBuild=next.catch(()=>undefined);
  return next;
}

type Choices=readonly {id:string;label:string;searchText?:string|null}[];
type Options={customers:Choices;sellers:Choices;creators:Choices;categories:Choices;suppliers?:Choices};
/** Bộ lọc của chính bản đang xem, để số liệu không đọc nhầm thành toàn cửa hàng. */
function appliedFilters(f:Filters,options:Options|undefined){
  const names=(list:Choices|undefined,ids:readonly string[]|undefined)=>{
    if(!ids?.length)return '';
    const known=distinctLabels(list??[]);
    return ids.map(id=>known.find(x=>x.id===id)?.label??'không rõ tên ('+id.slice(0,8)+')').join(', ');
  };
  return ([
    ['Khách hàng',f.customerWalkIn?'Khách lẻ':names(options?.customers,f.customerId?[f.customerId]:undefined)],
    ['Nhân viên',names(options?.sellers,f.sellerIds)],['Người tạo',names(options?.creators,f.creatorIds)],
    ['Phương thức bán hàng',f.saleMethod&&saleMethods[f.saleMethod]],['Phương thức thanh toán',f.paymentMethod&&paymentMethods[f.paymentMethod]],
    ['Nhà cung cấp',names(options?.suppliers,f.supplierIds)],['Trạng thái',f.bookingStatuses?.map(id=>bookingStates.find(x=>x.id===id)?.name).join(', ')],
    ['Nhóm hàng',names(options?.categories,f.categoryIds)],['Gộp theo',f.groupBy&&f.groupBy!=='SKU'?groupings[f.groupBy]:''],
  ] as const).filter((x):x is readonly [typeof x[0],string]=>!!x[1]);
}
const choices=(list:Choices|undefined)=>distinctLabels(list??[]).map((o,i)=>({id:o.id,name:o.label,searchText:list![i]!.searchText}));

export function ReportRedirect({admin}:{admin:boolean}) {
  const [params]=useSearchParams(),asked=params.get('report');
  const section=reportSections.find(s=>(admin||s.id==='daily')&&s.reports.some(x=>x.report===asked))??reportSections[0]!;
  return <Navigate replace to={section.path+(params.size?'?'+params.toString():'')}/>;
}

export function ReportViewer({accountId,section,canExport=true,canPrint=true,canCash=false,admin=false,canMoney=false,canInvoices=false,canCustomers=false}:{accountId:string;
  /** Không có là màn kiểm bộ máy báo cáo bằng dữ liệu giả lập. */
  section?:Section;canExport?:boolean;canPrint?:boolean;canCash?:boolean;admin?:boolean;canMoney?:boolean;canInvoices?:boolean;canCustomers?:boolean}) {
  const cache=useQueryClient();
  const [params,setParams]=useSearchParams();
  const daily=!!section;
  const reports=section?.reports.filter(x=>x.report!=='DAILY_CASH'||canCash)??[];
  const mode:Filters['report']=!section?'ENGINE_SAMPLE':(reports.find(x=>x.report===params.get('report'))??reports[0])?.report??'DAILY_SALES';
  const [period,setPeriod]=useState<ReportPeriod>('today');
  const [{from,to},setRange]=useState(()=>periodRange('today'));
  const [fromTime,setFromTime]=useState(''),[untilTime,setUntilTime]=useState(''),[badTime,setBadTime]=useState(false),[timeKey,setTimeKey]=useState(0);
  const [sku,setSku]=useState(''),[customerId,setCustomerId]=useState(''),[sellerIds,setSellerIds]=useState<string[]>([]),[creatorIds,setCreatorIds]=useState<string[]>([]);
  const [saleMethod,setSaleMethod]=useState<''|'POS'|'DELIVERY'>(''),[paymentMethod,setPaymentMethod]=useState<''|'CASH'|'BANK'>('');
  const [supplierIds,setSupplierIds]=useState<string[]>([]),[bookingStatuses,setBookingStatuses]=useState<string[]>([]);
  const [expected,setExpected]=useState({period:'',from:'',to:''});
  const [categoryIds,setCategoryIds]=useState<string[]>([]),[groupBy,setGroupBy]=useState<'SKU'|'PRODUCT'|'GROUP'>('SKU');
  const newMode=(['BOOKING_GOODS','CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_DEBT','CUSTOMER_GOODS','SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS','EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS','SALES_EMPLOYEES','SALES_DISCOUNTS','GOODS_PROFIT','GOODS_STOCK_VALUE','GOODS_STOCK_MOVEMENT','GOODS_STOCK_DETAIL'] as const).find(x=>x===mode);
  const options=useQuery({queryKey:['report-filter-options',accountId,admin,canCustomers,newMode?mode:null],enabled:daily,retry:false,gcTime:0,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/reports/filter-options',{signal,...(newMode?{params:{query:{report:newMode}}}:{})});
    if(!r.data)throw Error(r.error?.detail??'Không tải được danh mục lọc.');
    return r.data;
  }});
  // Bộ lọc nào có nghĩa với báo cáo đang chọn thì mới hiện và mới gửi.
  const booking=mode==='BOOKING_GOODS',supplier=mode.startsWith('SUPPLIER_'),goods=mode.startsWith('GOODS_');
  const partyCustomer=mode.startsWith('CUSTOMER_'),employee=mode.startsWith('EMPLOYEE_')||mode==='SALES_EMPLOYEES';
  const hours=!booking&&!partyCustomer&&!employee&&!supplier,people=daily&&hours&&!goods,sales=people&&mode!=='DAILY_CASH';
  const customer=(sales||booking||partyCustomer)&&canCustomers,walkIn=booking||partyCustomer&&mode!=='CUSTOMER_DEBT',seller=sales||booking||employee;
  const payment=people&&mode.startsWith('DAILY_')&&canMoney,grouping=mode==='GOODS_SALES'||mode==='GOODS_PROFIT';
  const skuFilter=mode==='DAILY_GOODS'||goods||mode.endsWith('_GOODS'),category=goods||['BOOKING_GOODS','CUSTOMER_GOODS','SUPPLIER_GOODS','EMPLOYEE_GOODS'].includes(mode);
  const oneDay=from===to,timed=hours&&oneDay&&!!(fromTime||untilTime);
  const input:Filters={report:mode,from,to,...(skuFilter&&sku.trim()?{sku:sku.trim()}:{}),
    ...(customer&&customerId&&customerId!=='walk-in'?{customerId}:{}),...(walkIn&&customer&&customerId==='walk-in'?{customerWalkIn:true as const}:{}),
    ...(seller&&sellerIds.length?{sellerIds}:{}),...(people&&creatorIds.length?{creatorIds}:{}),
    ...(sales&&saleMethod?{saleMethod}:{}),...(payment&&paymentMethod?{paymentMethod}:{}),...(grouping?{groupBy}:{}),...(category&&categoryIds.length?{categoryIds}:{}),
    ...(supplier&&supplierIds.length?{supplierIds}:{}),...(booking&&bookingStatuses.length?{bookingStatuses:bookingStatuses as NonNullable<Filters['bookingStatuses']>}:{}),
    ...(booking&&expected.from?{expectedFrom:expected.from,expectedTo:expected.to}:{}),
    // Chỉ nhập một đầu thì đầu còn lại là đầu hoặc cuối ngày.
    ...(timed?{fromTime:fromTime||'00:00',untilTime:untilTime||'24:00'}:{})};
  const timeError=hours&&oneDay?badTime?'Nhập đủ giờ và phút.':timed&&input.fromTime!>=input.untilTime!?'Giờ kết thúc phải sau giờ bắt đầu.':'':'';
  const key=JSON.stringify(input);

  const [page,setPage]=useState(1),[pageDraft,setPageDraft]=useState<string>();
  const [findOpen,setFindOpen]=useState(false),[findInput,setFindInput]=useState(''),[find,setFind]=useState('');
  const [view,setView]=useState<'table'|'chart'>('table');
  const [orientation,setOrientation]=useState<'portrait'|'landscape'>('portrait');
  const [zoom,setZoom]=useState(100),[screenError,setScreenError]=useState('');
  const viewer=useRef<HTMLElement>(null);
  const {mutate,...run}=useMutation({mutationFn:buildReport,onSuccess:value=>{
    setPage(1);setPageDraft(undefined);setFind('');setFindInput('');
    cache.setQueryData(keyFor(accountId,value.id,1,''),value);
  }});
  // Đổi bộ lọc là lập lại sau một nhịp ngắn; đang lập dở thì chờ xong rồi mới lập theo lựa chọn mới nhất.
  const sent=useRef('');
  useEffect(()=>{
    if(timeError||run.isPending||sent.current===key)return;
    const timer=window.setTimeout(()=>{sent.current=key;mutate(JSON.parse(key) as Filters);},sent.current?400:0);
    return ()=>window.clearTimeout(timer);
  },[key,timeError,run.isPending,mutate]);
  function refresh(){if(!timeError&&!run.isPending){sent.current=key;mutate(input);}}
  const current=!!run.variables&&JSON.stringify(run.variables)===key;
  const id=current?run.data?.id:undefined;
  const result=useQuery({queryKey:keyFor(accountId,id,page,find),enabled:!!id,retry:false,staleTime:0,
    queryFn:async({signal})=>{
      const {data,error,response}=await api.GET('/api/v1/reports/snapshots/{id}',{
        params:{path:{id:id!},query:{page,...(find?{find}:{})}},signal});
      if(!data)throw new Error(error?.detail??(response.status===403?'Bạn chưa có quyền xem.':'Không đọc được bản báo cáo. Hãy làm mới.'));
      return data;
    }});
  // Số lập theo bộ lọc cũ không được nằm dưới bộ lọc mới.
  const data=current&&!timeError&&!run.isPending&&!run.isError&&!result.isError?result.data:undefined;
  const failure=current&&!run.isPending?run.error??result.error:null;
  const files=useReportDownload(data?.id,orientation);
  const last=Math.max(1,Math.ceil((data?.matched??0)/(data?.pageSize??20)));
  function go(n:number){if(Number.isInteger(n)&&n>=1&&n<=last)setPage(n);setPageDraft(undefined);}
  function choose(report:string){
    if(customerId==='walk-in'&&report==='CUSTOMER_DEBT')setCustomerId('');
    setParams(report===reports[0]?.report?{}:{report},{replace:true});
  }
  function pickPeriod(value:string){
    const next=value as Exclude<ReportPeriod,'custom'>;
    setPeriod(next);setRange(periodRange(next));
  }
  function clearFilters(){
    setCustomerId('');setSellerIds([]);setCreatorIds([]);setSaleMethod('');setPaymentMethod('');setCategoryIds([]);setGroupBy('SKU');setSku('');setSupplierIds([]);setBookingStatuses([]);
    setExpected({period:'',from:'',to:''});setFromTime('');setUntilTime('');setBadTime(false);
    // Ô giờ gõ dở có giá trị rỗng, phải dựng lại ô mới xóa được chữ đang hiện.
    setTimeKey(n=>n+1);
  }
  async function fullscreen(){
    try{
      setScreenError('');
      if(document.fullscreenElement===viewer.current)await document.exitFullscreen();
      else if(viewer.current?.requestFullscreen)await viewer.current.requestFullscreen();
      else setScreenError('Trình duyệt này không hỗ trợ toàn màn hình.');
    }catch{setScreenError('Không thể mở toàn màn hình.');}
  }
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

  const used=[input.sku,customer&&customerId,seller&&sellerIds.length,people&&creatorIds.length,input.saleMethod,input.paymentMethod,category&&categoryIds.length,supplier&&supplierIds.length,
    booking&&bookingStatuses.length,input.expectedFrom,grouping&&groupBy!=='SKU',timed||timeError].filter(Boolean).length;
  const chartable=mode!=='GOODS_STOCK_DETAIL'&&(!daily||admin||canMoney),chart=view==='chart'&&chartable;
  const periodName=period==='custom'?'':' '+reportPeriods[period].toLocaleLowerCase('vi');
  const quantities=data?.projection?.quantityTop;
  const quantityChart=data&&!!quantities?.length&&<QuantityChart items={quantities} title={topTitles(data).quantity}/>;
  const panel=useId(),findId=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const tool=(icon:ToolbarIconName,label:string,onClick:()=>void,disabled=false,className='')=><button type="button" className={'button secondary '+className} aria-label={label} title={label} disabled={disabled} onClick={onClick}><ListToolbarIcon name={icon}/></button>;
  return <div className="work-page filter-page report-page">
    <header className="work-bar">
      <h1>{section?.title??'Báo cáo thử'}</h1>
      <WorkFilterButton open={open} count={daily?used:0} controls={panel} onToggle={()=>setOpen(!open)} />
      {!daily&&<p className="work-hint"><strong>Dữ liệu giả lập</strong>. Không phải Báo cáo cuối ngày hoặc số liệu của cửa hàng.</p>}
    </header>
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc báo cáo">
        {!chart&&canExport&&daily&&section.id!=='daily'&&<button type="button" className="button secondary report-export-all" disabled={!data||files.busy} onClick={()=>void files.download('xlsx')}><ListToolbarIcon name="export"/> Xuất tất cả</button>}
        <fieldset className="report-kind"><legend>Kiểu hiển thị</legend>
          <div className="filter-pills">{chartable&&<button type="button" className="filter-pill" aria-pressed={chart} onClick={()=>setView('chart')}>Biểu đồ</button>}
            <button type="button" className="filter-pill" aria-pressed={!chart} onClick={()=>setView('table')}>Báo cáo</button></div>
          {!chart&&<div className="field report-orientation"><select aria-label="Hướng giấy" value={orientation} onChange={e=>setOrientation(e.target.value==='landscape'?'landscape':'portrait')}>
            <option value="portrait">Hiển thị dọc</option><option value="landscape">Hiển thị ngang</option></select></div>}
        </fieldset>
        {grouping&&<div className="report-merge">{([['PRODUCT','Gộp hàng hóa cùng loại'],['GROUP','Gộp theo nhóm hàng']] as const).map(([value,name])=>
          <label key={value} className="work-choice"><input type="checkbox" checked={groupBy===value} onChange={e=>setGroupBy(e.target.checked?value:'SKU')}/> {name}</label>)}</div>}
        {reports.length>0&&<label className="field">Mối quan tâm<select value={mode} onChange={e=>choose(e.target.value)}>{reports.map(x=><option key={x.report} value={x.report}>{x.label}</option>)}</select></label>}
        <div className="work-filter-group">
          <FilterDate label={booking?'Thời gian đặt hàng':'Thời gian'} groups={periodGroups} preset={period} from={from} to={to} allTime={false} isValid={reportRange} invalidText="Chọn khoảng không quá 31 ngày, ngày đầu không sau ngày cuối."
            onPreset={pickPeriod} onRange={(start,end)=>{setPeriod('custom');setRange({from:start,to:end});}}/>
          {hours&&oneDay&&<div className="report-hours" key={timeKey}>
            <label><span>Từ</span><input type="time" aria-label="Từ giờ" value={fromTime} aria-invalid={!!timeError} onChange={e=>setFromTime(e.target.value)} onBlur={e=>setBadTime(e.target.validity.badInput)}/></label>
            <label><span>Đến</span><input type="time" aria-label="Đến trước giờ" value={untilTime} aria-invalid={!!timeError} onChange={e=>setUntilTime(e.target.value)} onBlur={e=>setBadTime(e.target.validity.badInput)}/></label></div>}
          {timeError&&<p className="field-error" role="alert">{timeError}</p>}
          {mode==='GOODS_STOCK_VALUE'&&<p className="work-hint">Tính tồn tại cuối ngày đến hoặc trước giờ kết thúc; hôm nay thì đến lúc lập báo cáo.</p>}
        </div>
        {booking&&<FilterDate label="Thời gian giao hàng" groups={deliveryPeriods} preset={expected.period} from={expected.from} to={expected.to} isValid={validRange}
          onPreset={value=>setExpected({period:value,...(value?periodRange(value as 'today'|'yesterday'|'thisWeek'):{from:'',to:''})})} onRange={(start,end)=>setExpected({period:'custom',from:start,to:end})}/>}
        {options.isError&&<p role="alert">{options.error.message}</p>}
        {options.data?.truncated&&<p className="work-hint" role="status">Danh mục lọc vượt giới hạn; một số lựa chọn không hiển thị.</p>}
        {booking&&<FilterGroup label="Trạng thái" choices={bookingStates} selected={bookingStatuses} onApply={setBookingStatuses}/>}
        {customer&&<CustomerPick options={distinctLabels(options.data?.customers??[]).map((o,i)=>({...o,searchText:options.data!.customers[i]!.searchText??null}))} walkIn={walkIn} value={!walkIn&&customerId==='walk-in'?'':customerId}
          placeholder={admin&&(booking||partyCustomer)?'Theo mã, tên, số điện thoại':'Theo tên khách'} onChange={setCustomerId}/>}
        {supplier&&<FilterGroup label="Nhà cung cấp" choices={choices(options.data?.suppliers)} selected={supplierIds} placeholder={options.data?.suppliers?.some(x=>x.searchText)?'Theo mã, tên, số điện thoại':'Theo mã, tên'} onApply={setSupplierIds} limit={50}/>}
        {skuFilter&&<label className="field">Hàng hóa<input type="search" placeholder={mode==='DAILY_GOODS'?'Nhập đúng mã hàng':'Theo mã, tên hàng'} value={sku} maxLength={100} onChange={e=>setSku(e.target.value)}/></label>}
        {category&&<FilterGroup label="Nhóm hàng" choices={choices(options.data?.categories)} selected={categoryIds} onApply={setCategoryIds} limit={50}/>}
        {seller&&<FilterGroup label="Nhân viên" choices={choices(options.data?.sellers)} selected={sellerIds} onApply={setSellerIds} limit={50}/>}
        {people&&<FilterGroup label="Người tạo" choices={choices(options.data?.creators)} selected={creatorIds} onApply={setCreatorIds} limit={50}/>}
        {payment&&<label className="field">Phương thức thanh toán<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value as typeof paymentMethod)}><option value="">Tất cả</option>{Object.entries(paymentMethods).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label>}
        {sales&&<label className="field">Phương thức bán hàng<select value={saleMethod} onChange={e=>setSaleMethod(e.target.value as typeof saleMethod)}><option value="">Tất cả</option>{Object.entries(saleMethods).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label>}
        {used>0&&<button type="button" className="button secondary" onClick={clearFilters}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={open?'Ẩn bộ lọc':'Hiện bộ lọc'} title={open?'Ẩn bộ lọc':'Hiện bộ lọc'} aria-expanded={open} aria-controls={panel}
        data-active={!open&&used>0||undefined} onClick={()=>setOpen(!open)}><ListToolbarIcon name={open?'chevronLeft':'chevronRight'}/></button>
      <section ref={viewer} className="work-frame report-result" aria-label="Kết quả báo cáo" aria-busy={!data&&!failure&&!timeError}>
        {!chart&&<div className="report-toolbar" role="group" aria-label="Công cụ báo cáo">
          {tool('refresh','Làm mới',refresh,run.isPending||!!timeError)}
          <span className="report-pager">{tool('chevronLeft','Trang trước',()=>go(page-1),!data||page===1)}
            <input type="text" inputMode="numeric" aria-label="Số trang" value={pageDraft??String(page)} disabled={!data||last===1} onChange={e=>setPageDraft(e.target.value)} onBlur={()=>setPageDraft(undefined)}
              onKeyDown={e=>{if(e.key==='Enter')go(Number(pageDraft??page));}}/><span>/ {last}</span>
            {tool('chevronRight','Trang sau',()=>go(page+1),!data||page===last)}</span>
          {canExport&&<MoreMenu label="Xuất file" icon="export">{([['xlsx','Xuất Excel'],['csv','Xuất CSV'],['pdf','Tải PDF']] as const).map(([format,label])=>
            <button key={format} type="button" className="button secondary" disabled={!data||files.busy} onClick={()=>void files.download(format)}>{label}</button>)}</MoreMenu>}
          {canPrint&&tool('print','In báo cáo',()=>void files.download('print'),!data||files.busy)}
          {tool('zoomOut','Thu nhỏ',()=>setZoom(v=>Math.max(80,v-10)),zoom<=80,'report-wide')}
          <span className="report-wide report-zoom">{zoom}%</span>
          {tool('zoomIn','Phóng to',()=>setZoom(v=>Math.min(140,v+10)),zoom>=140,'report-wide')}
          <button type="button" className="button secondary" aria-label="Tìm trong báo cáo" title="Tìm trong báo cáo" aria-expanded={findOpen} aria-controls={findId} disabled={!data} onClick={()=>{if(findOpen){setFind('');setFindInput('');setPage(1);}setFindOpen(!findOpen);}}><ListToolbarIcon name="search"/></button>
          {tool('fullscreen','Toàn màn hình',()=>void fullscreen(),false,'report-wide')}
        </div>}
        {!chart&&findOpen&&<form id={findId} className="report-find" role="search" onSubmit={e=>{e.preventDefault();setPage(1);setFind(findInput.trim());}}>
          <input type="search" autoFocus aria-label="Nội dung cần tìm" placeholder="Mã, tên, số tiền trong báo cáo" value={findInput} maxLength={80} onChange={e=>{setFindInput(e.target.value);if(!e.target.value){setFind('');setPage(1);}}}/>
          <button type="submit" className="button secondary">Tìm</button>{find&&data&&<span className="work-hint" role="status">{data.matched} dòng khớp</span>}</form>}
        {files.busy&&<p className="work-notice" role="status">Đang tạo file…</p>}
        {files.printUrl&&<p className="work-notice" data-tone="success"><span>Bản in đã sẵn sàng.</span><a className="report-link" href={files.printUrl} target="_blank" rel="noopener noreferrer">Mở PDF để in</a></p>}
        {(files.error||screenError)&&<p className="work-notice" data-tone="error" role="alert">{files.error||screenError}</p>}
        <div className="report-desk" data-chart={chart||undefined} data-orientation={orientation} tabIndex={0} role="region" aria-label={chart?'Biểu đồ báo cáo':'Trang báo cáo'} style={{['--report-zoom' as string]:zoom/100}}>
          {timeError?<p className="work-state">Sửa giờ ở bộ lọc để xem báo cáo.</p>:failure?<WorkRetry onRetry={refresh}>{failure.message}</WorkRetry>
          :!data?<p className="work-state" role="status">Đang tải báo cáo…</p>
          :chart?<>
            {hours&&!goods&&<DayChart data={data} title={mode==='SALES_GROSS_PROFIT'?'Doanh thu thuần'+periodName:shortLabel(amountLabel(data))+periodName}/>}
            {booking&&quantityChart}
            {data.projection?.money!==false&&<TopChart data={data} title={topTitles(data).value}/>}
            {!booking&&quantityChart}
            <p className="work-hint report-chart-note">{periodText(data.filters)}{appliedFilters(data.filters,options.data).map(([name,value])=>'; '+name.toLocaleLowerCase('vi')+': '+value).join('')}. Dòng thiếu dữ liệu nguồn không xếp hạng.</p>
          </>:<ReportSheet key={data.id} data={data} title={titles[data.filters.report]} applied={appliedFilters(data.filters,options.data)} sourceLink={sourceLink} finding={!!find}/>}
        </div>
      </section>
    </div>
  </div>;
}
