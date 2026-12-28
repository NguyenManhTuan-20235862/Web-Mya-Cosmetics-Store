import {convertBookingPricing} from '../booking/booking-pricing.js';
import {saveMetadata} from '../document-metadata-store/store.js';
import {resolveSeller,bookingSeller} from '../document-seller/seller.js';
import {priceSalesDocument,salesDiscountInput,salesRefundForQuantity,type SalesPricingSnapshot} from '../../platform/sales-pricing.js';
import { captureStoreBrand } from '../store-profile/store-brand.js';
import { currentPriceList } from './pos-picker.js';
import { lockTenderAccounts, reconcileTender } from './pos-tender.js';
import { allocateBookingDeposits, appliedBookingDeposits,availableDepositAmount, bookingDeposits } from '../cashbook/booking-deposits.js';
import { createHash, randomUUID } from 'node:crypto';
import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';
import { lockActiveCustomer } from '../booking/booking-customer.js';
import { lockPosCashAccount, postPosCash } from '../cashbook/pos-cash.js';
import { postStock, withStockTransaction } from '../inventory/post.js';

const uuid = z.uuid().toLowerCase();
const quantity = z.number().int().min(1).max(2_147_483_647);
const amount = z.string().regex(/^(0|[1-9][0-9]{0,17})$/u);
const warehouseMissing = () => new Problem(409, 'POS_WAREHOUSE_REQUIRED', 'Không có kho POS đang hoạt động.');
const invalid = () => new Problem(409, 'POS_SKU_NOT_SELLABLE', 'SKU hoặc đơn vị không được bán trực tiếp.');
const stale = () => new Problem(409, 'POS_PRICE_CHANGED', 'Số tiền thực nhận không khớp giá đang áp dụng. Hãy đối chiếu lại.');
const replayConflict = () => new Problem(409, 'POS_REPLAY_MISMATCH', 'Khóa xác nhận đã ghi nội dung khác.');
const maxQty = 2_147_483_647n;
const maxAmount = 999_999_999_999_999_999n;

export const confirmLocalPosInput = z.strictObject({
  requestId: uuid, warehouseId: uuid, sellerId:uuid.optional(),receivedCashVnd: amount,
  lines: z.array(z.strictObject({ productId: uuid, unitId: uuid, quantity })).min(1).max(100)
    .refine(lines => new Set(lines.map(line => line.productId + '/' + line.unitId)).size === lines.length),
});
export const invoiceLineNote=z.string().trim().min(1).max(500).refine(v=>!/[\p{Cc}\p{Cs}]/u.test(v));
export const checkoutLine=z.strictObject({clientLineId:uuid.optional(),productId:uuid,unitId:uuid,quantity,expectedFactor:quantity,expectedUnitPriceVnd:amount,overrideUnitPriceVnd:amount.optional(),discount:salesDiscountInput.optional(),note:invoiceLineNote.optional()});
/** Repeated SKU/unit lines need explicit unique row identities. */
export function distinctSaleLines(lines:readonly {productId:string;unitId:string;clientLineId?:string|undefined;bookingLineId?:string|undefined}[]){
  const ids=lines.flatMap(l=>l.clientLineId?[l.clientLineId]:[]),sources=lines.flatMap(l=>l.bookingLineId?[l.bookingLineId]:[]);
  if(new Set(ids).size!==ids.length||new Set(sources).size!==sources.length)return false;
  const counts=new Map<string,number>();for(const l of lines){const key=l.productId+'/'+l.unitId;counts.set(key,(counts.get(key)??0)+1);}
  return lines.every(l=>counts.get(l.productId+'/'+l.unitId)===1||!!(l.clientLineId||l.bookingLineId));
}
export const posCheckoutInput=z.strictObject({
  requestId:uuid,warehouseId:uuid,sellerId:uuid.optional(),customerId:uuid.optional(),priceListId:uuid.optional(),requireListPrice:z.literal(true).optional(),note:invoiceLineNote.optional(),expectedTotalVnd:amount,
  documentDiscount:salesDiscountInput.optional(),cashTenderVnd:amount,bankVnd:amount,bankAccountId:uuid.optional(),confirmed:z.literal(true),allowReceivable:z.literal(true).optional(),
  lines:z.array(checkoutLine).min(1).max(100)
    .refine(distinctSaleLines),
}).refine(input=>!input.requireListPrice||!!input.priceListId);
type Checkout=z.infer<typeof posCheckoutInput>;
export const confirmLocalReturnInput = z.strictObject({
  requestId: uuid, invoiceId: uuid, refundedCashVnd: amount, reason: z.string().trim().min(1).max(1000),
  lines: z.array(z.strictObject({ invoiceLineId: uuid, quantity })).min(1).max(100)
    .refine(lines => new Set(lines.map(line => line.invoiceLineId)).size === lines.length),
});
export const bookingPosBody = z.strictObject({
  requestId: uuid, warehouseId: uuid, receivedCashVnd: amount,
  expectedVersion: z.int().min(1).max(2_147_483_646),
  lineQuantities:z.array(z.strictObject({bookingLineId:uuid,quantity})).min(1).max(100).refine(rows=>new Set(rows.map(r=>r.bookingLineId)).size===rows.length).optional(),finishReason:z.string().trim().min(1).max(500).optional(),
  lineNotes:z.array(z.strictObject({bookingLineId:uuid,note:invoiceLineNote})).max(100).refine(rows=>new Set(rows.map(r=>r.bookingLineId)).size===rows.length).optional(),
});
const bookingPosInput = bookingPosBody.extend({ bookingId: uuid });
type SaleInput = z.infer<typeof confirmLocalPosInput>;
type BookingInput = z.infer<typeof bookingPosInput>;
type BookingLine = SaleInput['lines'][number] & {
  bookingLineId: string; factor: number; sku: string; name: string; unitName: string; unitPriceVnd: string; netVnd?:string|null; note?:string;
};

