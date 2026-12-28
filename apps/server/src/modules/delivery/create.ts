import {convertBookingPricing,type BookingSourceLine} from '../booking/booking-pricing.js';
import {saveMetadata} from '../document-metadata-store/store.js';
import {resolveSeller,bookingSeller} from '../document-seller/seller.js';
import {invoicePaymentsInput,paymentTotal,prepareInvoicePayments,postInvoicePayments} from './invoice-payments.js';
import {allocateDeliveryDeposits,appliedBookingDeposits,availableDepositAmount,bookingDeposits} from '../cashbook/booking-deposits.js';
import {type SalesPricingSnapshot} from '../../platform/sales-pricing.js';
import {priceSalesDocument,salesDiscountInput} from '../../platform/sales-pricing.js';
import {createHash,randomUUID} from 'node:crypto';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {priceAndLock,checkoutLine,distinctSaleLines,invoiceLineNote} from '../sales/pos-source.js';
import {currentPriceList} from '../sales/pos-picker.js';
import {lockActiveCustomer} from '../booking/booking-customer.js';
import {provinceCodeInput,wardCodeInput,wardBelongsTo} from '../administrative-areas/catalog.js';

export const uuid=z.uuid().toLowerCase();
export const vnd=z.string().regex(/^(0|[1-9][0-9]{0,17})$/u);
export const textValue=(max:number)=>z.string().trim().min(1).max(max).refine(value=>!/[\p{Cc}\p{Cs}]/u.test(value));
export const version=z.number().int().min(1).max(2147483646);
export const confirmation=z.literal(true);
export const deliveryInput=z.strictObject({requestId:uuid,warehouseId:uuid,customerId:uuid.optional(),sellerId:uuid.optional(),priceListId:uuid.optional(),requireListPrice:z.literal(true).optional(),note:invoiceLineNote.optional(),
  recipient:textValue(120),phone:z.string().trim().regex(/^\+?[0-9]{7,15}$/u),address:textValue(400),provinceCode:provinceCodeInput.optional(),wardCode:wardCodeInput.optional(),
  expectedAt:z.iso.datetime({offset:true}).optional(),shippingVnd:vnd,expectedTotalVnd:vnd,confirmed:confirmation,
  payments:invoicePaymentsInput.optional(),confirmedReceived:confirmation.optional(),bookingId:uuid.optional(),expectedBookingVersion:version.optional(),finishReason:textValue(500).optional(),documentDiscount:salesDiscountInput.optional(),lines:z.array(checkoutLine.extend({bookingLineId:uuid.optional()})).min(1).max(100).refine(distinctSaleLines)})
  .refine(i=>!i.requireListPrice||!!i.priceListId&&!i.bookingId)
  .refine(i=>i.bookingId?i.lines.every(l=>l.overrideUnitPriceVnd===undefined):i.lines.every(l=>l.bookingLineId===undefined))
  .refine(i=>(i.customerId||i.bookingId)&&(!i.bookingId||!i.sellerId)&&Boolean(i.bookingId)===Boolean(i.expectedBookingVersion)&&Boolean(i.payments)===Boolean(i.confirmedReceived))
  .refine(i=>i.provinceCode===undefined&&i.wardCode===undefined||Boolean(i.provinceCode&&i.wardCode&&wardBelongsTo(i.wardCode,i.provinceCode)),{path:['wardCode'],message:'Khu vực nhận hàng không hợp lệ'});
