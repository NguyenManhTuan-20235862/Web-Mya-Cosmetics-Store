import {createHash} from 'node:crypto';
import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {requireAdmin} from '../identity/permissions.js';
import {reportMaxRows,reportWindow,type ReportActor,type ReportInput} from './contract.js';
import {goodsMatch} from './goods-search.js';
import {projectPartyGoods,type GroupFact} from './stage173-groups.js';
import type {ReportProjection} from './snapshots.js';
import {pendingPickupNotes,salesEvents,salesCostCtes,decimal,micros,margin} from './sales-proof.js';

type Fact={productId:string;sku:string;name:string;unitId:string;unit:string;baseId:string|null;baseUnit:string|null;groupId:string|null;groupName:string|null;categoryId:string|null;categoryName:string|null;quantity:string|null;quantityBase:string|null;amount:string|null;at:Date;returned:boolean;cost?:string|null};
type QuantityTop={label:string;unit:string;quantity:string};
type GoodsProjection=ReportProjection & {amountLabel:string;quantityTop:readonly QuantityTop[]};
const compare=(a:bigint,b:bigint)=>a===b?0:a>b?-1:1;
const add=(a:bigint|null,b:bigint|null)=>a===null||b===null?null:a+b;
const text=(v:bigint|null)=>v===null?null:String(v);
const rowId=(key:string)=>{const h=createHash('sha256').update(key).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-8${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
/** One source row per recognized sale or return. No settlement, fee or cost joins in the sales-only scope. */
export async function readGoodsSalesReport(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,at:Date):Promise<ReportProjection>{
  requireAdmin(actor);
  if(input.report==='GOODS_PROFIT')return readGoodsProfit(db,input,at);
  const {lower,upper}=reportWindow(input,at), mode=input.groupBy??'SKU';
  const customer=input.report==='CUSTOMER_GOODS',employee=input.report==='EMPLOYEE_GOODS',sellers=input.sellerIds??(input.sellerId?[input.sellerId]:[]);
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    await sql`set local statement_timeout='8s'`.execute(trx);
    const {rows}=await sql<Fact & GroupFact>`with recursive categories_in_scope(id) as (
      select id from categories where id=any(${input.categoryIds??[]}::uuid[])
      union select c.id from categories c join categories_in_scope parent on c.parent_id=parent.id
    ), events as (
      select i.customer_id,i.seller_id,i.seller_name,l.product_id,l.sku,l.name,l.unit_id,l.unit_name,l.quantity::bigint quantity,l.quantity_base::bigint quantity_base,
        case when i.pricing_snapshot is not null then l.net_vnd else coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd) end amount,i.completed_at as at,false as returned
      from sales_pos_invoices i join sales_pos_invoice_lines l on l.invoice_id=i.id where i.completed_at>=${lower} and i.completed_at<${upper}
      union all
      select i.customer_id,i.seller_id,i.seller_name,l.product_id,l.sku,l.name,l.unit_id,l.unit_name,case when l.invoice_id=i.id then x.quantity::bigint end,case when l.invoice_id=i.id then x.quantity_base::bigint end,
        case when l.invoice_id<>i.id then null when i.pricing_snapshot is not null then x.net_vnd else coalesce(x.net_vnd,x.quantity::numeric*l.unit_price_vnd) end,r.completed_at,true
      from sales_pos_returns r join sales_pos_return_lines x on x.return_id=r.id join sales_pos_invoice_lines l on l.id=x.invoice_line_id
      join sales_pos_invoices i on i.id=r.invoice_id where r.completed_at>=${lower} and r.completed_at<${upper}
      union all
      select i.customer_id,i.seller_id,i.seller_name,l.product_id,l.sku,l.name,l.unit_id,l.unit_name,l.quantity::bigint,l.quantity_base::bigint,
        case when i.pricing_snapshot is not null then l.net_vnd else coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd) end,i.created_at,false
      from delivery_invoices i join delivery_invoice_lines l on l.invoice_id=i.id where i.status<>'CANCELLED' and i.created_at>=${lower} and i.created_at<${upper}
      union all
      select i.customer_id,i.seller_id,i.seller_name,l.product_id,l.sku,l.name,l.unit_id,l.unit_name,case when l.invoice_id=i.id then x.good_quantity::bigint end,case when l.invoice_id=i.id then x.good_quantity::bigint*l.factor end,
        case when l.invoice_id<>i.id or (i.pricing_snapshot is not null and l.net_vnd is null) then null
        else round(coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)*x.good_quantity/l.quantity) end,r.received_at,true
      from shipment_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id
      join shipment_return_items x on x.shipment_id=r.shipment_id join delivery_invoice_lines l on l.id=x.invoice_line_id
      where r.received_at>=${lower} and r.received_at<${upper} and i.status<>'CANCELLED' and x.good_quantity>0
        and not exists(select 1 from delivery_sales_returns dr where dr.shipment_id=r.shipment_id and dr.kind='CARRIER_RETURN')
      union all
      select i.customer_id,i.seller_id,i.seller_name,l.product_id,l.sku,l.name,l.unit_id,l.unit_name,case when l.invoice_id=i.id then x.quantity::bigint end,case when l.invoice_id=i.id then x.quantity_base::bigint end,
        case when l.invoice_id=i.id then x.net_vnd end,r.posted_at,true
      from delivery_sales_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id
      join delivery_sales_return_lines x on x.return_id=r.id join delivery_invoice_lines l on l.id=x.invoice_line_id
      where r.posted_at>=${lower} and r.posted_at<${upper} and i.status<>'CANCELLED'
      union all select null::uuid,null::uuid,null::text,l.product_id,l.sku,l.name,l.unit_id,l.unit_name,l.quantity::bigint,l.quantity_base::bigint,l.net_vnd,r.posted_at,true
      from quick_sales_returns r join quick_sales_return_lines l on l.return_id=r.id where r.posted_at>=${lower} and r.posted_at<${upper}
    ) select e.product_id as "productId",e.sku,e.name,e.unit_id as "unitId",e.unit_name as unit,
      case when ${customer} then e.customer_id when ${employee} then coalesce(emp.id,e.seller_id) end as "partyId",
      case when ${customer} then cust.code when ${employee} then emp.code end as "partyCode",
      case when ${customer} then case when e.customer_id is null then 'Khách lẻ' else coalesce(cust.name,'Chưa xác định') end when ${employee} then coalesce(emp.display_name,usr.display_name,e.seller_name,'Chưa xác định') end as "partyName",
      p.base_unit_id as "baseId",u.name as "baseUnit",p.product_group_id as "groupId",g.name as "groupName",p.category_id as "categoryId",c.name as "categoryName",
      e.quantity::text,e.quantity_base::text as "quantityBase",e.amount::text,e.at,e.returned
    from events e left join customers cust on cust.id=e.customer_id and ${customer} left join employees emp on (emp.id=e.seller_id or emp.user_id=e.seller_id) and ${employee} left join users usr on usr.id=e.seller_id and ${employee} join products p on p.id=e.product_id left join units u on u.id=p.base_unit_id
    left join product_groups g on g.id=p.product_group_id left join categories c on c.id=p.category_id
    where (${input.customerId??null}::uuid is null or e.customer_id=${input.customerId??null}::uuid) and (${!input.customerWalkIn} or e.customer_id is null) and (${sellers.length===0} or e.seller_id=any(${sellers}::uuid[])) and (${(input.categoryIds??[]).length===0} or p.category_id in(select id from categories_in_scope))
      and ${goodsMatch(input.sku,sql`e.sku`,sql`e.name`)}
    limit ${reportMaxRows+1}`.execute(trx);
    if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc hàng hóa.');
    return customer||employee?projectPartyGoods(rows,customer?'CUSTOMER':'EMPLOYEE'):projectGoodsSales(rows,mode);
  });
}
/** Source proof is identical to Sales Gross Profit; product filters happen only
 * after the complete document lines have been matched to historical stock. */