type SaleCustomer = { id: string; code: string; name: string };
async function lockReadyBooking(trx: Transaction<Schema>, id: string, expectedVersion: number) {
  const { rows: [source] } = await sql<{ status: string; version: number; origin_order_code: string | null;
    customer_id: string | null; customer_snapshot: SaleCustomer | null; pricing_snapshot:SalesPricingSnapshot|null;price_list_id:string|null;price_list_name:string|null; shipping: boolean | null }>`
    select status, version, origin_order_code, customer_id,pricing_snapshot,price_list_id,price_list_name,
      case when customer_id is not null then customer_snapshot - 'primaryPhone' - 'shippingAddress' end as customer_snapshot,
      customer_snapshot ? 'shippingAddress' as shipping from bookings where id=${id} for update
  `.execute(trx);
  if (!source) throw new Problem(404, 'BOOKING_NOT_FOUND', 'Không tìm thấy phiếu đặt.');
  if (source.origin_order_code !== null) {
    throw new Problem(409, 'BOOKING_ORIGIN_NOT_SUPPORTED', 'Đơn website phải xử lý theo luồng giao hàng.');
  }
  if (source.status !== 'OPEN') throw new Problem(409, 'BOOKING_NOT_OPEN', 'Chỉ phiếu đặt đang mở mới lập được hóa đơn.');
  if (source.shipping) throw new Problem(409, 'BOOKING_SHIPPING_NOT_SUPPORTED', 'Phiếu có địa chỉ giao phải xử lý theo luồng giao hàng.');
  if (expectedVersion !== source.version) {
    throw new Problem(409, 'BOOKING_VERSION_CONFLICT', 'Phiếu đã thay đổi hoặc chưa xác nhận phiên bản. Hãy tải lại phiếu.');
  }
  if (source.customer_id) await lockActiveCustomer(trx, source.customer_id, false);
  const { rows } = await sql<BookingLine>`
    select id as "bookingLineId", product_id as "productId", unit_id as "unitId", quantity,
      unit_factor as factor, sku_snapshot as sku, name_snapshot as name, unit_snapshot as "unitName",
      unit_price_vnd::text as "unitPriceVnd",net_vnd::text as "netVnd",line_note note
    from booking_lines where booking_id=${id} order by position for share
  `.execute(trx);
  if (!rows.length) throw new Problem(409, 'BOOKING_EMPTY', 'Phiếu đặt không còn hàng chưa xử lý.');
  return { lines: rows, customer: source.customer_snapshot, pricing:source.pricing_snapshot,priceListId:source.price_list_id,priceListName:source.price_list_name };
}
type Access = { id: string; role: 'ADMIN' | 'STAFF' };
type Context = { environment: 'test' | 'development' | 'production'; actor: Access };
type Document = { id: string; code: string; amount: string; hash: string };
type Result = Omit<Document, 'hash'>;

