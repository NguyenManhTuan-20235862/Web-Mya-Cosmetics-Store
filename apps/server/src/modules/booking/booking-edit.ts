import {priceSalesDocument,salesDiscountInput,type SalesPricingSnapshot} from '../../platform/sales-pricing.js';
import { availableDepositAmount, bookingDeposits } from '../cashbook/booking-deposits.js';
import { createHash } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { bookingCustomerHistory,bookingCustomerSnapshot,requireCustomerAccess,type CustomerAccess,type CustomerSnapshot } from './booking-customer.js';

export const bookingEditInput = z.strictObject({
  requestId: z.uuid().toLowerCase(),
  expectedVersion: z.int().min(1).max(2_147_483_646),
  note: z.string().trim().max(500), documentDiscount:salesDiscountInput.optional(),
  customerId:z.uuid().toLowerCase().nullable().optional(),shippingAddressId:z.uuid().toLowerCase().optional(),
  lines: z.array(z.strictObject({ productId: z.uuid().toLowerCase(), quantity: z.int().min(1).max(1_000_000),discount:salesDiscountInput.optional() }))
    .min(1).max(100).refine(lines => new Set(lines.map(line => line.productId)).size === lines.length),
}).refine(input=>!input.shippingAddressId||typeof input.customerId==='string','Chọn khách hàng trước khi chọn địa chỉ.');
type Input = z.infer<typeof bookingEditInput>;
type State = 'DRAFT' | 'OPEN' | 'CANCELLED' | 'COMPLETED';
type Row = { code: string; status: State; version: number; origin_order_code: string | null; note: string; created_by: string;
  customer_id: string | null;customer_snapshot:CustomerSnapshot|null;completed_invoice_id:string|null;completed_delivery_invoice_id:string|null; pricing_snapshot:SalesPricingSnapshot|null; shipping: boolean | null };

