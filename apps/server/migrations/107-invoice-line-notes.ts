import {sql,type Kysely} from 'kysely';

// Stage 163.4: line notes are immutable facts captured with the posted invoice.
// Add the field only when present so historical print JSON remains byte-for-byte unchanged.
const oldPos="'amount',coalesce(net_vnd,unit_price_vnd*quantity)::text) order by sku,unit_name,id)";
const oldDelivery="'amount',coalesce(net_vnd,quantity*unit_price_vnd)::text) order by sku,unit_name,id)";
const annotated=(source:string)=>source.replace(') order by',") || jsonb_strip_nulls(jsonb_build_object('note',line_note)) order by");
async function changePrint(db:Kysely<unknown>,add:boolean){
 const before=add?[oldPos,oldDelivery]:[annotated(oldPos),annotated(oldDelivery)];
 const after=add?[annotated(oldPos),annotated(oldDelivery)]:[oldPos,oldDelivery];
 await sql`do $$ declare original text; revised text; begin
   select pg_get_functiondef('capture_print_snapshot(text,uuid)'::regprocedure) into strict original;
   if strpos(original,$p$${sql.raw(before[0]!)}$p$)=0 or strpos(original,$d$${sql.raw(before[1]!)}$d$)=0 then
     raise exception 'Invoice print line capture mismatch';
   end if;
   revised:=replace(replace(original,$p$${sql.raw(before[0]!)}$p$,$p$${sql.raw(after[0]!)}$p$),$d$${sql.raw(before[1]!)}$d$,$d$${sql.raw(after[1]!)}$d$);
   execute revised;
 end $$;`.execute(db);
}
export async function up(db:Kysely<unknown>){
 await sql`alter table sales_pos_invoice_lines add column line_note text check(line_note is null or (char_length(line_note) between 1 and 500 and line_note=btrim(line_note) and line_note !~ '[[:cntrl:]]'));
 alter table delivery_invoice_lines add column line_note text check(line_note is null or (char_length(line_note) between 1 and 500 and line_note=btrim(line_note) and line_note !~ '[[:cntrl:]]'));`.execute(db);
 await sql`create function guard_invoice_line_note() returns trigger language plpgsql as $$ begin
  if new.line_note is distinct from old.line_note then raise exception 'Invoice line note is immutable' using errcode='23514'; end if; return new; end $$;
 create trigger sales_pos_line_note_immutable before update of line_note on sales_pos_invoice_lines for each row execute function guard_invoice_line_note();
 create trigger delivery_line_note_immutable before update of line_note on delivery_invoice_lines for each row execute function guard_invoice_line_note();`.execute(db);
 await changePrint(db,true);
}
export async function down(db:Kysely<unknown>){
 await sql`lock table sales_pos_invoice_lines,delivery_invoice_lines in access exclusive mode;
 do $$ begin if exists(select 1 from sales_pos_invoice_lines where line_note is not null) or exists(select 1 from delivery_invoice_lines where line_note is not null)
 then raise exception 'Invoice line notes exist; preserve them'; end if; end $$;`.execute(db);
 await changePrint(db,false);
 await sql`drop trigger sales_pos_line_note_immutable on sales_pos_invoice_lines; drop trigger delivery_line_note_immutable on delivery_invoice_lines; drop function guard_invoice_line_note();`.execute(db);
 await sql`alter table sales_pos_invoice_lines drop column line_note; alter table delivery_invoice_lines drop column line_note;`.execute(db);
}