function authorize(ctx: Context) {
  if (ctx.environment === 'production') throw new Problem(404, 'POS_DISABLED', 'Phạm vi POS này chưa bật trên production.');
  if (ctx.actor.role !== 'ADMIN') throw new Problem(403, 'POS_ADMIN_REQUIRED', 'Chỉ Admin được ghi giao dịch này.');
  return ctx.actor.id;
}
const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
function replay(row: Document, expected: string): Result {
  if (row.hash !== expected) throw replayConflict();
  return { id: row.id, code: row.code, amount: row.amount };
}
async function lockRequest(trx: Transaction<Schema>, namespace: 'sale' | 'return', actorId: string, key: string) {
  await sql`select pg_advisory_xact_lock(hashtextextended(${'pos:' + namespace + ':' + actorId + ':' + key}, 0))`.execute(trx);
}

type PosItem = {
  lineId: string; productId: string; unitId: string; sku: string; name: string; unitName: string;
  factor: number; quantity: number; quantityBase: number; unitPriceVnd: string; originalUnitPriceVnd:string|null; bookingLineId: string | null; lineNote:string|null;
};

export async function priceAndLock(
  trx: Transaction<Schema>, lines: (SaleInput['lines'][number] | BookingLine | Checkout['lines'][number])[], warehouseId: string,
  priceListId?:string,requireListPrice=false,
): Promise<PosItem[]> {
  const warehouse = await trx.selectFrom('warehouses').select('id').where('id', '=', warehouseId)
    .where('active', '=', true).forShare().executeTakeFirst();
  if (!warehouse) throw warehouseMissing();
  const ids = [...new Set(lines.map(line => line.productId))].sort();
  const products = await trx.selectFrom('products').select(['id', 'sku', 'name', 'active', 'base_unit_id', 'sale_price_vnd'])
    .where('id', 'in', ids).orderBy('id').forNoKeyUpdate().execute();
  if (products.length !== ids.length) throw invalid();
  const byProduct = new Map(products.map(product => [product.id, product]));
  const unitIds = [...new Set(lines.map(line => line.unitId))].sort();
  const units = await trx.selectFrom('product_units as p').innerJoin('units as u', 'u.id', 'p.unit_id')
    .select(['p.product_id', 'p.unit_id', 'p.active', 'p.direct_sale', 'p.factor', 'p.sale_price_vnd', 'u.name'])
    .where('p.product_id', 'in', ids).where('p.unit_id', 'in', unitIds)
    .orderBy('p.product_id').orderBy('p.unit_id').forUpdate('p').execute();
  const byUnit = new Map(units.map(unit => [unit.product_id + '/' + unit.unit_id, unit]));
  const overrides=priceListId?await trx.selectFrom('sale_price_overrides')
    .select(['product_id','unit_id','price_vnd']).where('price_list_id','=',priceListId).where('product_id','in',ids)
    .where('unit_id','in',unitIds).orderBy('product_id').orderBy('unit_id').forShare().execute():[];
  const special=new Map(overrides.map(r=>[r.product_id+'/'+r.unit_id,r.price_vnd]));
  return lines.map(line => {
    const product = byProduct.get(line.productId)!;
    // Only server-loaded lines from a locked OPEN booking carry bookingLineId.
    // ADR 0011 permits finishing that document after the SKU stops trading.
    const snapshot = 'bookingLineId' in line ? line : null;
    if (!product.active && !snapshot) throw invalid();
    const unit = byUnit.get(line.productId + '/' + line.unitId);
    if (!unit || !unit.active || !unit.direct_sale) throw invalid();
    const isBase = product.base_unit_id === line.unitId;
    if (isBase ? unit.factor !== 1 : unit.factor < 2) throw invalid();
    if ('expectedFactor' in line && line.expectedFactor !== unit.factor) {
      throw new Problem(409, 'POS_FACTOR_CHANGED', 'Hệ số quy đổi đã thay đổi. Hãy chọn lại mặt hàng trước khi thanh toán.');
    }
    if (snapshot && unit.factor !== snapshot.factor) throw invalid();
    // Linked sales honor the saved price; standalone conversion units require explicit prices.
    if(requireListPrice&&!special.has(line.productId+'/'+line.unitId))throw new Problem(409,'POS_PRICE_MISSING','Hàng '+product.sku+' chưa có giá tại bảng giá đã chọn.');
    const quoted = snapshot?.unitPriceVnd ?? special.get(line.productId+'/'+line.unitId) ?? (isBase ? product.sale_price_vnd : unit.sale_price_vnd);
    if (quoted === null) throw new Problem(409, 'POS_PRICE_MISSING', 'Chưa có giá bán cho đơn vị đã chọn.');
    if('expectedUnitPriceVnd' in line && line.expectedUnitPriceVnd!==quoted) throw stale();
    const overridden='overrideUnitPriceVnd' in line?line.overrideUnitPriceVnd:undefined;
    const price=overridden??quoted;
    const qty = BigInt(line.quantity) * BigInt(unit.factor);
    if (qty > maxQty) throw new Problem(422, 'POS_QUANTITY_LIMIT', 'Số lượng quy đổi vượt giới hạn.');
    return { productId: line.productId, unitId: line.unitId, quantity: line.quantity,
      lineId: randomUUID(), sku: snapshot?.sku ?? product.sku, name: snapshot?.name ?? product.name,
      unitName: snapshot?.unitName ?? unit.name, factor: unit.factor,
      quantityBase: Number(qty), unitPriceVnd: price, originalUnitPriceVnd:overridden===undefined?null:quoted, bookingLineId: snapshot?.bookingLineId ?? null,lineNote:'note' in line?line.note??null:null };
  });
}

