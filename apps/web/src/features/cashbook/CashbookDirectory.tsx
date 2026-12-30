import {useEffect,useId,useState} from 'react';
import {keepPreviousData,useQuery} from '@tanstack/react-query';
import {Link,useSearchParams} from 'react-router';
import {api,type components} from '@mya/api-client';
import {FilterDate} from '../../app/FilterDate.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {useWorkList,WorkListColumns,WorkListNotices,WorkTable,type WorkColumnMap} from '../../app/WorkTable.js';
import {isDirectoryLink,vietnamMonth} from '../../shared/directory-defaults.js';
import {FilterGroup} from '../products/CatalogFilters.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {periodGroups,periodRange,type ReportPeriod} from '../reports/report-periods.js';
import {CashCategories} from './CashCategories.js';
import {CashPartyFilter,type CashParty} from './CashPartyFilter.js';
import {useCashReconciliation} from './CashbookReconciliation.js';
import {CashVoucherView,dateTime,sourceNames,statusOf} from './CashVoucherView.js';
import {useCashVoucherForm} from './CashbookWorkflow.js';
import {formatVnd} from './cashbook-request.js';
import './cashbook-directory.css';

export const cashbookPath='/cashbook';
type Voucher=components['schemas']['CashVoucher'];
const everything={q:'',note:'',period:'' as ReportPeriod|'',from:'',to:'',accountId:'',direction:'' as ''|'receipt'|'expense',status:'' as ''|'POSTED'|'CANCELLED',
  categories:[] as string[],creatorIds:[] as string[],party:undefined as CashParty|undefined,starred:false,accounted:'' as ''|'true'|'false'};
type Filters=typeof everything;
const panelKeys=['period','from','to','direction','status','categories','creatorIds','party','starred','accounted'] as const;
const initial=():Filters=>({...everything,period:'month',...vietnamMonth(),status:'POSTED'});
/** Liên kết từ trang khác thì chỉ lọc đúng điều kiện trong đường dẫn. */
function linked(params:URLSearchParams):Filters {
  if(!isDirectoryLink(params))return initial();
  const state=params.get('state')??params.get('status'),from=params.get('from')??'',to=params.get('to')??'';
  return {...everything,q:params.get('q')??'',from,to,period:from||to?'custom':'',accountId:params.get('accountId')??'',status:state==='POSTED'||state==='CANCELLED'?state:''};
}
const sizes=[20,50,100] as const;
// API trả độ lớn tiền chi; Sổ quỹ hiện tiền chi là số âm (CASH-D013).
const outflow=(vnd:string)=>String(-BigInt(vnd));
const fallback=['code','postedAt','categoryName','counterparty','amountVnd'];
const defs:WorkColumnMap<Voucher>={
  code:{label:'Mã phiếu',kind:'code',cell:row=>row.code},
  postedAt:{label:'Thời gian',kind:'code',cell:row=>dateTime.format(new Date(row.postedAt))},
  accountName:{label:'Quỹ',kind:'text',cell:row=>row.accountName},
  categoryName:{label:'Loại thu chi',kind:'text',cell:row=>row.categoryName},
  counterparty:{label:'Người nộp/nhận',kind:'text',cell:row=>row.counterparty||'—'},
  accounted:{label:'Hạch toán KQKD',cell:row=>row.accounted?'Có':'Không'},
  sourceKind:{label:'Nguồn',cell:row=>sourceNames[row.sourceKind]??row.sourceKind},
  sourceCode:{label:'Mã chứng từ gốc',kind:'code',cell:row=>row.sourceCode??'—'},
  note:{label:'Ghi chú',kind:'text',cell:row=>row.note||'—'},
  creatorName:{label:'Người tạo',cell:row=>row.creatorName??'—'},
  cancelled:{label:'Trạng thái',cell:row=><span className="work-badge" data-tone={statusOf(row).tone}>{statusOf(row).label}</span>},
  amountVnd:{label:'Giá trị',kind:'numeric',cell:row=><span className="cash-amount" data-income={BigInt(row.amountVnd)>0n||undefined}>{formatVnd(row.amountVnd)}</span>},
};
const titles={CASH:'Sổ quỹ tiền mặt',BANK:'Sổ quỹ ngân hàng',ALL:'Tổng quỹ'} as const;
/** Hai ô đánh dấu trên một điều kiện của máy chủ: chọn cả hai hay không chọn ô nào đều là tất cả. */
function Pair<Value extends string>({label,options,value,onChange}:{label:string;options:readonly (readonly [Value,string])[];value:Value|'';onChange:(value:Value|'')=>void}) {
  const [both,setBoth]=useState(false);
  return <fieldset><legend>{label}</legend>{options.map(([key,name])=>{const checked=value===key||!value&&both;return <label key={key} className="work-choice"><input type="checkbox" checked={checked} onChange={()=>{
    const other=options.find(option=>option[0]!==key)![0],otherOn=value===other||!value&&both;
    setBoth(!checked&&otherOn);onChange(checked?otherOn?other:'':otherOn?'':key);
  }}/> {name}</label>;})}</fieldset>;
}

