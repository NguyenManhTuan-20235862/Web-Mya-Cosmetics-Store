import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {renderTableExport,exportLimit,type ExportCell} from '../common-export/table-export.js';
import {bookingFilters,bookingPredicate,bookingStar,type BookingAccess} from './booking-search.js';

const format=z.enum(['xlsx','csv']);
export const bookingExportInput=z.discriminatedUnion('scope',[
  z.strictObject({scope:z.literal('selected'),format,filters:bookingFilters,ids:z.array(z.uuid().toLowerCase()).min(1).max(5000).refine(ids=>new Set(ids).size===ids.length)}),
  z.strictObject({scope:z.literal('filtered'),format,filters:bookingFilters}),
]);

type Row={code:string;status:string;createdAt:Date;creator:string;sellerName:string|null;note:string;totalVnd:string;
  customerCode:string|null;customerName:string|null;starred:boolean;paidVnd?:string;paymentMethods?:string[]};
const statusName:Record<string,string>={DRAFT:'Phiếu tạm',OPEN:'Đang xử lý',COMPLETED:'Hoàn thành',CANCELLED:'Đã hủy',MERGED:'Đã gộp',FINISHED:'Đã kết thúc'};
const methodName:Record<string,string>={CASH:'Tiền mặt',BANK:'Chuyển khoản'};

export async function exportBookings(db:Kysely<Schema>,actorId:string,canViewOthers:boolean,access:BookingAccess,input:z.infer<typeof bookingExportInput>){
  const where=bookingPredicate(actorId,canViewOthers,access,input.filters);
  const rows=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    // Recursive receipt lineage is exact without costly JIT compilation for this read-only projection.
    await sql`set local jit=off`.execute(trx);
    const {rows}=await sql<Row>`
      with visible as materialized(
        select b.id,b.code,b.status,b.booked_at,b.created_by,b.seller_name,b.note,
          ${bookingStar(actorId)} as starred,
          case when ${access.canViewCustomer??false} then b.customer_snapshot->>'code' end as customer_code,
          case when ${access.canViewCustomer??false} then b.customer_snapshot->>'name' end as customer_name
        from bookings b where ${where}
          ${input.scope==='selected'?sql`and b.id=any(${input.ids}::uuid[])`:sql``}
        order by b.booked_at desc,b.id desc limit ${exportLimit+1}
      )
      select b.code,b.status,b.booked_at as "createdAt",u.display_name as creator,b.seller_name as "sellerName",b.note,b.starred,
        b.customer_code as "customerCode",b.customer_name as "customerName",
        coalesce(sum(coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)),0)::text as "totalVnd"
        ${access.canViewPayment?sql`,(select coalesce(sum(e.amount_vnd),0)::text from cashbook_cash_entries e
          where e.booking_id in(select id from booking_source_ids(b.id)) and booking_effective_id(e.booking_id)=b.id and e.entry_kind in ('DEPOSIT','DEPOSIT_REFUND')) as "paidVnd",
          array(select distinct a.kind from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
            where e.booking_id in(select id from booking_source_ids(b.id)) and booking_effective_id(e.booking_id)=b.id and e.entry_kind='DEPOSIT' and e.amount_vnd>0 order by a.kind) as "paymentMethods"`:sql``}
      from visible b join booking_lines l on l.booking_id=b.id join users u on u.id=b.created_by
      group by b.id,b.code,b.status,b.booked_at,u.display_name,b.seller_name,b.note,b.starred,b.customer_code,b.customer_name
      order by b.booked_at desc,b.id desc
    `.execute(trx);
    if(rows.length>exportLimit)throw new Problem(422,'EXPORT_LIMIT','Tối đa 50.000 dòng.');
    if(input.scope==='selected'&&rows.length!==input.ids.length)throw new Problem(409,'BOOKING_SELECTION_CHANGED','Danh sách phiếu đã thay đổi hoặc không thuộc phạm vi xuất.');
    return rows;
  });
  const headers=['Mã đặt hàng','Ngày đặt','Trạng thái','Người tạo','Người bán','Ghi chú','Tổng tiền VND','Đánh dấu'];
  const items:ExportCell[][]=rows.map(r=>[r.code,r.createdAt,statusName[r.status]??r.status,r.creator,r.sellerName,r.note,r.totalVnd,r.starred?'Có':'Không']);
  const textColumns=[0], decimalAmountColumns=[6];
  if(access.canViewCustomer){
    textColumns.push(headers.length);headers.push('Mã khách hàng','Tên khách hàng');
    rows.forEach((r,i)=>items[i]!.push(r.customerCode,r.customerName));
  }
  if(access.canViewPayment){
    decimalAmountColumns.push(headers.length);headers.push('Tiền cọc thực nhận VND','Phương thức thanh toán');
    rows.forEach((r,i)=>items[i]!.push(r.paidVnd??null,r.paymentMethods?.map(m=>methodName[m]??m).join(', ')??null));
  }
  const file=await renderTableExport(input.format,headers,items,'Đặt hàng',{textColumns,decimalAmountColumns,numericCsv:true});
  await db.insertInto('audit_logs').values({actor_id:actorId,entity_id:actorId,action:'booking.export',
    details:JSON.stringify({scope:input.scope,count:rows.length,format:input.format})}).execute();
  return {...file,name:'DatHang.'+input.format};
}