function exactCash(total: bigint, input: string) {
  if (total < 0n || total > maxAmount || BigInt(input) !== total) throw stale();
}

async function insertInvoiceLines(trx: Transaction<Schema>, id: string, lines: PosItem[], pricing:SalesPricingSnapshot) {
  await sql`
    insert into sales_pos_invoice_lines(id, invoice_id, product_id, unit_id, sku, name, unit_name, unit_factor,
      quantity, quantity_base, unit_price_vnd, booking_line_id,net_vnd,line_note,original_unit_price_vnd)
    select x.id, ${id}, x.product_id, x.unit_id, x.sku, x.name, x.unit_name, x.unit_factor,
      x.quantity, x.quantity_base, x.unit_price_vnd, x.booking_line_id,x.net_vnd,x.line_note,x.original_unit_price_vnd
    from jsonb_to_recordset(${JSON.stringify(lines.map(line => ({ id: line.lineId, product_id: line.productId,
      unit_id: line.unitId, sku: line.sku, name: line.name, unit_name: line.unitName, unit_factor: line.factor,
      quantity: line.quantity, quantity_base: line.quantityBase, unit_price_vnd: line.unitPriceVnd,
      booking_line_id: line.bookingLineId ?? null,line_note:line.lineNote,original_unit_price_vnd:line.originalUnitPriceVnd,net_vnd:pricing.lines.find(row=>row.lineId===line.lineId)!.netVnd })))}::jsonb)
    as x(id uuid, product_id uuid, unit_id uuid, sku text, name text, unit_name text, unit_factor int,
      quantity int, quantity_base int, unit_price_vnd numeric, booking_line_id uuid,net_vnd numeric,line_note text,original_unit_price_vnd numeric)
  `.execute(trx);
}

/** Internal local/test foundation. No public route, no integrated checkout. */
export async function confirmLocalPos(db: Kysely<Schema>, ctx: Context, raw: unknown): Promise<Result> {
  const actorId = authorize(ctx);
  return settlePos(db, actorId, confirmLocalPosInput.parse(raw));
}

/** Entire open manual booking, with same-fund cash deposits where available. No delivery or Origin path. */
export async function confirmLocalBookingPos(db: Kysely<Schema>, ctx: Context, raw: unknown): Promise<Result> {
  const actorId = authorize(ctx);
  return settlePos(db, actorId, bookingPosInput.parse(raw));
}