/** Giữ số và ký hiệu tiền trên cùng một dòng. */
const joined=(value:Parameters<typeof formatVnd>[0])=>formatVnd(value).replace(' ₫','\u00a0₫');
export function CashbookDirectory() {
  const [params]=useSearchParams();
  const base=initial(),[query,setQuery]=useState(()=>linked(params));
  const [awaitCashDefault,setAwaitCashDefault]=useState(()=>!isDirectoryLink(params));
  const [page,setPage]=useState(1),[size,setSize]=useState(20),[id,select]=useState<string|undefined>(params.get('id')??undefined);
  const [resets,setResets]=useState(0);
  const categories=useQuery({queryKey:['cashbook','categories'],queryFn:async()=>{const r=await api.GET('/api/v1/cashbook/categories');if(!r.data)throw Error(r.error?.detail??'Không tải loại thu chi.');return r.data.items;}});
  const filterQuery={...(query.q&&{q:query.q}),...(query.from&&{from:query.from}),...(query.to&&{to:query.to}),...(query.accountId&&{accountId:query.accountId}),...(query.direction&&{direction:query.direction}),...(query.status&&{status:query.status}),
    ...(query.categories.length&&{categories:query.categories.join(',')}),...(query.creatorIds.length&&{creatorIds:query.creatorIds}),...(query.note&&{note:query.note}),...(query.starred&&{starred:true}),...(query.accounted&&{accounted:query.accounted==='true'}),...(query.party&&{otherPartyId:query.party.id})};
  const table=useWorkList({directory:'CASHBOOK',defs,fallback,scope:JSON.stringify(filterQuery),listKey:'cashbook'});
  // Bốn số đầu trang phụ thuộc quỹ và kỳ; đổi hai thứ đó thì không giữ số cũ trên màn.
  const scope=[query.accountId,query.from,query.to].join('|');
  const list=useQuery({queryKey:['cashbook','vouchers',scope,filterQuery,page,size],
    placeholderData:(previous,last)=>last?.queryKey[2]===scope?keepPreviousData(previous):undefined,
    queryFn:async()=>{
      const reply=await api.GET('/api/v1/cashbook/vouchers',{params:{query:{page,pageSize:size,...filterQuery}}});
      if(!reply.data)throw new Error(reply.error?.detail??'Không đọc được Sổ quỹ.');
      return reply.data;
    }});
  // Resolve the cash fund once from the server's real active-warehouse designation. A
  // deep link or explicit clear/selection must never be replaced by a late response.
  const funds=list.data?.funds??[];
  const cashFund=list.data&&(list.data.defaultCashAccountId??(list.data.defaultCashAccountId===undefined?funds.find(f=>f.kind==='CASH'&&f.active)?.id:null));
  useEffect(()=>{
    if(!awaitCashDefault||!list.data||list.isFetching)return;
    if(cashFund)setQuery(current=>({...current,accountId:cashFund}));
    setAwaitCashDefault(false);
  },[awaitCashDefault,cashFund,list.data,list.isFetching]);
  const detail=useQuery({queryKey:['cashbook','detail',id],enabled:!!id,queryFn:async()=>{
    const reply=await api.GET('/api/v1/cashbook/vouchers/{id}',{params:{path:{id:id!}}});
    if(!reply.data)throw new Error(reply.error?.detail??'Không đọc được phiếu.');
    return reply.data;
  }});
  // Danh sách quỹ không đổi theo bộ lọc, nên giữ bản cuối để cột lọc và hộp lập phiếu không chớp khi tải lại.
  const [known,setKnown]=useState(funds);
  if(list.data&&list.data.funds!==known)setKnown(list.data.funds);
  function change(next:Partial<Filters>) {
    if('accountId' in next)setAwaitCashDefault(false);
    setQuery(current=>({...current,...next}));setPage(1);select(undefined);
  }
  const reset=(next:Partial<Filters>)=>{setResets(n=>n+1);change(next);};
  const reconciliation=useCashReconciliation();
  const form=useCashVoucherForm({funds:known.filter(f=>f.active),categories:categories.data??[],fundId:query.accountId});
  const panel=useId(),group=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const used=panelKeys.filter(key=>key!=='from'&&key!=='to'&&JSON.stringify(query[key])!==JSON.stringify(base[key])).length;
  const fund=known.find(f=>f.id===query.accountId);
  const kind=awaitCashDefault?'CASH':fund?.kind??'ALL';
  const ofKind=(wanted:'CASH'|'BANK')=>known.filter(f=>f.kind===wanted);
  const firstOf=(wanted:'CASH'|'BANK')=>wanted==='CASH'&&cashFund||(ofKind(wanted).find(f=>f.active)??ofKind(wanted)[0])?.id;
  const choices=kind==='ALL'?[]:ofKind(kind);
  const items=list.data?.items??[],totals=list.data?.totals;
  const day=(value:string)=>value.split('-').reverse().join('/');
  // Bộ lọc mở sẵn dễ làm người tìm mã tưởng phiếu không tồn tại, nên nói rõ đang tìm ở đâu.
  const narrowed=[fund?.name,query.from&&'từ '+day(query.from),query.to&&'đến '+day(query.to),
    query.status&&(query.status==='POSTED'?'phiếu đã thanh toán':'phiếu đã hủy')].filter(Boolean).join(', ');
  const view=<section className="work-detail work-doc" aria-label="Chi tiết phiếu">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>}
    {detail.data&&!detail.error&&<CashVoucherView key={detail.data.id} voucher={detail.data} onOpen={select}/>}
  </section>;
  return <div className="work-page filter-page cash-page">
    <header className="work-bar"><h1>{titles[kind]}</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={()=>setOpen(!open)}/>
      <WorkSearch label="Tìm mã phiếu" placeholder="Theo mã phiếu" value={query.q} onChange={q=>change({q:q.slice(0,80)})}
        fields={[{name:'q',label:'Theo mã phiếu',value:query.q},{name:'note',label:'Theo ghi chú',value:query.note}]}
        onSearch={values=>change({q:(values.q??'').trim().slice(0,80),...('note' in values&&{note:values.note!.trim().slice(0,80)})})}/>
      <div className="work-bar-actions">
        {form.triggers}
        {list.data&&!awaitCashDefault&&<TableExport title="Xuất Sổ quỹ" description={table.ids.size?'Xuất '+table.ids.size+' phiếu đã chọn.':'Xuất toàn bộ kết quả lọc, tối đa 50.000 dòng.'} prefix="SoQuy" success="Đã tạo tệp Sổ quỹ." disabled={list.isFetching||list.isError||!list.data.total}
          request={format=>api.POST('/api/v1/cashbook/vouchers/export',{parseAs:'blob',body:table.ids.size?{scope:'selected',format,ids:[...table.ids],filters:filterQuery}:{scope:'filtered',format,filters:filterQuery}})}/>}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột Sổ quỹ"/>
        <Link className="button secondary list-toolbar-icon-button" to="/settings/cashbook" aria-label="Thiết lập Sổ quỹ" title="Thiết lập Sổ quỹ"><ListToolbarIcon name="settings"/></Link>
      </div>
    </header>
    {list.data&&!known.some(f=>f.active)&&<p className="cash-report"><span>Chưa có quỹ đang hoạt động. <Link className="text-link" to="/settings/cashbook">Thiết lập quỹ</Link> trước khi ghi phiếu.</span></p>}
    {categories.error&&<p className="cash-report" role="alert">{categories.error.message} <button type="button" className="text-link" onClick={()=>void categories.refetch()}>Tải lại</button></p>}
    {form.notice}{form.dialog}
    {id&&!list.isPending&&!items.some(row=>row.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc sổ quỹ">
        <fieldset><legend>Quỹ tiền</legend>{([['CASH','Tiền mặt'],['BANK','Ngân hàng'],['ALL','Tổng quỹ']] as const).map(([value,name])=>{
          const target=value==='ALL'?'':firstOf(value);
          return <label key={value} className="work-choice"><input type="radio" name={group} checked={kind===value} disabled={!list.data&&!known.length||target===undefined} onChange={()=>change({accountId:target??''})}/> {name}{target===undefined&&known.length>0&&<span className="work-hint">Chưa có</span>}</label>;})}</fieldset>
        {(kind==='BANK'||choices.length>1)&&<div className="work-filter-group"><div className="catalog-heading"><label htmlFor={group+'-fund'}>Tài khoản</label><Link className="text-link" to="/settings/cashbook">Thêm</Link></div>
          <div className="field"><select id={group+'-fund'} value={query.accountId} onChange={e=>change({accountId:e.target.value})}>{choices.map(f=><option key={f.id} value={f.id}>{f.name}{f.active?'':' (đã ngừng)'}</option>)}</select></div></div>}
        <FilterDate label="Thời gian" groups={periodGroups} preset={query.period} from={query.from} to={query.to}
          isValid={(from,to)=>(!!from||!!to)&&(!from||!to||from<=to)}
          onPreset={key=>change(key?{period:key as ReportPeriod,...periodRange(key as Exclude<ReportPeriod,'custom'>)}:{period:'',from:'',to:''})}
          onRange={(from,to)=>change({from,to,period:'custom'})}/>
        <Pair key={'direction'+resets} label="Loại chứng từ" options={[['receipt','Phiếu thu'],['expense','Phiếu chi']]} value={query.direction} onChange={direction=>change({direction})}/>
        <FilterGroup label="Loại thu chi" choices={(categories.data??[]).map(c=>({id:c.id,name:c.name+(c.active?'':' (ngừng)')}))} selected={query.categories} limit={50} onApply={categories=>change({categories})}
          action={categories.data&&<CashCategories items={categories.data}/>}/>
        <Pair key={'status'+resets} label="Trạng thái" options={[['POSTED','Đã thanh toán'],['CANCELLED','Đã hủy']]} value={query.status} onChange={status=>change({status})}/>
        <fieldset><legend>Hạch toán kết quả kinh doanh</legend><div className="filter-pills">{([['','Tất cả'],['true','Có'],['false','Không']] as const).map(([value,name])=>
          <button key={value} type="button" className="filter-pill" aria-pressed={query.accounted===value} onClick={()=>change({accounted:value})}>{name}</button>)}</div></fieldset>
        <FilterGroup label="Người tạo" choices={(list.data?.creators??[]).map(x=>({id:x.id,name:x.name+(x.active?'':' (đã ngừng)')}))} selected={query.creatorIds} onApply={creatorIds=>change({creatorIds})}/>
        <CashPartyFilter value={query.party} onChange={party=>change({party})}/>
        <label className="work-choice cash-starred"><input type="checkbox" checked={query.starred} onChange={e=>change({starred:e.target.checked})}/> Chỉ phiếu đánh dấu</label>
        {used>0&&<button type="button" className="button secondary" onClick={()=>reset({...base,q:query.q,note:query.note,accountId:query.accountId})}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={open?'Ẩn bộ lọc':'Hiện bộ lọc'} title={open?'Ẩn bộ lọc':'Hiện bộ lọc'} aria-expanded={open} aria-controls={panel} data-active={!open&&used>0||undefined}
        onClick={()=>setOpen(!open)}><ListToolbarIcon name={open?'chevronLeft':'chevronRight'}/></button>
      <section className="work-frame" aria-label="Danh sách phiếu thu chi" aria-busy={list.isFetching}>
        {(list.isPending||awaitCashDefault&&!list.error)?<p className="work-state" role="status">Đang tải phiếu…</p>:
          list.error||!list.data?<WorkRetry onRetry={()=>void list.refetch()}>{list.error?.message??'Không đọc được Sổ quỹ.'}</WorkRetry>:<>
          <div className="cash-strip">{reconciliation.button}
            <dl aria-label="Số theo quỹ và kỳ">
              <div><dt>Quỹ đầu kỳ</dt><dd>{formatVnd(totals!.openingVnd)}</dd></div>
              <div data-tone="in"><dt>Tổng thu</dt><dd>{formatVnd(totals!.receivedVnd)}</dd></div>
              <div data-tone="out"><dt>Tổng chi</dt><dd>{formatVnd(outflow(totals!.paidVnd))}</dd></div>
              <div data-main title="Số theo sổ, không phải số dư xác minh tại ngân hàng"><dt>Tồn quỹ theo sổ</dt><dd>{formatVnd(totals!.balanceVnd)}</dd></div></dl></div>
          {reconciliation.result}
          <WorkListNotices list={table} itemLabel="phiếu"/>
          {query.note&&<div className="work-notice"><span>Đang tìm trong ghi chú: {query.note}</span><button type="button" className="button secondary" onClick={()=>change({note:''})}>Bỏ tìm nâng cao</button></div>}
          {list.isPlaceholderData?<p className="work-state" role="status">Đang tải phiếu…</p>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu thu chi">
            <WorkTable list={table} defs={defs} rows={items} selectable starred={query.starred} onStarred={starred=>change({starred})} opened={id} onOpen={select} detail={()=>view}
              totalLabel={list.data.filteredTotals&&'Theo bộ lọc: thu '+joined(list.data.filteredTotals.receivedVnd)+', chi '+joined(outflow(list.data.filteredTotals.paidVnd))}
              totals={list.data.filteredTotals&&{amountVnd:formatVnd(list.data.filteredTotals.netVnd)}}/>
            {!items.length&&<div className="work-state"><p>Không có phiếu khớp bộ lọc.</p>
              {query.q&&(used>0||!!narrowed)&&<><p>{narrowed?'Đang tìm trong: '+narrowed+'.':'Đang dùng thêm bộ lọc khác.'}</p>
                <button type="button" className="button secondary" onClick={()=>reset({...everything,q:query.q})}>Tìm trong tất cả phiếu</button></>}</div>}</div>
          <ListPagination label="Phân trang sổ quỹ" itemLabel="phiếu" page={page} pageSize={size} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/size))} onPage={next=>{setPage(next);select(undefined);}} onPageSize={next=>{setSize(next);setPage(1);select(undefined);}}/>
          </>}
        </>}
      </section>
    </div>
  </div>;
}
