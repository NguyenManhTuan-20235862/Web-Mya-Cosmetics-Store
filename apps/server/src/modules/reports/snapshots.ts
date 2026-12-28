
import {randomUUID} from 'node:crypto';
import {Problem} from '../../platform/problem.js';
import {reportMaxBytes,reportMaxRows,reportPageSize,reportTtlMs,reportWindow,reportScope,isStage173Report,isStage175Report,isStockQuantityReport,type ReportActor,type ReportInput} from './contract.js';

const day=86_400_000;
const calendarDay=(at:number)=>new Date(at+7*3_600_000).toISOString().slice(0,10);
const fold=(value:string)=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
const localTime=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});
const integer=new Intl.NumberFormat('vi-VN');
const decimalParts=(value:string)=>{const neg=value.startsWith('-'),[whole,fraction='']=value.replace(/^-/u,'').split('.');return BigInt(whole!+fraction.padEnd(6,'0'))*(neg?-1n:1n);};
const decimalText=(value:bigint,exact=false)=>{const sign=value<0n?'-':'',digits=(value<0n?-value:value).toString().padStart(7,'0');const f=digits.slice(-6);return sign+digits.slice(0,-6)+(exact||f!=='000000'?'.'+f:'');};
const moneyText=(value:string|null)=>{if(value===null)return ['N/A'];const [whole,frac='']=value.split('.'),f=frac.replace(/0+$/u,'');const sign=whole!.startsWith('-')&&BigInt(whole!)===0n&&f?'-':'';return [value,sign+integer.format(BigInt(whole!))+(f?','+f:'')+' ₫'];};
export type ReportSource={kind:'invoice'|'shipment'|'sales-return'|'booking'|'product'|'cash-voucher'|'customer'|'supplier'|'employee'|'purchase-receipt'|'purchase-return'|'stocktake';id:string};
export type ReportRow={id:string;code:string;label:string;at:string;amountVnd:string|null;values?:readonly (string|null)[];source?:ReportSource;unit?:string;topLabel?:string;topAmount?:string|null};
export type ReportProjection={rows:readonly ReportRow[];columns:readonly {label:string;money:boolean;numeric?:boolean}[];
  notes:readonly string[];money:boolean;amountLabel?:string;quantityTop?:readonly {label:string;unit:string;quantity:string;unitKey?:string}[];topLabel?:string;stats?:readonly {label:string;value:string}[]};

export function sampleSource(now:Date):ReportRow[] {
  // Explicit sandbox fixture: never query or simulate the actual Store ledger.
  const anchor=new Date(calendarDay(now.getTime())+'T00:00:00+07:00').getTime();
  return Array.from({length:47},(_,i)=>({
    id:randomUUID(),code:'MAU'+String(i+1).padStart(3,'0'),label:i===0?'= Mẫu văn bản':'Dòng kiểm thử '+(i+1),
    at:new Date(anchor-(i<24?day:0)+i*60_000).toISOString(),amountVnd:i===24?null:i===6?'-15000':'10000',
  }));
}
export function summarizeReport(rows:readonly ReportRow[],forceExact=false){
  const exact=forceExact||rows.some(r=>r.amountVnd?.includes('.'));
  function add(a:bigint|null,b:string|null){return a===null||b===null?null:a+(exact?decimalParts(b):BigInt(b));}
  const amounts=new Map<string,bigint|null>();
  let total:bigint|null=0n;
  for(const row of rows){
    const key=calendarDay(Date.parse(row.at));
    amounts.set(key,add(amounts.has(key)?amounts.get(key)!:0n,row.amountVnd));
    total=add(total,row.amountVnd);
  }
  return {totalVnd:total===null?null:exact?decimalText(total,true):total.toString(),series:[...amounts].sort(([a],[b])=>a.localeCompare(b))
    .map(([key,amount])=>({day:key,amountVnd:amount===null?null:exact?decimalText(amount,true):amount.toString()}))};
}
export type ReportSnapshot={id:string;owner:string;access:string;filters:ReportInput;asOf:string;storeName:string;
  expiresAt:string;expires:number;coverage:'SYNTHETIC'|'POSTED_TEST';filterNames?:Readonly<Record<string,string>>;projection?:Omit<ReportProjection,'rows'>;rows:readonly ReportRow[];totalVnd:string|null;
  top10?:readonly {id:string;label:string;amountVnd:string;unit?:string}[];series:ReturnType<typeof summarizeReport>['series']};
export function reportPage(s:ReportSnapshot,{page,find}:{page:number;find?:string|undefined}){
  const term=fold(find??'');
  const matching=term?s.rows.filter(row=>[
    row.code,row.label,localTime.format(new Date(row.at)),
    ...(s.projection?.money===false?[]:moneyText(row.amountVnd)),
    ...(s.projection?.columns.flatMap((column,i)=>{
      const value=row.values?.[i]??null;
      return column.money?moneyText(value):[value??'N/A'];
    })??[]),
  ].some(v=>fold(v).includes(term))):s.rows;
  if(page>Math.max(1,Math.ceil(matching.length/reportPageSize)))throw new Problem(422,'REPORT_PAGE_OUT_OF_RANGE','Trang không hợp lệ.');
  const {id,filters,asOf,expiresAt,coverage,totalVnd,series,projection,top10,storeName}=s;
  return {id,filters,asOf,expiresAt,coverage,totalVnd,series,storeName,...(top10?{top10}:{}),...(projection?{projection}:{}),page,pageSize:reportPageSize,count:s.rows.length,matched:matching.length,
    rows:matching.slice((page-1)*reportPageSize,page*reportPageSize)};
}