async function settlePos(db: Kysely<Schema>, actorId: string, input: SaleInput | BookingInput): Promise<Result> {
  const bookingId = 'bookingId' in input ? input.bookingId : null;
  const ordered = 'lines' in input
    ? [...input.lines].sort((a,b) => (a.productId + '/' + a.unitId).localeCompare(b.productId + '/' + b.unitId))
    : [];
  const digest = hash([input.warehouseId, input.receivedCashVnd,
    'bookingId' in input ? { bookingId, expectedVersion: input.expectedVersion,...(input.lineNotes?.length?{lineNotes:[...input.lineNotes].sort((a,b)=>a.bookingLineId.localeCompare(b.bookingLineId))}:{}),...(input.lineQuantities?{lineQuantities:[...input.lineQuantities].sort((a,b)=>a.bookingLineId.localeCompare(b.bookingLineId)),finishReason:input.finishReason}:{} ) } : ordered,...('sellerId' in input&&input.sellerId?[input.sellerId]:[])]);
  return withStockTransaction(db, async trx => {
    await lockRequest(trx, 'sale', actorId, input.requestId);
    const previous = await sql<Document>`
      select id,code,total_vnd::text as amount,input_hash as hash from sales_pos_invoices
      where created_by = ${actorId} and request_id = ${input.requestId}
    `.execute(trx);
    if (previous.rows[0]) return replay(previous.rows[0], digest);

    const source = 'bookingId' in input ? await lockReadyBooking(trx, input.bookingId, input.expectedVersion) : null;
    const seller=bookingId?await bookingSeller(trx,bookingId):await resolveSeller(trx,actorId,'sellerId' in input?input.sellerId:undefined);
    const lineNotes='bookingId' in input?input.lineNotes??[]:[];
    if(lineNotes.some(note=>!source?.lines.some(l=>l.bookingLineId===note.bookingLineId)))throw new Problem(422,'BOOKING_LINE_INVALID','Ghi chú không thuộc dòng phiếu đặt.');
    const noteById=new Map(lineNotes.map(row=>[row.bookingLineId,row.note]));
    const requested='bookingId' in input?input.lineQuantities:undefined,requestedById=new Map(requested?.map(l=>[l.bookingLineId,l.quantity]));
    if(requested?.some(l=>!source?.lines.some(s=>s.bookingLineId===l.bookingLineId&&l.quantity<=s.quantity)))throw new Problem(422,'BOOKING_LINE_INVALID','Số lượng giao vượt dòng phiếu đặt.');
    const partial=!!(requested&&source?.lines.some(l=>requestedById.get(l.bookingLineId)!==l.quantity));
    const finishReason='bookingId' in input?input.finishReason:undefined;
    if(partial&&!finishReason)throw new Problem(422,'BOOKING_FINISH_REASON','Nhập lý do kết thúc phần chưa giao.');
    const selected=source?.lines.flatMap(l=>{const qty=requested?requestedById.get(l.bookingLineId):l.quantity;return qty?[{...l,quantity:qty,note:noteById.get(l.bookingLineId)??l.note}]:[];});
    const lines=await priceAndLock(trx,selected??ordered,input.warehouseId);
    const pricing=source?convertBookingPricing(lines.map(l=>({lineId:l.lineId,quantity:l.quantity,source:source.lines.find(x=>x.bookingLineId===l.bookingLineId)!})),source.pricing,partial):priceSalesDocument(lines.map(line=>({lineId:line.lineId,quantity:line.quantity,unitPriceVnd:line.unitPriceVnd})));
    const total=BigInt(pricing.payableVnd),allDeposits=bookingId?await bookingDeposits(trx,bookingId):[],held=availableDepositAmount(allDeposits);
    if(held<0n||(!partial&&held>total)||total>maxAmount)throw stale();
    const deposit=held<total?held:total,deposits=appliedBookingDeposits(allDeposits,deposit);
    const newCash=total-deposit;
    exactCash(newCash, input.receivedCashVnd);
    const accountId = await lockPosCashAccount(trx, input.warehouseId);
    if (deposits.some(row=>BigInt(row.availableVnd)>0n && row.accountId!==accountId)) {
      throw new Problem(409,'BOOKING_DEPOSIT_ACCOUNT','Chọn kho có cùng quỹ đã nhận cọc.');
    }
    const id = randomUUID();
    const code = await nextDocumentCode(trx, 'HD');
    await postStock(trx, { kind: 'POS_SALE', warehouseId: input.warehouseId, documentId: id }, lines);
    const at = new Date();
    await sql`
      insert into sales_pos_invoices (id, warehouse_id, cash_account_id, created_by, request_id, input_hash, code, total_vnd,
        completed_at, customer_id, customer_snapshot,pricing_snapshot,seller_employee_id,seller_user_id,seller_name)
      values (${id}, ${input.warehouseId}, ${accountId}, ${actorId}, ${input.requestId}, ${digest}, ${code}, ${total.toString()}, ${at},
        ${source?.customer?.id ?? null}, ${source?.customer ? JSON.stringify(source.customer) : null}::jsonb,${JSON.stringify(pricing)}::jsonb,${seller.employeeId},${seller.userId},${seller.name})
    `.execute(trx);
    await insertInvoiceLines(trx, id, lines,pricing);
    await savePrintProfile(trx,id);
    for (const line of lines) {
      await trx.updateTable('product_units').set({ used: true }).where('product_id', '=', line.productId)
        .where('unit_id', '=', line.unitId).execute();
    }
    const cash = await postPosCash(trx, actorId, accountId, { kind: 'INVOICE', id }, newCash, at);
    if(source?.priceListName)await sql`insert into sales_pos_tenders(invoice_id,price_list_id,price_list_name,cash_vnd,bank_vnd,change_vnd,bank_account_id)
      values(${id},${source.priceListId},${source.priceListName},${String(newCash)},0,0,null)`.execute(trx);
    if (bookingId && deposit>0n) await allocateBookingDeposits(trx,actorId,bookingId,id,at,deposits);
    await trx.insertInto('audit_logs').values({ actor_id: actorId, action: 'pos.local_completed', entity_id: id,
      details: JSON.stringify({ code, cash, appliedDepositVnd:deposit.toString(), newCashVnd:newCash.toString(), lineCount: lines.length }) }).execute();
    if (bookingId) {
      await sql`update bookings set status='COMPLETED', version=version+1, completed_invoice_id=${id},finished_at=${partial?at:null},finished_by=${partial?actorId:null},finish_reason=${partial?finishReason:null} where id=${bookingId}`.execute(trx);
      await trx.insertInto('audit_logs').values({ actor_id: actorId, action: 'booking.local_pos_completed', entity_id: bookingId,
        details: JSON.stringify({ invoiceId: id, lineCount: lines.length,partial,finishReason:partial?finishReason:null,pendingDepositVnd:String(held-deposit) }) }).execute();
    }
    return { id, code, amount: total.toString() };
  });
}