export async function editBooking(db: Kysely<Schema>, actorId: string, id: string, input: Input,
  access: CustomerAccess & { admin: boolean; viewOthers: boolean }) {
  return db.transaction().execute(async trx => {
    const { rows: [booking] } = await sql<Row>`select code,status,version,origin_order_code,note,created_by,customer_id,customer_snapshot,completed_invoice_id,completed_delivery_invoice_id,pricing_snapshot,
      customer_snapshot ? 'shippingAddress' as shipping from bookings where id=${id} for update`.execute(trx);
    if (!booking || (booking.created_by !== actorId && !access.viewOthers)) {
      throw new Problem(404, 'BOOKING_NOT_FOUND', 'Không tìm thấy phiếu đặt.');
    }
    if (booking.created_by !== actorId && !access.admin) throw new Problem(403, 'FORBIDDEN', 'Bạn chỉ được sửa phiếu do mình tạo.');
    if (booking.customer_id) requireCustomerAccess(access, Boolean(booking.shipping));
    if(input.customerId!==undefined)requireCustomerAccess(access,Boolean(input.shippingAddressId));
    const checksum = createHash('sha256').update(JSON.stringify({ ...input,
      lines: [...input.lines].sort((a, b) => a.productId.localeCompare(b.productId)),
    })).digest('hex');
    const { rows: [previous] } = await sql<{ input_hash: string; result_version: number; result_status: State }>`
      select input_hash,result_version,result_status from booking_edits where booking_id=${id} and actor_id=${actorId} and request_id=${input.requestId}`.execute(trx);
    if (previous) {
      if (previous.input_hash !== checksum) throw new Problem(409, 'BOOKING_REQUEST_CONFLICT', 'Mã gửi đã dùng cho dữ liệu khác.');
      return { id, code: booking.code, version: previous.result_version, status: previous.result_status };
    }
    if (booking.status !== 'DRAFT' && booking.status !== 'OPEN') throw new Problem(409, 'BOOKING_NOT_EDITABLE', 'Phiếu không còn sửa được.');
    if (booking.origin_order_code !== null) throw new Problem(409, 'BOOKING_ORIGIN_NOT_SUPPORTED', 'Chưa hỗ trợ sửa đơn website.');
    if (booking.version !== input.expectedVersion) throw new Problem(409, 'BOOKING_VERSION_CONFLICT', 'Phiếu đã thay đổi. Hãy tải lại trước khi sửa.');
    const customerChanged=input.customerId!==undefined&&(input.customerId!==booking.customer_id
      ||input.shippingAddressId!==booking.customer_snapshot?.shippingAddress?.id);
    let customer=booking.customer_snapshot;
    if(customerChanged){
      const {rows:[history]}=await sql<{hasHistory:boolean}>`select (${bookingCustomerHistory(sql`${id}::uuid`)}) as "hasHistory"`.execute(trx);
      if(booking.completed_invoice_id||booking.completed_delivery_invoice_id||history!.hasHistory)
        throw new Problem(409,'BOOKING_CUSTOMER_LOCKED','Phiếu đã từng nhận cọc hoặc lập hóa đơn, không thể đổi khách.');
      customer=input.customerId?await bookingCustomerSnapshot(trx,input.customerId,input.shippingAddressId):null;
    }
    const { rows: before } = await sql<{ product_id: string; quantity: number; unit_factor: number;unit_price_vnd:string }>`
      select product_id,quantity,unit_factor,unit_price_vnd::text from booking_lines where booking_id=${id} order by position`.execute(trx);
    const quantities = new Map(input.lines.map(line => [line.productId, line.quantity]));
    if (before.length !== quantities.size || before.some(line => !quantities.has(line.product_id))) {
      throw new Problem(422, 'BOOKING_LINES_CHANGED', 'Hiện chỉ sửa số lượng các dòng hàng đã có.');
    }
    const changes = before.filter(line => quantities.get(line.product_id) !== line.quantity);
    const discounts=new Map(input.lines.map(line=>[line.productId,line.discount]));
    const pricing=priceSalesDocument(before.map(line=>({lineId:line.product_id,quantity:quantities.get(line.product_id)!,unitPriceVnd:line.unit_price_vnd,discount:discounts.get(line.product_id)??booking.pricing_snapshot?.lines.find(row=>row.lineId===line.product_id)?.discount})),input.documentDiscount??booking.pricing_snapshot?.documentDiscount);
    const priceChanged=pricing.payableVnd!==(booking.pricing_snapshot?.payableVnd??String(before.reduce((sum,line)=>sum+BigInt(line.quantity)*BigInt(line.unit_price_vnd),0n)));
    const changedRule=(a:{kind:string;value:string},b:{kind:string;value:string}|undefined)=>a.kind!==(b?.kind??'AMOUNT')||a.value!==(b?.value??'0');
    const rulesChanged=Boolean(input.documentDiscount&&changedRule(input.documentDiscount,booking.pricing_snapshot?.documentDiscount))
      ||input.lines.some(line=>line.discount&&changedRule(line.discount,booking.pricing_snapshot?.lines.find(row=>row.lineId===line.productId)?.discount));
    if (changes.length||priceChanged||rulesChanged) {
      const held=availableDepositAmount(await bookingDeposits(trx,id));
      if (held>0n && (!access.admin||BigInt(pricing.payableVnd)<held)) {
        throw new Problem(409,'BOOKING_HAS_DEPOSIT','Hoàn tiền cọc trước khi sửa số lượng hoặc giảm giá của phiếu.');
      }
      // Admin may edit a still-open booking above its posted deposit. The
      // booking row lock also serializes deposit receipts/refunds, so the
      // already-held amount cannot change before the new price is saved.
    }
    for (const line of changes) {
      const quantity = quantities.get(line.product_id)!;
      if (quantity > Math.floor(2_147_483_647 / line.unit_factor)) throw new Problem(422, 'QUANTITY_OVERFLOW', 'Số lượng quy đổi vượt giới hạn.');
      await sql`update booking_lines set quantity=${quantity} where booking_id=${id} and product_id=${line.product_id}`.execute(trx);
    }
    for(const line of pricing.lines)await sql`update booking_lines set net_vnd=${line.netVnd} where booking_id=${id} and product_id=${line.lineId}`.execute(trx);
    const version = booking.version + 1;
    await sql`update bookings set note=${input.note},version=${version},pricing_snapshot=${JSON.stringify(pricing)}::jsonb
      ${customerChanged?sql`,customer_id=${input.customerId},customer_snapshot=${customer?JSON.stringify(customer):null}::jsonb`:sql``} where id=${id}`.execute(trx);
    await sql`insert into booking_edits values (${id},${actorId},${input.requestId},${checksum},${version},${booking.status})`.execute(trx);
    await trx.insertInto('audit_logs').values({ actor_id: actorId, action: 'booking.edit', entity_id: id,
      details: JSON.stringify({ previousVersion: booking.version, version, noteChanged: input.note !== booking.note,...(customerChanged&&{customerBefore:booking.customer_id,customerAfter:input.customerId,addressBefore:booking.customer_snapshot?.shippingAddress?.id??null,addressAfter:customer?.shippingAddress?.id??null}), pricingBefore:booking.pricing_snapshot,pricingAfter:pricing,
        lines: changes.map(line => ({ productId: line.product_id, before: line.quantity, after: quantities.get(line.product_id) })) }) }).execute();
    return { id, code: booking.code, version, status: booking.status };
  });
}