export class ReportSnapshots {
  private readonly records=new Map<string,ReportSnapshot>();
  private readonly pinned=new Set<string>();
  // The controller caps concurrent exports at two. Keep their snapshots until its export
  // finishes, while read() still checks current owner, permissions and TTL.
  pin(id:string){this.pinned.add(id);}
  unpin(id:string){this.pinned.delete(id);}
  create(actor:ReportActor,filters:ReportInput,sourceRows:readonly ReportRow[],at:Date,projection?:Omit<ReportProjection,'rows'>,filterNames:Readonly<Record<string,string>>={},storeName='Cửa hàng mẫu'){
    const {access,money}=reportScope(actor,filters.report);
    const {lower,upper}=reportWindow(filters,at);
    const matches=sourceRows.filter(r=>{const time=Date.parse(r.at);return time>=+lower&&time<+upper;});
    if(matches.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc báo cáo.');
    const hideMoney=projection?.money===false||!money;
    const visibleIndices=projection?.columns.flatMap((c,i)=>hideMoney&&c.money?[]:[i])??[];
    // Aggregated goods rows are already ranked by net revenue; their date is only the latest sale.
    const aggregated=filters.report==='GOODS_SALES'||isStage173Report(filters.report)||(isStage175Report(filters.report)&&filters.report!=='SALES_DISCOUNTS');
    const rows=matches.map(({id,code,label,at,amountVnd,values,source})=>({id,code,label,at,amountVnd:hideMoney?null:amountVnd,...(values?{values:visibleIndices.map(i=>values[i]??null)}:{}),...(source?{source:{...source}}:{})}));
    if(!aggregated)rows.sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id));
    if(projection)projection={...structuredClone(projection),money:!hideMoney,columns:visibleIndices.map(i=>structuredClone(projection!.columns[i]!)),
      ...(hideMoney&&!(actor.role==='ADMIN'&&isStockQuantityReport(filters.report))?{stats:[],quantityTop:[]}: {})};
    const units=new Map(matches.map(r=>[r.id,r.unit]));
    const decimals=decimalParts;
    const rank=(r:ReportRow)=>r.topAmount===undefined?r.amountVnd:r.topAmount;
    const top10=hideMoney?[]:matches.map(r=>({r,amount:rank(r)})).filter((x):x is typeof x & {amount:string}=>x.amount!==null)
      .sort((a,b)=>decimals(a.amount)>decimals(b.amount)?-1:decimals(a.amount)<decimals(b.amount)?1:
        ((isStage173Report(filters.report)||isStage175Report(filters.report))?a.r.code.localeCompare(b.r.code,'vi'):0)||a.r.id.localeCompare(b.r.id)).slice(0,10).map(({r,amount})=>{
      const unit=units.get(r.id);
      return {id:r.id,label:r.topLabel??[r.code,r.label].filter(Boolean).join(' · '),amountVnd:amount,...(unit?{unit}:{})};
    });
    if(Buffer.byteLength(JSON.stringify({rows,projection}))>reportMaxBytes)throw new Problem(422,'REPORT_TOO_LARGE','Dữ liệu quá lớn. Thu hẹp bộ lọc.');
    if(new Set(rows.map(r=>r.id)).size!==rows.length)throw new Problem(500,'REPORT_SOURCE_INVALID','Nguồn báo cáo có dòng không nhất quán.');
    const expires=+at+reportTtlMs;
    const item:ReportSnapshot={id:randomUUID(),owner:actor.id,access,filters:structuredClone(filters),asOf:at.toISOString(),storeName,
      expiresAt:new Date(expires).toISOString(),expires,coverage:projection?'POSTED_TEST':'SYNTHETIC',rows,top10,filterNames:{...filterNames},...summarizeReport(rows,filters.report==='GOODS_STOCK_VALUE'),...(aggregated?{series:[]}:{}),...(projection?{projection,...(!projection.money?{totalVnd:null,series:[]}:{})}:{})};
    for(const [id,value] of this.records)if(value.expires<=+at||value.owner===actor.id)this.records.delete(id);
    if(this.records.size>=4){
      // Map order is creation order. Preserve the existing bounded cache and make room
      // for one more owner, rather than retaining an unbounded number of large projections.
      const oldest=[...this.records.keys()].find(id=>!this.pinned.has(id));
      if(!oldest)throw new Problem(429,'REPORT_BUSY','Đang xuất các báo cáo đang giữ. Hãy thử lại sau.');
      this.records.delete(oldest);
    }
    this.records.set(item.id,item);
    return item;
  }
  read(actor:ReportActor,id:string,now=Date.now()){
    const item=this.records.get(id);
    if(!item||item.owner!==actor.id)throw new Problem(404,'REPORT_SNAPSHOT_NOT_FOUND','Không tìm thấy bản báo cáo đang giữ. Hãy làm mới.');
    const {access}=reportScope(actor,item.filters.report);
    if(item.expires<=now||item.access!==access){
      this.records.delete(id);
      throw new Problem(410,'REPORT_SNAPSHOT_EXPIRED','Bản báo cáo không còn hiệu lực. Hãy làm mới.');
    }
    return item;
  }
}