async function savePrintProfile(trx:Transaction<Schema>,id:string) {
  const brand=await captureStoreBrand(trx);
  await sql`insert into sales_pos_print_profiles(invoice_id,name,phone,address)
    values(${id},${brand.name},${brand.phone},${brand.address})`.execute(trx);
}
export async function checkoutPos(db:Kysely<Schema>,actorId:string,input:Checkout) { return withStockTransaction(db,trx=>checkoutPosInTransaction(trx,actorId,input)); }
export async function checkoutPosInTransaction(trx:Transaction<Schema>,actorId:string,input:Checkout,credit=0n,sourceCustomer?:SaleCustomer|null) {
  const discounted=!!input.documentDiscount||input.lines.some(line=>line.discount);
  const ordered=discounted?input.lines:[...input.lines].sort((a,b)=>(a.productId+'/'+a.unitId).localeCompare(b.productId+'/'+b.unitId));
  const digest=hash(['checkout',input.warehouseId,input.customerId??null,input.priceListId??null,
    input.expectedTotalVnd,input.cashTenderVnd,input.bankVnd,input.bankAccountId??null,input.allowReceivable??null,ordered,...(discounted?[input.documentDiscount??null]:[]),...(input.sellerId?[input.sellerId]:[]),...(input.requireListPrice?[{requireListPrice:true}]:[]),...(input.note?[{note:input.note}]:[])]);

    await lockRequest(trx,'sale',actorId,input.requestId);
    const {rows:[existing]}=await sql<Document&{changeVnd:string|null}>`
      select i.id,i.code,i.total_vnd::text as amount,i.input_hash as hash,t.change_vnd::text as "changeVnd"
      from sales_pos_invoices i left join sales_pos_tenders t on t.invoice_id=i.id
      where i.created_by=${actorId} and i.request_id=${input.requestId}
    `.execute(trx);
    if(existing) {
      if(!existing.changeVnd) throw replayConflict();
      const {id,code,amount}=replay(existing,digest);
      return {id,code,amount,changeVnd:existing.changeVnd};
    }
    const seller=await resolveSeller(trx,actorId,input.sellerId);
    const customer=sourceCustomer===undefined?(input.customerId?await lockActiveCustomer(trx,input.customerId,false):null):sourceCustomer;
    const list=input.priceListId?await currentPriceList(trx,input.priceListId,true):null;
    const lines=await priceAndLock(trx,ordered,input.warehouseId,list?.id,input.requireListPrice);
    const pricing=priceSalesDocument(lines.map((l,index)=>({lineId:l.lineId,unitPriceVnd:l.unitPriceVnd,quantity:l.quantity,discount:ordered[index]!.discount})),input.documentDiscount);
    const total=BigInt(pricing.payableVnd);
    exactCash(total,input.expectedTotalVnd);
    if(credit>total||credit<0n)throw stale();
    const tender=reconcileTender(total-credit,input);
    const accounts=await lockTenderAccounts(trx,input.warehouseId,tender);
    const id=randomUUID(),code=await nextDocumentCode(trx,'HD'),at=new Date();
    await postStock(trx,{kind:'POS_SALE',warehouseId:input.warehouseId,documentId:id},lines);
    await sql`
      insert into sales_pos_invoices(id,warehouse_id,cash_account_id,created_by,request_id,input_hash,code,total_vnd,
        completed_at,customer_id,customer_snapshot,pricing_snapshot,seller_employee_id,seller_user_id,seller_name)
      values(${id},${input.warehouseId},${accounts.cashId},${actorId},${input.requestId},${digest},${code},${String(total)},
        ${at},${customer?.id??null},${customer?JSON.stringify(customer):null}::jsonb,${JSON.stringify(pricing)}::jsonb,${seller.employeeId},${seller.userId},${seller.name})
    `.execute(trx);
    await insertInvoiceLines(trx,id,lines,pricing);
    if(input.note)await saveMetadata(trx,'INVOICE',id,input.note);
    await savePrintProfile(trx,id);
    if(tender.debt>0n&&customer) {
      await sql`insert into sales_pos_receivables(invoice_id,customer_id,amount_vnd,posted_at)
        values(${id},${customer.id},${String(tender.debt)},${at})`.execute(trx);
    }
    for(const line of lines) await trx.updateTable('product_units').set({used:true}).where('product_id','=',line.productId)
      .where('unit_id','=',line.unitId).execute();
    await sql`insert into sales_pos_tenders(invoice_id,price_list_id,price_list_name,cash_vnd,bank_vnd,change_vnd,bank_account_id)
      values(${id},${list?.id??null},${list?.name??'Bảng giá chung'},${String(tender.cash)},${String(tender.bank)},${String(tender.change)},${accounts.bankId})`.execute(trx);
    const receiptCodes:string[]=[];
    if(accounts.cashId) {
      const pt=await postPosCash(trx,actorId,accounts.cashId,{kind:'INVOICE',id},tender.cash,at);
      if(pt) receiptCodes.push(pt);
    }
    if(accounts.bankId) {
      const pt=await postPosCash(trx,actorId,accounts.bankId,{kind:'INVOICE',id},tender.bank,at);
      if(pt) receiptCodes.push(pt);
    }
    const overrides=lines.filter(l=>l.originalUnitPriceVnd!==null).map(l=>({lineId:l.lineId,productId:l.productId,originalUnitPriceVnd:l.originalUnitPriceVnd,overrideUnitPriceVnd:l.unitPriceVnd}));
    if(overrides.length)await trx.insertInto('audit_logs').values({actor_id:actorId,action:'pos.price_override',entity_id:id,details:JSON.stringify({overrides})}).execute();
    await trx.insertInto('audit_logs').values({actor_id:actorId,action:'pos.checkout_completed',entity_id:id,
      details:JSON.stringify({code,receiptCodes,changeVnd:String(tender.change),lineCount:lines.length})}).execute();
    return {id,code,amount:String(total),changeVnd:String(tender.change)};
}