export const settingsInput=z.strictObject({expectedVersion:version,defaultDelivery:z.boolean()});
const conflict=()=>new Problem(409,'DELIVERY_REPLAY_MISMATCH','Mã yêu cầu đã ghi nội dung khác.');
export const digest=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
export async function requestLock(trx:Transaction<Schema>,namespace:string,actorId:string,requestId:string) {
  await sql`select pg_advisory_xact_lock(hashtextextended(${'delivery:'+namespace+':'+actorId+':'+requestId},0))`.execute(trx);
}
export async function deliverySettings(db:Kysely<Schema>) {
  return (await sql<{defaultDelivery:boolean;version:number}>`select default_delivery as "defaultDelivery",version
    from delivery_settings where id`.execute(db)).rows[0]!;
}
export async function updateDeliverySettings(db:Kysely<Schema>,actorId:string,input:z.infer<typeof settingsInput>) {
  return db.transaction().execute(async trx=>{
    const {rows:[before]}=await sql<{defaultDelivery:boolean;version:number}>`select
      default_delivery as "defaultDelivery",version from delivery_settings where id for update`.execute(trx);
    if(!before||before.version!==input.expectedVersion)throw new Problem(409,'DELIVERY_SETTINGS_CHANGED','Thiết lập đã thay đổi. Hãy tải lại.');
    const {rows:[saved]}=await sql<{defaultDelivery:boolean;version:number}>`update delivery_settings set
      default_delivery=${input.defaultDelivery},version=version+1 where id and version=${input.expectedVersion}
      returning default_delivery as "defaultDelivery", version`.execute(trx);
    if(!saved) throw new Problem(409,'DELIVERY_SETTINGS_CHANGED','Thiết lập đã thay đổi. Hãy tải lại.');
    await trx.insertInto('audit_logs').values({actor_id:actorId,action:'delivery.settings_updated',entity_id:'00000000-0000-4000-8000-000000000056',
      details:JSON.stringify({defaultDelivery:saved.defaultDelivery,version:saved.version,before,after:saved})}).execute();
    return saved;
  });
}
export async function createDeliveryInvoice(db:Kysely<Schema>,actorId:string,input:z.infer<typeof deliveryInput>,bookingOwner?:string) {
  const discounted=!!input.documentDiscount||input.lines.some(line=>line.discount);
  const lines=discounted?input.lines:[...input.lines].sort((a,b)=>(a.productId+'/'+a.unitId).localeCompare(b.productId+'/'+b.unitId));
  let expectedAt=input.expectedAt?new Date(input.expectedAt):null;
  const payments=[...(input.payments??[])].sort((a,b)=>a.accountId.localeCompare(b.accountId));
  const hash=digest([input.warehouseId,input.customerId,input.priceListId??null,input.recipient,input.phone,input.address,
    expectedAt,input.shippingVnd,input.expectedTotalVnd,lines,...(discounted?[input.documentDiscount??null]:[]),...(input.bookingId?[input.bookingId,input.expectedBookingVersion,...(input.finishReason?[input.finishReason]:[])]:[]),...(payments.length?[payments]:[]),...(input.sellerId?[input.sellerId]:[]),...(input.provinceCode?[{provinceCode:input.provinceCode,wardCode:input.wardCode}]:[]),...(input.requireListPrice?[{requireListPrice:true}]:[]),...(input.note?[{note:input.note}]:[])]);
  return db.transaction().execute(async trx=>{
    await requestLock(trx,'create',actorId,input.requestId);
    const {rows:[existing]}=await sql<{id:string;code:string;invoiceId:string;invoiceCode:string;hash:string}>`
      select s.id,s.code,i.id as "invoiceId",i.code as "invoiceCode",i.input_hash as hash from delivery_invoices i
      join shipments s on s.invoice_id=i.id where i.created_by=${actorId} and i.request_id=${input.requestId}`.execute(trx);
    if(existing) {
      const {hash:previous,...result}=existing;
      if(previous!==hash)throw conflict();
      return result;
    }
    let bookingPricing:SalesPricingSnapshot|null=null;
    let originWalkin=false,originOrder=false;
    let provinceCode=input.provinceCode??null,wardCode=input.wardCode??null;
    let bookingLines:Parameters<typeof priceAndLock>[1]|null=null;
    let bookingSource:BookingSourceLine[]=[];let partial=false;let bookingListId:string|null=null,bookingListName:string|null=null;
    if(input.bookingId){
      const {rows:[booking]}=await sql<{status:string;version:number;customerId:string|null;origin:string|null;pricing:SalesPricingSnapshot|null;expectedAt:Date|null;priceListId:string|null;priceListName:string|null}>`
        select status,version,customer_id as "customerId",origin_order_code as origin,pricing_snapshot as pricing,expected_at as "expectedAt",price_list_id as "priceListId",price_list_name as "priceListName"
        from bookings where id=${input.bookingId} and (${bookingOwner??null}::uuid is null or created_by=${bookingOwner??null}) for update`.execute(trx);
      if(!booking&&bookingOwner)throw new Problem(404,'BOOKING_NOT_FOUND','Không tìm thấy phiếu đặt.');
      if(!booking||booking.status!=='OPEN'||booking.version!==input.expectedBookingVersion||booking.customerId!==(input.customerId??null)
        ||discounted||input.priceListId)throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Phiếu đặt đã thay đổi hoặc chưa hỗ trợ.');
      if(booking.origin!==null){
        const {rows:[web]}=await sql<{warehouse:string;shipping:string;total:string;receiver:{name:string;phone:string;addressLine:string;address?:{provinceCode:string;wardCode:string}}}>`select warehouse_id as warehouse,shipping_fee_vnd::text shipping,total_vnd::text total,receiver_snapshot receiver from origin_order_mappings where booking_id=${input.bookingId}`.execute(trx);
        if(!web||web.warehouse!==input.warehouseId||web.shipping!==input.shippingVnd||web.total!==input.expectedTotalVnd||web.receiver.name!==input.recipient||web.receiver.phone!==input.phone||web.receiver.addressLine!==input.address)throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Đơn website phải giữ nguyên người nhận, phí giao và kho.');
        const area=web.receiver.address;
        if(area&&wardBelongsTo(area.wardCode,area.provinceCode)){
          if(provinceCode!==null&&(provinceCode!==area.provinceCode||wardCode!==area.wardCode))throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Khu vực đơn website không được thay đổi.');
          provinceCode=area.provinceCode;wardCode=area.wardCode;
        }else if(provinceCode!==null){
          throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Đơn website thiếu dữ liệu khu vực gốc đã xác thực.');
        }
        originOrder=true;originWalkin=booking.customerId===null;
      }else if(!input.customerId)throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Cần khách hàng cụ thể.');
      const {rows}=await sql<(BookingSourceLine&{unitId:string;factor:number;sku:string;name:string;unitName:string;note?:string})>`
        select id as "bookingLineId",product_id as "productId",unit_id as "unitId",quantity,unit_factor as factor,sku_snapshot as sku,
          name_snapshot as name,unit_snapshot as "unitName",unit_price_vnd::text as "unitPriceVnd",net_vnd::text as "netVnd",line_note note
        from booking_lines where booking_id=${input.bookingId} order by position for share`.execute(trx);
      const chosen=new Map<string,typeof lines[number]>();
      for(const line of lines){const matched=rows.filter(r=>r.productId===line.productId&&r.unitId===line.unitId&&(!line.bookingLineId||r.bookingLineId===line.bookingLineId));
        if(matched.length!==1||chosen.has(matched[0]!.bookingLineId)||line.expectedFactor!==matched[0]!.factor||line.quantity>matched[0]!.quantity||line.expectedUnitPriceVnd!==matched[0]!.unitPriceVnd)throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Dòng hàng phiếu đặt đã thay đổi.');chosen.set(matched[0]!.bookingLineId,line);}
      partial=rows.some(r=>chosen.get(r.bookingLineId)?.quantity!==r.quantity);
      if(partial&&(originOrder||!input.finishReason))throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Đơn website phải giao đủ; giao thiếu phiếu thủ công cần lý do kết thúc.');
      bookingSource=rows;bookingLines=rows.flatMap(r=>{const selected=chosen.get(r.bookingLineId);return selected?[{...r,quantity:selected.quantity,note:selected.note??r.note}]:[];});bookingPricing=booking.pricing;
      bookingListId=booking.priceListId;bookingListName=booking.priceListName;if(!expectedAt)expectedAt=booking.expectedAt;
    }
    if(!input.customerId&&!originWalkin)throw new Problem(422,'DELIVERY_CUSTOMER_REQUIRED','Cần khách hàng cụ thể.');
    const customer=input.customerId?await lockActiveCustomer(trx,input.customerId,false):{id:null,code:'WALK_IN',name:'Khách lẻ'};
    const list=input.priceListId?await currentPriceList(trx,input.priceListId,true):null;
    const priced=await priceAndLock(trx,bookingLines??lines.map(({bookingLineId:source,...line})=>{void source;return line;}),input.warehouseId,list?.id,input.requireListPrice);
    const requested=new Map<string,bigint>();
    for(const l of priced) requested.set(l.productId,(requested.get(l.productId)??0n)+BigInt(l.quantityBase));
    const balances=await trx.selectFrom('stock_balances').select(['product_id','on_hand']).where('warehouse_id','=',input.warehouseId)
      .where('product_id','in',[...requested.keys()]).orderBy('product_id').forShare().execute();
    const stock=new Map(balances.map(r=>[r.product_id,BigInt(r.on_hand)]));
    if([...requested].some(([key,val])=>val>(stock.get(key)??0n))) {
      throw new Problem(409,'DELIVERY_STOCK_SHORT','Tồn hiện tại không đủ để lập hóa đơn giao hàng.');
    }
    const pricing=bookingLines?convertBookingPricing(priced.map(l=>({lineId:l.lineId,quantity:l.quantity,source:bookingSource.find(r=>r.bookingLineId===l.bookingLineId)!})),bookingPricing,partial)
      :priceSalesDocument(priced.map((line,index)=>({lineId:line.lineId,unitPriceVnd:line.unitPriceVnd,quantity:line.quantity,discount:lines[index]!.discount})),input.documentDiscount);
    const goods=BigInt(pricing.payableVnd),total=goods+BigInt(input.shippingVnd);
    const allDeposits=input.bookingId?await bookingDeposits(trx,input.bookingId):[],held=availableDepositAmount(allDeposits);
    if(held<0n||(!partial&&held>goods))throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Tiền hàng hoặc tiền cọc đã thay đổi.');
    const deposit=held<goods?held:goods,deposits=appliedBookingDeposits(allDeposits,deposit);
    const prepaid=paymentTotal(payments);
    if(prepaid+deposit>total)throw new Problem(422,'DELIVERY_PREPAYMENT_EXCESS','Tiền đã nhận vượt tổng tiền còn phải trả.');
    if(String(total)!==input.expectedTotalVnd)throw new Problem(409,'DELIVERY_TOTAL_CHANGED','Tổng tiền đã thay đổi.');
    const accounts=await prepareInvoicePayments(trx,input.warehouseId,payments);
    const invoiceId=randomUUID(),id=randomUUID(),at=new Date();
    const booked=input.bookingId?await bookingSeller(trx,input.bookingId):null;
    // Đơn website không có người bán, nên ghi người lập hóa đơn; Admin sửa được sau.
    const seller=booked&&(booked.name!==null||!originOrder)?booked:await resolveSeller(trx,actorId,input.sellerId);
    const invoiceCode=await nextDocumentCode(trx,'HD'),code=await nextDocumentCode(trx,'VD');
    await sql`insert into delivery_invoices(id,code,warehouse_id,customer_id,customer_code,customer_name,created_by,
      request_id,input_hash,created_at,goods_vnd,shipping_vnd,total_vnd,cod_vnd,status,pricing_snapshot,booking_id,deposit_vnd,prepaid_vnd,seller_employee_id,seller_user_id,seller_name,price_list_id,price_list_name)
      values(${invoiceId},${invoiceCode},${input.warehouseId},${customer.id},${customer.code},${customer.name},${actorId},
        ${input.requestId},${hash},${at},${String(goods)},${input.shippingVnd},${String(total)},${String(total-deposit-prepaid)},'PROCESSING',${JSON.stringify(pricing)}::jsonb,${input.bookingId??null},${String(deposit)},${String(prepaid)},${seller.employeeId},${seller.userId},${seller.name},${bookingLines?bookingListId:list?.id??null},${bookingLines?bookingListName??'Bảng giá chung':list?.name??'Bảng giá chung'})`.execute(trx);
    if(input.note)await saveMetadata(trx,'INVOICE',invoiceId,input.note);
    await sql`insert into shipments(id,invoice_id,code,state,recipient,phone,address,created_at,expected_at,recipient_province_code,recipient_ward_code)
      values(${id},${invoiceId},${code},'PENDING',${input.recipient},${input.phone},${input.address},${at},${expectedAt},${provinceCode},${wardCode})`.execute(trx);
    for(const l of priced) {
      await sql`insert into delivery_invoice_lines(id,invoice_id,product_id,unit_id,sku,name,unit_name,factor,quantity,quantity_base,unit_price_vnd,net_vnd,line_note,original_unit_price_vnd,booking_line_id)
        values(${l.lineId},${invoiceId},${l.productId},${l.unitId},${l.sku},${l.name},${l.unitName},${l.factor},${l.quantity},${l.quantityBase},${l.unitPriceVnd},${pricing.lines.find(row=>row.lineId===l.lineId)!.netVnd},${l.lineNote},${l.originalUnitPriceVnd},${l.bookingLineId})`.execute(trx);
      await trx.updateTable('product_units').set({used:true}).where('product_id','=',l.productId).where('unit_id','=',l.unitId).execute();
    }
    const overrides=priced.filter(l=>l.originalUnitPriceVnd!==null).map(l=>({lineId:l.lineId,productId:l.productId,originalUnitPriceVnd:l.originalUnitPriceVnd,overrideUnitPriceVnd:l.unitPriceVnd}));
    if(overrides.length)await trx.insertInto('audit_logs').values({actor_id:actorId,action:'delivery.price_override',entity_id:invoiceId,details:JSON.stringify({overrides})}).execute();
    if(input.bookingId){
      await allocateDeliveryDeposits(trx,actorId,input.bookingId,invoiceId,at,deposits);
      await sql`update bookings set status='COMPLETED',completed_delivery_invoice_id=${invoiceId},finished_at=${partial?at:null},finished_by=${partial?actorId:null},finish_reason=${partial?input.finishReason:null},version=version+1 where id=${input.bookingId}`.execute(trx);
      await trx.insertInto('audit_logs').values({actor_id:actorId,entity_id:input.bookingId,action:'booking.delivery_completed',details:JSON.stringify({invoiceId,depositVnd:String(deposit),partial,finishReason:partial?input.finishReason:null,pendingDepositVnd:String(held-deposit)})}).execute();
    }
    const prepaidVouchers=await postInvoicePayments(trx,actorId,invoiceId,at,payments,accounts);
    await sql`insert into shipment_events(shipment_id,actor_id,request_id,input_hash,version,to_state,at)
      values(${id},${actorId},${input.requestId},${hash},1,'PENDING',${at})`.execute(trx);
    await trx.insertInto('audit_logs').values({actor_id:actorId,entity_id:id,action:'delivery.invoice_created',
      details:JSON.stringify({invoiceId,invoiceCode,code,totalVnd:String(total),prepaidVnd:String(prepaid),prepaidVouchers})}).execute();
    return {id,code,invoiceId,invoiceCode};
  });
}