async function readGoodsProfit(db:Kysely<Schema>,input:ReportInput,at:Date):Promise<ReportProjection>{
  const {lower,upper}=reportWindow(input,at);
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    await sql`set local statement_timeout='8s'`.execute(trx);await sql`set local jit=off`.execute(trx);
    const {rows}=await sql<Fact & {missing:boolean;shipmentId:string|null}>`with recursive categories_in_scope(id) as (
      select id from categories where id=any(${input.categoryIds??[]}::uuid[])
      union select c.id from categories c join categories_in_scope parent on c.parent_id=parent.id
    ), selected as materialized (${salesEvents(lower,upper)}), ${salesCostCtes(at,true)}
    select l.product_id as "productId",l.sku,l.name,l.unit_id as "unitId",l.unit_name as unit,
      p.base_unit_id as "baseId",u.name as "baseUnit",p.product_group_id as "groupId",g.name as "groupName",p.category_id as "categoryId",c.name as "categoryName",
      l.quantity::text,l.quantity_base::text as "quantityBase",case when ct.value_verified then (case when l.returned then -l.line_value else l.line_value end)::text end amount,
      case when ct.value_verified then l.cost::text end cost,e.at,l.returned,(l.product_id is null or p.id is null) missing,e.shipment_id as "shipmentId"
    from selected e left join line_costs l on l.event_id=e.id left join cost_totals ct on ct.event_id=e.id left join products p on p.id=l.product_id
    left join units u on u.id=p.base_unit_id left join product_groups g on g.id=p.product_group_id left join categories c on c.id=p.category_id
    where l.product_id is null or p.id is null or ((${(input.categoryIds??[]).length===0} or p.category_id in(select id from categories_in_scope))
      and ${goodsMatch(input.sku,sql`l.sku`,sql`l.name`)}) limit ${reportMaxRows+1}`.execute(trx);
    if(rows.some(r=>r.missing))throw new Problem(409,'REPORT_SOURCE_UNVERIFIED','Không xác minh được mã hàng của chứng từ nguồn.');
    if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc hàng hóa.');
    const report=projectGoodsSales(rows,input.groupBy??'SKU',true);
    return {...report,notes:[...await pendingPickupNotes(trx,rows.filter(r=>!r.returned&&r.cost==null).map(r=>r.shipmentId),at),...report.notes]};
  });
}
export function projectGoodsSales(facts:readonly Fact[],mode:'SKU'|'PRODUCT'|'GROUP',profit=false):GoodsProjection{
  type Group={id:string;code:string;label:string;unitId:string;unit:string;at:Date;sold:bigint;returned:bigint;sales:bigint|null;returns:bigint|null;cost:bigint|null};
  const groups=new Map<string,Group>(), products=new Set<string>();
  for(const f of facts){
    products.add(f.productId);
    const base=mode!=='SKU'&&f.baseId!==null;
    const unitId=base?f.baseId!:f.unitId,unit=base?f.baseUnit!:f.unit;
    const id=mode==='GROUP'?f.categoryId??'uncategorized':mode==='PRODUCT'?f.groupId??f.productId:f.productId;
    const code=mode==='GROUP'?'':mode==='PRODUCT'&&f.groupId?'':f.sku;
    const label=mode==='GROUP'?f.categoryName??'Chưa nhóm':mode==='PRODUCT'?f.groupName??f.name:f.name;
    // Never sum quantities expressed in different units; missing base identity is isolated by SKU and source unit.
    const key=JSON.stringify([id,unitId,mode!=='SKU'&&!base?f.productId:null]);
    const current=groups.get(key)??{id:key,code,label,unitId,unit,at:f.at,sold:0n,returned:0n,sales:0n,returns:0n,cost:0n};
    if(f.at>current.at||(f.at.getTime()===current.at.getTime()&&f.sku<current.code)){current.at=f.at;current.code=code;current.label=label;}
    const amount=f.amount===null?null:BigInt(f.amount),sourceQuantity=base?f.quantityBase:f.quantity;
    if(sourceQuantity===null)throw new Problem(409,'REPORT_SOURCE_UNVERIFIED','Không xác minh được dòng hàng trả với hóa đơn gốc.');
    const qty=BigInt(sourceQuantity);
    if(f.returned){current.returned+=qty;current.returns=add(current.returns,amount===null?null:-amount);}else{current.sold+=qty;current.sales=add(current.sales,amount);}
    if(profit)current.cost=add(current.cost,f.cost==null?null:micros(f.cost));
    groups.set(key,current);
  }
  const revenue=(g:Group)=>add(g.sales,g.returns),stable=(a:Group,b:Group)=>a.code.localeCompare(b.code,'vi')||a.id.localeCompare(b.id);
  const gross=(g:Group)=>{const net=revenue(g);return net===null||g.cost===null?null:net*1_000_000n-g.cost;};
  const rank=profit?gross:revenue;
  const ordered=[...groups.values()].sort((a,b)=>{const x=rank(a),y=rank(b);return x===null?y===null?stable(a,b):1:y===null?-1:compare(x,y)||stable(a,b);});
  const quantities=new Map<string,Group[]>();let sales:bigint|null=0n,returns:bigint|null=0n,cost:bigint|null=0n;
  for(const g of ordered){sales=add(sales,g.sales);returns=add(returns,g.returns);if(profit)cost=add(cost,g.cost);const unit=quantities.get(g.unitId)??[];unit.push(g);quantities.set(g.unitId,unit);}
  const stats=[{label:'Số hàng phân biệt',value:String(products.size)},{label:'Doanh thu (VND)',value:text(sales)??'N/A'},{label:'Giá trị trả (VND)',value:text(returns)??'N/A'}];
  const net=add(sales,returns),totalProfit=net===null||cost===null?null:net*1_000_000n-cost;
  if(profit)stats.push({label:'Giá vốn ròng (VND)',value:cost===null?'N/A':decimal(cost)},{label:'Lợi nhuận gộp (VND)',value:totalProfit===null?'N/A':decimal(totalProfit)},{label:'Tỷ suất gộp (%)',value:net===null?'N/A':margin(net,totalProfit)??'N/A'});
  const quantityTop:QuantityTop[]=[];
  for(const unit of quantities.values()){
    const name=unit[0]!.unit;
    stats.push({label:'SL bán · '+name,value:String(unit.reduce((s,g)=>s+g.sold,0n))},{label:'SL trả · '+name,value:String(unit.reduce((s,g)=>s+g.returned,0n))});
    quantityTop.push(...unit.sort((a,b)=>compare(a.sold-a.returned,b.sold-b.returned)||stable(a,b)).slice(0,10).map(g=>({label:[g.code,g.label].filter(Boolean).join(' · '),unit:g.unit,quantity:String(g.sold-g.returned)})));
  }
  return {money:true,amountLabel:'Doanh thu thuần (VND)',...(profit?{topLabel:'Lợi nhuận gộp (VND)'}:{}),quantityTop,stats,notes:['Doanh thu theo ngày ghi nhận hóa đơn và phiếu trả; không theo ngày thu tiền. Giá trị hàng đã phân bổ giảm giá, không gồm phí giao hàng.','Số lượng gộp theo hệ số trên chứng từ. Không cộng hoặc xếp hạng chéo đơn vị không tương thích.',...(profit?['Giá vốn khớp biến động kho lịch sử cùng chứng từ; hàng hỏng không đảo giá vốn. Thiếu giá vốn hoặc nguồn không đầy đủ: N/A. Tỷ suất chỉ tính khi doanh thu thuần dương.']:[])],
    columns:[{label:'Đơn vị',money:false},{label:'SL bán',money:false,numeric:true},{label:'Doanh thu (VND)',money:true},{label:'SL trả',money:false,numeric:true},{label:'Giá trị trả (VND)',money:true},...(profit?[{label:'Giá vốn ròng (VND)',money:false,numeric:true},{label:'Lợi nhuận gộp (VND)',money:false,numeric:true},{label:'Tỷ suất gộp (%)',money:false,numeric:true}]:[])],
    rows:ordered.map(g=>{const net=revenue(g),amount=gross(g);return {id:rowId(g.id),code:g.code,label:g.label,at:g.at.toISOString(),amountVnd:text(net),unit:g.unit,...(profit?{topAmount:amount===null?null:decimal(amount)}:{}),values:[g.unit,String(g.sold),text(g.sales),String(g.returned),text(g.returns),...(profit?[g.cost===null?null:decimal(g.cost),amount===null?null:decimal(amount),net===null?null:margin(net,amount)]:[])]};})};
}
