import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {priceSalesDocument,assertSalesPricingUnchanged,type SalesPricingSnapshot} from '../../platform/sales-pricing.js';
import {requireAdmin} from '../identity/permissions.js';
import {reportMaxRows,reportWindow,type ReportActor,type ReportInput} from './contract.js';
import type {ReportProjection} from './snapshots.js';
import {decimal} from './sales-proof.js';
import {addKnown,knownText,moneyColumn,numericColumn} from './stage173-groups.js';

type ActualLine={id:string;quantity:number;unitPriceVnd:string;netVnd:string|null};
type Source={id:string;sourceId:string;code:string;at:Date;kind:'POS'|'DELIVERY';amount:string;pricing:unknown;lines:ActualLine[]};
const rate=(gross:bigint|null,discount:bigint|null)=>gross===null||discount===null||gross===0n?null:decimal((discount*20_000n+gross)/(2n*gross),2);
const validMoney=(v:unknown):v is string=>typeof v==='string'&&/^(0|[1-9]\d{0,17})$/u.test(v);
function prove(row:Source){
  const gross=row.lines.length&&row.lines.every(l=>validMoney(l.unitPriceVnd)&&Number.isInteger(l.quantity)&&l.quantity>0)?row.lines.reduce((sum,l)=>sum+BigInt(l.unitPriceVnd)*BigInt(l.quantity),0n):null;
  const unknown={gross,line:null,document:null,discount:null};
  if(gross===null)return unknown;
  // Before migration 080 no discount fields existed. Zero is evidenced only
  // when the actual line gross, each optional line net, and invoice goods sum
  // agree. A missing snapshot with a difference cannot prove either component.
  if(row.pricing===null){
    if(gross===BigInt(row.amount)&&row.lines.every(l=>l.netVnd===null||l.netVnd===String(BigInt(l.unitPriceVnd)*BigInt(l.quantity))))return {gross,line:0n,document:0n,discount:0n};
    return unknown;
  }
  // Use the same pure pricing kernel to verify the persisted v1 snapshot,
  // including allocation residual, order and actual immutable line IDs/prices.
  try{
    const snap=row.pricing as SalesPricingSnapshot;
    if(snap.version!==1||!Array.isArray(snap.lines)||snap.lines.length!==row.lines.length)return unknown;
    const byId=new Map(row.lines.map(l=>[l.id,l]));
    const lines=snap.lines.map(l=>{
      const actual=byId.get(l.lineId);if(!actual||actual.netVnd!==l.netVnd)throw Error('Unverified invoice line');
      return {lineId:actual.id,quantity:actual.quantity,unitPriceVnd:actual.unitPriceVnd,discount:l.discount};
    });
    if(snap.allocationMode==='CAPTURED'){
      // Approved merge/underfill retains exact source allocations rather than
      // distributing the combined header discount across unrelated rows.
      if(new Set(lines.map(l=>l.lineId)).size!==lines.length)return unknown;
      let line=0n,document=0n,merch=0n,net=0n;
      for(const [index,l] of snap.lines.entries()){
        const actual=byId.get(l.lineId)!;
        if(l.position!==index+1||actual.quantity!==l.quantity||actual.unitPriceVnd!==l.unitPriceVnd||![l.grossVnd,l.lineDiscountVnd,l.merchandiseVnd,l.allocatedDiscountVnd,l.netVnd].every(validMoney))return unknown;
        const g=BigInt(l.unitPriceVnd)*BigInt(l.quantity),ld=BigInt(l.lineDiscountVnd),m=BigInt(l.merchandiseVnd),ad=BigInt(l.allocatedDiscountVnd),n=BigInt(l.netVnd);
        if(String(g)!==l.grossVnd||g-ld!==m||m-ad!==n||priceSalesDocument([{lineId:l.lineId,quantity:l.quantity,unitPriceVnd:l.unitPriceVnd,discount:l.discount}]).lineDiscountVnd!==l.lineDiscountVnd)return unknown;
        line+=ld;document+=ad;merch+=m;net+=n;
      }
      if(snap.grossVnd!==String(gross)||snap.lineDiscountVnd!==String(line)||snap.merchandiseVnd!==String(merch)||snap.documentDiscountVnd!==String(document)||snap.documentDiscount.kind!=='AMOUNT'||snap.documentDiscount.value!==String(document)||snap.payableVnd!==String(net)||String(net)!==row.amount)return unknown;
      return {gross,line,document,discount:line+document};
    }
    const verified=priceSalesDocument(lines,snap.documentDiscount);assertSalesPricingUnchanged(snap,verified);
    if(verified.grossVnd!==String(gross)||verified.payableVnd!==row.amount)return unknown;
    const line=BigInt(verified.lineDiscountVnd),document=BigInt(verified.documentDiscountVnd);
    return {gross,line,document,discount:line+document};
  }catch{return unknown;}
}
export async function readSalesDiscounts(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,at:Date):Promise<ReportProjection>{
  requireAdmin(actor);
  const {lower,upper}=reportWindow(input,at),sellers=input.sellerIds??(input.sellerId?[input.sellerId]:[]),creators=input.creatorIds??(input.creatorId?[input.creatorId]:[]);
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    await sql`set local statement_timeout='8s'`.execute(trx);await sql`set local jit=off`.execute(trx);
    const {rows}=await sql<Source>`with events as materialized (
      select i.id,i.id source_id,i.code,i.completed_at at,'POS'::text kind,i.customer_id,i.seller_id,i.created_by actor_id,i.total_vnd amount,i.pricing_snapshot pricing
      from sales_pos_invoices i where i.completed_at>=${lower} and i.completed_at<${upper}
      union all select i.id,h.id,i.code,i.created_at,'DELIVERY',i.customer_id,i.seller_id,i.created_by,i.goods_vnd,i.pricing_snapshot
      from delivery_invoices i join shipments h on h.invoice_id=i.id where i.created_at>=${lower} and i.created_at<${upper} and i.status<>'CANCELLED'
    ), selected as materialized (
      select * from events e where (${input.customerId??null}::uuid is null or e.customer_id=${input.customerId??null}::uuid)
      and (${sellers.length===0} or e.seller_id=any(${sellers}::uuid[])) and (${creators.length===0} or e.actor_id=any(${creators}::uuid[]))
      and (${input.saleMethod??null}::text is null or e.kind=${input.saleMethod??null}) limit ${reportMaxRows+1}
    ), actual_lines as (
      select s.id invoice_id,l.id,l.quantity,l.unit_price_vnd,l.net_vnd from selected s join sales_pos_invoice_lines l on l.invoice_id=s.id where s.kind='POS'
      union all select s.id,l.id,l.quantity,l.unit_price_vnd,l.net_vnd from selected s join delivery_invoice_lines l on l.invoice_id=s.id where s.kind='DELIVERY'
    ), by_invoice as (
      select invoice_id,jsonb_agg(jsonb_build_object('id',id,'quantity',quantity,'unitPriceVnd',unit_price_vnd::text,'netVnd',net_vnd::text)) lines from actual_lines group by invoice_id
    ) select s.id,s.source_id as "sourceId",s.code,s.at,s.kind,s.amount::text,s.pricing,coalesce(a.lines,'[]'::jsonb) lines from selected s left join by_invoice a on a.invoice_id=s.id`.execute(trx);
    if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ báo cáo giảm giá.');
    let gross:bigint|null=0n,line:bigint|null=0n,document:bigint|null=0n,discount:bigint|null=0n,net=0n;
    const projected=rows.map(r=>{const v=prove(r);gross=addKnown(gross,v.gross);line=addKnown(line,v.line);document=addKnown(document,v.document);discount=addKnown(discount,v.discount);net+=BigInt(r.amount);
      return {id:r.id,code:r.code,label:r.kind==='POS'?'Hóa đơn tại quầy':'Hóa đơn giao hàng',at:r.at.toISOString(),amountVnd:knownText(v.discount),source:{kind:r.kind==='POS'?'invoice' as const:'shipment' as const,id:r.sourceId},values:[knownText(v.gross),knownText(v.line),knownText(v.document),r.amount,rate(v.gross,v.discount)]};});
    const stat=(label:string,value:bigint|null)=>({label,value:knownText(value)??'N/A'});
    return {money:true,amountLabel:'Tổng giảm giá (VND)',columns:[moneyColumn('Tiền hàng trước giảm (VND)'),moneyColumn('Giảm dòng (VND)'),moneyColumn('Giảm toàn hóa đơn (VND)'),moneyColumn('Tiền hàng sau giảm (VND)'),numericColumn('Tỷ lệ giảm (%)')],rows:projected,
      stats:[stat('Tiền hàng trước giảm (VND)',gross),stat('Giảm dòng (VND)',line),stat('Giảm toàn hóa đơn (VND)',document),stat('Tổng giảm giá (VND)',discount),stat('Tiền hàng sau giảm (VND)',net),{label:'Tỷ lệ giảm (%)',value:rate(gross,discount)??'N/A'}],
      notes:['Theo ngày ghi nhận hóa đơn hợp lệ, không gồm phiếu trả hoặc phí giao hàng. Giảm toàn hóa đơn tính một lần, không cộng lại phần đã phân bổ vào dòng.','Giá niêm yết tại bảng giá đã chọn không phải khoản giảm chứng từ. N/A khi thiếu bằng chứng giảm giá hoặc mẫu số tỷ lệ bằng 0.']};
  });
}
