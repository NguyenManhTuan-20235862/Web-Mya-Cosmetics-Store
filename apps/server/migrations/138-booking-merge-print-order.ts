import {sql,type Kysely} from 'kysely';

// Reuse the immutable merged line positions. Non-merged invoices retain their
// existing SKU/unit/ID order. Amend capture only; never rewrite saved snapshots.
const oldPos="'amount',coalesce(net_vnd,unit_price_vnd*quantity)::text) || jsonb_strip_nulls(jsonb_build_object('note',line_note)) order by sku,unit_name,id)";
const oldDelivery="'amount',coalesce(net_vnd,quantity*unit_price_vnd)::text) || jsonb_strip_nulls(jsonb_build_object('note',line_note)) order by sku,unit_name,id)";
const order=(source:string,table:string)=>source.replace('order by sku',`order by (select b.position from booking_merge_line_sources m join booking_lines b on b.id=m.new_line_id where m.new_line_id=${table}.booking_line_id) nulls last,sku`);
async function changePrint(db:Kysely<unknown>,add:boolean){
 const sortedPos=order(oldPos,'sales_pos_invoice_lines'),sortedDelivery=order(oldDelivery,'delivery_invoice_lines');
 const [beforePos,afterPos]=add?[oldPos,sortedPos]:[sortedPos,oldPos];
 const [beforeDelivery,afterDelivery]=add?[oldDelivery,sortedDelivery]:[sortedDelivery,oldDelivery];
 await sql`do $$declare original text;begin
   select pg_get_functiondef('capture_print_snapshot(text,uuid)'::regprocedure) into strict original;
   if strpos(original,$p$${sql.raw(beforePos!)}$p$)=0 or strpos(original,$d$${sql.raw(beforeDelivery!)}$d$)=0 then
     raise exception 'Merged booking print order capture mismatch';
   end if;
   execute replace(replace(original,$p$${sql.raw(beforePos!)}$p$,$p$${sql.raw(afterPos!)}$p$),$d$${sql.raw(beforeDelivery!)}$d$,$d$${sql.raw(afterDelivery!)}$d$);
 end$$;`.execute(db);
}
export const up=(db:Kysely<unknown>)=>changePrint(db,true);
export const down=(db:Kysely<unknown>)=>changePrint(db,false);
