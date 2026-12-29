import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {hasPermission} from '../identity/permissions.js';
import {isStage173Report,reportScope,type ReportActor,type ReportInput} from './contract.js';

type Option={id:string;label:string;searchText?:string|null};
export async function reportFilterOptions(db:Kysely<Schema>,actor:ReportActor,report:ReportInput['report']='DAILY_SALES'){
 const {owner}=reportScope(actor,report);
 const extended=isStage173Report(report)||report==='SALES_EMPLOYEES';
 const customerSearch=actor.role==='ADMIN'&&(report==='BOOKING_GOODS'||report.startsWith('CUSTOMER_'));
 const supplierSearch=actor.role==='ADMIN'&&report.startsWith('SUPPLIER_');
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
   await sql`set local statement_timeout='8s'`.execute(trx);
   // Only identifiers appearing on documents within the actor's ownership scope.
   const {rows}=await sql<Option & {kind:'customer'|'seller'|'creator'}>`
    with docs as (
      select i.customer_id,i.customer_snapshot->>'name' as customer_name,i.seller_id,i.seller_name,i.created_by,i.completed_at recorded_at,i.id document_id
      from sales_pos_invoices i where (${owner}::uuid is null or i.created_by=${owner})
      union all
      select i.customer_id,i.customer_name,i.seller_id,i.seller_name,i.created_by,i.created_at,i.id
      from delivery_invoices i where (${owner}::uuid is null or i.created_by=${owner})
      union all
      select i.customer_id,i.customer_snapshot->>'name',i.seller_id,i.seller_name,r.created_by,r.completed_at,r.id
      from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where (${owner}::uuid is null or r.created_by=${owner})
      union all
      select i.customer_id,i.customer_name,i.seller_id,i.seller_name,r.actor_id,r.posted_at,r.id
      from delivery_sales_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id
      where (${owner}::uuid is null or r.actor_id=${owner})
      ${extended?sql`union all select b.customer_id,b.customer_snapshot->>'name',b.seller_id,b.seller_name,b.created_by,b.created_at,b.id from bookings b
      union all select c.id,c.name,null::uuid,null::text,c.created_by,c.created_at,c.id from customers c
      union all select null::uuid,null::text,e.id,e.display_name,null::uuid,e.created_at,e.id from employees e`:sql``}
    -- The visible IDs still come solely from the scoped documents. Use the latest
    -- snapshot only if the current employee, account or customer record is gone.
    ), latest_seller as (
      -- Sales made before an account got its employee record belong to that employee.
      select distinct on(coalesce(own.id,d.seller_id)) coalesce(own.id,d.seller_id) seller_id,d.seller_name
      from docs d left join employees own on own.user_id=d.seller_id where d.seller_id is not null
      order by coalesce(own.id,d.seller_id),d.recorded_at desc,d.document_id desc
    ), latest_customer as (
      select distinct on(customer_id) customer_id,customer_name from docs
      where ${hasPermission(actor,'customer.view')} and customer_id is not null
      order by customer_id,recorded_at desc,document_id desc
    ), opts as (
      select 'customer' kind,d.customer_id id,coalesce(nullif(c.name,''),d.customer_name) label,c.code,case when ${customerSearch} then concat_ws(' ',c.code,c.name,c.primary_phone) else null end search_text
      from latest_customer d left join customers c on c.id=d.customer_id
      union all select 'seller',s.seller_id,coalesce(nullif(e.display_name,''),nullif(u.display_name,''),s.seller_name),e.code,null::text
      from latest_seller s left join employees e on e.id=s.seller_id left join users u on u.id=s.seller_id
      union all select 'creator',u.id,u.display_name,e.code,null::text from users u left join employees e on e.user_id=u.id where u.id=${actor.id} or u.id in(select created_by from docs)
        or (${hasPermission(actor,'report.daily.cash')} and u.id in(select created_by from cashbook_cash_entries where (${owner}::uuid is null or created_by=${owner})))
    )
    -- Same current name: show the customer or employee code the shop already knows.
    select id,kind,coalesce(case when count(*) over(partition by kind,label)>1 and nullif(code,'') is not null
      then label||' · '||code else label end,id::text) label,search_text as "searchText" from opts order by kind,label,id limit 10001`.execute(trx);
   const category=actor.role==='ADMIN'?(await sql<Option>`with recursive tree as (
    select id,name::text label,array[sort_order] sorts,array[id] ids from categories where parent_id is null
    union all select c.id,t.label||' / '||c.name,t.sorts||c.sort_order,t.ids||c.id from categories c join tree t on c.parent_id=t.id
   ) select id,label from tree order by sorts,ids limit 10001`.execute(trx)).rows:[];
   const suppliers=extended?(await sql<Option>`select id,coalesce(code||' · ', '')||name label${supplierSearch?sql`,concat_ws(' ',code,name,phone) as "searchText"`:sql``} from suppliers order by name,id limit 10001`.execute(trx)).rows:[];
   return {...(extended?{suppliers}:{}),customers:rows.filter(x=>x.kind==='customer').map(({id,label,searchText})=>({id,label,...(customerSearch?{searchText:searchText??label}:{})})),
    sellers:rows.filter(x=>x.kind==='seller').map(({id,label})=>({id,label})),
    creators:rows.filter(x=>x.kind==='creator').map(({id,label})=>({id,label})),categories:category,
    truncated:rows.length>10000||category.length>10000||suppliers.length>10000};
 });
}
/** Documents keep the account ID for sales made before it was linked to an employee: match both IDs. */
export async function withLinkedSellers(db:Kysely<Schema>,input:ReportInput):Promise<ReportInput>{
 const {sellerId,...rest}=input,selected=input.sellerIds??(sellerId?[sellerId]:[]);
 if(!selected.length)return input;
 const {rows}=await sql<{id:string;userId:string}>`select id,user_id as "userId" from employees
  where user_id is not null and (id=any(${selected}::uuid[]) or user_id=any(${selected}::uuid[]))`.execute(db);
 return {...rest,sellerIds:[...new Set([...selected,...rows.flatMap(r=>[r.id,r.userId])])]};
}
/** Display names for the selected IDs, limited to what this actor may already pick as a filter. */
export async function reportFilterNames(db:Kysely<Schema>,actor:ReportActor,input:ReportInput):Promise<Record<string,string>>{
 const ids=new Set([input.customerId,input.sellerId,input.creatorId,...(input.sellerIds??[]),...(input.creatorIds??[]),...(input.categoryIds??[]),...(input.supplierIds??[])].filter(id=>id!==undefined));
 if(!ids.size)return {};
 const {customers,sellers,creators,categories,suppliers}=await reportFilterOptions(db,actor,input.report);
 return Object.fromEntries([...customers,...sellers,...creators,...categories,...(suppliers??[])].filter(x=>ids.has(x.id)).map(x=>[x.id,x.label]));
}