type Original = { id: string; product_id: string; quantity: number; unit_factor: number; unit_price_vnd: string; net_vnd:string; prior:string; movement_id: string };
type OriginalInvoice = { id: string; warehouse_id: string; cash_account_id: string };

export async function confirmLocalPosReturn(db: Kysely<Schema>, ctx: Context, raw: unknown): Promise<Result> {
  const actorId = authorize(ctx);
  const input = confirmLocalReturnInput.parse(raw);
  const ordered = [...input.lines].sort((a,b) => a.invoiceLineId.localeCompare(b.invoiceLineId));
  const digest = hash([input.invoiceId, input.refundedCashVnd, input.reason, ordered]);
  return withStockTransaction(db, async trx => {
    await lockRequest(trx, 'return', actorId, input.requestId);
    const previous = await sql<Document>`
      select id,code,refund_vnd::text as amount,input_hash as hash from sales_pos_returns
      where created_by = ${actorId} and request_id = ${input.requestId}
    `.execute(trx);
    if (previous.rows[0]) return replay(previous.rows[0], digest);

    const sources = await sql<OriginalInvoice>`
      select i.id,i.warehouse_id,i.cash_account_id from sales_pos_invoices i where i.id = ${input.invoiceId}
        and not exists(select 1 from sales_pos_tenders t where t.invoice_id=i.id)
        and (i.total_vnd = 0 or exists (
          select 1 from cashbook_cash_entries c where c.invoice_id=i.id and c.account_id=i.cash_account_id
            and c.amount_vnd=i.total_vnd
        )) for update of i
    `.execute(trx);
    const invoice = sources.rows[0];
    if (!invoice) throw new Problem(404, 'POS_INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn tại quầy.');
    const originals = await sql<Original>`
      select l.id,l.product_id,l.quantity,l.unit_factor,l.unit_price_vnd::text,coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)::text as net_vnd,
        coalesce((select sum(rl.quantity) from sales_pos_return_lines rl where rl.invoice_line_id=l.id),0)::text as prior,m.id as movement_id
      from sales_pos_invoice_lines l join stock_movements m on m.document_id=l.invoice_id and m.line_id=l.id
        and m.kind='POS_SALE' and m.document_type='POS_INVOICE' and m.product_id=l.product_id
        and m.warehouse_id=${invoice.warehouse_id} and m.delta=-l.quantity_base
      where l.invoice_id=${invoice.id}
        and l.id = any(${ordered.map(line => line.invoiceLineId)}::uuid[])
    `.execute(trx);
    if (originals.rows.length !== ordered.length) throw new Problem(422, 'POS_RETURN_LINE_INVALID', 'Dòng trả không thuộc hóa đơn gốc.');
    const byId = new Map(originals.rows.map(row => [row.id, row]));
    let refund = 0n;
    const lines = ordered.map(line => {
      const original = byId.get(line.invoiceLineId)!;
      if (line.quantity > original.quantity) {
        throw new Problem(409, 'POS_RETURN_EXCEEDS_SALE', 'Số lượng trả vượt lượng bán.');
      }
      const netVnd=salesRefundForQuantity({quantity:original.quantity,netVnd:original.net_vnd},Number(original.prior),line.quantity);
      refund += BigInt(netVnd);
      return { ...line, lineId: randomUUID(), productId: original.product_id, sourceMovementId: original.movement_id,
        quantityBase: line.quantity * original.unit_factor,netVnd };
    });
    exactCash(refund, input.refundedCashVnd);
    const accountId = await lockPosCashAccount(trx, invoice.warehouse_id, invoice.cash_account_id);
    const id = randomUUID();
    const code = await nextDocumentCode(trx, 'TH');
    await postStock(trx, { kind: 'SALES_RETURN', warehouseId: invoice.warehouse_id, documentId: id }, lines);
    const at = new Date();
    await sql`
      insert into sales_pos_returns (id, invoice_id, created_by, request_id, input_hash, reason, code, refund_vnd, completed_at)
      values (${id}, ${invoice.id}, ${actorId}, ${input.requestId}, ${digest}, ${input.reason}, ${code}, ${refund.toString()}, ${at})
    `.execute(trx);
    await sql`
      insert into sales_pos_return_lines(id,return_id,invoice_line_id,quantity,quantity_base,source_movement_id,net_vnd)
      select x.id,${id},x.invoice_line_id,x.quantity,x.quantity_base,x.source_movement_id,x.net_vnd
      from jsonb_to_recordset(${JSON.stringify(lines.map(line => ({ id: line.lineId, invoice_line_id: line.invoiceLineId,
        quantity: line.quantity, quantity_base: line.quantityBase, source_movement_id: line.sourceMovementId,net_vnd:line.netVnd })))}::jsonb)
      as x(id uuid, invoice_line_id uuid, quantity int, quantity_base int, source_movement_id uuid,net_vnd numeric)
    `.execute(trx);
    const cash = await postPosCash(trx, actorId, accountId, { kind: 'RETURN', id }, refund, at);
    await trx.insertInto('audit_logs').values({ actor_id: actorId, action: 'pos.local_return_completed', entity_id: id,
      details: JSON.stringify({ code, cash, invoiceId: invoice.id, lineCount: lines.length }) }).execute();
    return { id, code, amount: refund.toString() };
  });
}
