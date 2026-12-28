import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { auditCash, cashId, cashOperation, cashReason, cashVersion, nonzeroVnd, type CashTrx } from './operations.js';
import { assertCanSpend, lockCashFunds, type Fund } from './workflow.js';

const base = {requestId:cashId,expectedVersion:cashVersion,confirmed:z.literal(true),note:cashReason};
export const receiveDepositInput=z.strictObject({...base,accountId:cashId,amountVnd:nonzeroVnd});
export const refundDepositInput=z.strictObject({...base,amountVnd:nonzeroVnd});
export const cancelDepositInput=z.strictObject({...base,disposition:z.enum(['refund','keep'])});
export type Deposit = {id:string;originalBookingId:string;code:string;accountId:string;accountName:string;amountVnd:string;availableVnd:string};

export async function bookingDeposits(db: Kysely<Schema>, bookingId:string) {
  const {rows}=await sql<Deposit>`select e.id,e.code,e.booking_id as "originalBookingId",e.account_id as "accountId",e.account_name_snapshot as "accountName",
    e.amount_vnd::text as "amountVnd",(e.amount_vnd+coalesce((select sum(r.amount_vnd) from cashbook_cash_entries r
      where r.refunds_id=e.id),0)-coalesce(c.amount_vnd,0)-coalesce(a.amount_vnd,0))::text as "availableVnd"
    from cashbook_cash_entries e left join cashbook_deposit_allocations c on c.receipt_id=e.id
    left join cashbook_delivery_deposit_allocations a on a.receipt_id=e.id and a.released_at is null
    where e.booking_id in(select id from booking_source_ids(${bookingId})) and booking_effective_id(e.booking_id)=${bookingId} and e.entry_kind='DEPOSIT' order by e.posted_at,e.id`.execute(db);
  return rows;
}
export const availableDepositAmount = (rows: Deposit[]) => rows.reduce((sum,r)=>sum+BigInt(r.availableVnd),0n);

export async function bookingDepositInfo(db: Kysely<Schema>, bookingId:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx => {
    const {rows:[booking]}=await sql<{version:number;status:string;allowed:boolean}>`select version,status,
      origin_order_code is null as allowed
      from bookings where id=${bookingId}`.execute(trx);
    if(!booking)throw new Problem(404,'BOOKING_NOT_FOUND','Không tìm thấy phiếu đặt.');
    const rows=await bookingDeposits(trx,bookingId);
    const {rows:funds}=await sql<{id:string;name:string}>`
      select a.id,a.name from cashbook_cash_accounts a join warehouses w on w.id=a.warehouse_id
      where a.kind='CASH' and a.active and w.active order by a.name,a.id`.execute(trx);
    // History is a read-only projection of the ledger. Refunds are separate posted
    // entries, not an edit of the original deposit or the available balance.
    const {rows:history}=await sql<{id:string;code:string;accountName:string;amountVnd:string;postedAt:Date;
      creatorName:string;method:'CASH'|'BANK';status:'POSTED'|'CANCELLED';kind:'DEPOSIT'|'DEPOSIT_REFUND'}>`
      select e.id,e.code,e.account_name_snapshot as "accountName",e.amount_vnd::text as "amountVnd",
        e.posted_at as "postedAt",u.display_name as "creatorName",a.kind as method,e.entry_kind as kind,
        case when exists(select 1 from cashbook_cash_entries reversal where reversal.reverses_id=e.id)
          then 'CANCELLED' else 'POSTED' end as status
      from cashbook_cash_entries e join users u on u.id=e.created_by
        join cashbook_cash_accounts a on a.id=e.account_id
      where e.booking_id in(select id from booking_source_ids(${bookingId})) and booking_effective_id(e.booking_id)=${bookingId} and e.entry_kind in ('DEPOSIT','DEPOSIT_REFUND')
      order by e.posted_at,e.id`.execute(trx);
    return {version:booking.version,canPost:booking.allowed&&booking.status==='OPEN',canRefund:booking.allowed&&['OPEN','COMPLETED','FINISHED'].includes(booking.status)&&availableDepositAmount(rows)>0n,
      availableVnd:availableDepositAmount(rows).toString(),receipts:rows,funds,
      history:history.map(row=>({...row,postedAt:row.postedAt.toISOString()}))};
  });
}
async function lockBooking(trx:CashTrx,id:string,version:number,allowClosed=false) {
  const {rows:[row]}=await sql<{status:string;version:number;allowed:boolean;customerId:string|null}>`select status,version,
    origin_order_code is null as allowed,
    customer_id as "customerId" from bookings where id=${id} for update`.execute(trx);
  if(!row)throw new Problem(404,'BOOKING_NOT_FOUND','Không tìm thấy phiếu đặt.');
  if(row.version!==version)throw new Problem(409,'BOOKING_VERSION_CONFLICT','Phiếu đã thay đổi. Hãy tải lại.');
  if((row.status!=='OPEN'&&!(allowClosed&&['COMPLETED','FINISHED'].includes(row.status)))||!row.allowed)throw new Problem(409,'BOOKING_DEPOSIT_SCOPE','Chỉ phiếu thủ công đang mở mới nhận được cọc.');
  return row;
}
async function amountDue(trx:CashTrx,id:string) {
  const {rows:[r]}=await sql<{total:string}>`select coalesce(sum(coalesce(net_vnd,quantity::numeric * unit_price_vnd)),0)::text as total
    from booking_lines where booking_id=${id}`.execute(trx);
  return BigInt(r!.total);
}
async function postDeposit(trx:CashTrx,actor:string,bookingId:string,fund:Fund,amount:bigint,
  note:string,at:Date,refundsId?:string) {
  const code=await nextDocumentCode(trx,amount>0n?'PT':'PC');
  const {rows:[r]}=await sql<{id:string}>`insert into cashbook_cash_entries
    (account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,booking_id,refunds_id)
    values (${fund.id},${code},${amount.toString()},${actor},${at},${refundsId?'DEPOSIT_REFUND':'DEPOSIT'},
      ${fund.name},${note},${bookingId},${refundsId??null}) returning id`.execute(trx);
  return {id:r!.id,code,accountId:fund.id,amountVnd:amount.toString()};
}

export function receiveBookingDeposit(db:Kysely<Schema>,actor:string,bookingId:string,input:z.infer<typeof receiveDepositInput>) {
  return cashOperation(db,actor,'booking.deposit',input.requestId,{bookingId,...input},async trx=>{
    const booking=await lockBooking(trx,bookingId,input.expectedVersion);
    if (!booking.customerId) throw new Problem(409,'BOOKING_DEPOSIT_CUSTOMER','Chọn hồ sơ khách trước khi nhận cọc.');
    const amount=BigInt(input.amountVnd);
    const previous=await bookingDeposits(trx,bookingId);
    if (previous.some(r=>BigInt(r.availableVnd)>0n && r.accountId!==input.accountId)) {
      throw new Problem(409,'BOOKING_DEPOSIT_ACCOUNT','Cọc còn lại phải thuộc cùng quỹ tiền mặt.');
    }
    if(availableDepositAmount(previous)+amount>await amountDue(trx,bookingId))
      throw new Problem(409,'BOOKING_DEPOSIT_EXCESS','Tiền cọc vượt tổng giá đã lưu trên phiếu.');
    const fund=(await lockCashFunds(trx,[input.accountId])).get(input.accountId)!;
    if(fund.kind!=='CASH')throw new Problem(409,'BOOKING_CASH_ONLY','Tiền cọc chỉ nhận bằng tiền mặt.');
    const row=await postDeposit(trx,actor,bookingId,fund,amount,input.note,new Date());
    await sql`update bookings set version=version+1 where id=${bookingId}`.execute(trx);
    await auditCash(trx,actor,'cashbook.booking.deposit',bookingId,row);
    return row;
  });
}
export function refundBookingDeposit(db:Kysely<Schema>,actor:string,bookingId:string,id:string,input:z.infer<typeof refundDepositInput>) {
  return cashOperation(db,actor,'booking.deposit.refund',input.requestId,{bookingId,id,...input},async trx=>{
    await lockBooking(trx,bookingId,input.expectedVersion,true);
    const receipt=(await bookingDeposits(trx,bookingId)).find(r=>r.id===id);
    if(!receipt)throw new Problem(404,'BOOKING_DEPOSIT_NOT_FOUND','Không thấy phiếu thu cọc.');
    const amount=BigInt(input.amountVnd);
    if(BigInt(receipt.availableVnd)<amount)throw new Problem(409,'BOOKING_DEPOSIT_EXCESS','Số hoàn vượt tiền cọc còn lại.');
    const fund=(await lockCashFunds(trx,[receipt.accountId])).get(receipt.accountId)!;
    await assertCanSpend(trx,fund.id,amount);
    const row=await postDeposit(trx,actor,receipt.originalBookingId,fund,-amount,input.note,new Date(),id);
    await sql`update bookings set version=version+1 where id=${bookingId}`.execute(trx);
    await auditCash(trx,actor,'cashbook.booking.refund',bookingId,{...row,receiptId:id});
    return row;
  });
}
export function cancelBookingWithDeposit(db:Kysely<Schema>,actor:string,bookingId:string,input:z.infer<typeof cancelDepositInput>) {
  return cashOperation(db,actor,'booking.deposit.cancel',input.requestId,{bookingId,...input},async trx=>{
    await lockBooking(trx,bookingId,input.expectedVersion);
    const remaining=(await bookingDeposits(trx,bookingId)).filter(r=>BigInt(r.availableVnd)>0n);
    if(!remaining.length)throw new Problem(409,'BOOKING_DEPOSIT_NONE','Phiếu không còn tiền cọc để xử lý.');
    const at=new Date();
    const entries=[];
    if(input.disposition==='refund'){
      const funds=await lockCashFunds(trx,remaining.map(r=>r.accountId));
      for(const row of remaining){
        const amount=BigInt(row.availableVnd);
        await assertCanSpend(trx,row.accountId,amount);
        entries.push(await postDeposit(trx,actor,row.originalBookingId,funds.get(row.accountId)!,-amount,input.note,at,row.id));
      }
    }
    await sql`update bookings set status='CANCELLED',version=version+1,cancelled_at=${at},cancelled_by=${actor},
      cancellation_reason=${input.note} where id=${bookingId}`.execute(trx);
    await auditCash(trx,actor,'booking.deposit.cancel',bookingId,{disposition:input.disposition,
      reason:input.note,remainingVnd:availableDepositAmount(remaining).toString(),entries});
    return {id:bookingId,entries};
  });
}
/** Select original receipts in chronological order; preserve unused real cash. */
export function appliedBookingDeposits(rows:Deposit[],amount:bigint){
  if(amount<0n||amount>availableDepositAmount(rows))throw new Problem(409,'BOOKING_DEPOSIT_EXCESS','Tiền cọc không đủ.');
  return rows.map(r=>{const available=BigInt(r.availableVnd);if(available<0n)throw new Problem(409,'BOOKING_DEPOSIT_UNVERIFIED','Nguồn cọc không khớp.');const applied=available<amount?available:amount;amount-=applied;return {...r,availableVnd:String(applied)};}).filter(r=>BigInt(r.availableVnd)>0n);
}
export async function allocateBookingDeposits(trx:CashTrx,actor:string,bookingId:string,invoiceId:string,at:Date,rows:Deposit[]) {
  for (const row of rows) {
    if(BigInt(row.availableVnd)>0n)await sql`insert into cashbook_deposit_allocations
      (receipt_id,booking_id,account_id,invoice_id,amount_vnd,actor_id,posted_at)
      values (${row.id},${bookingId},${row.accountId},${invoiceId},${row.availableVnd},${actor},${at})`.execute(trx);
  }
}

export async function allocateDeliveryDeposits(trx:CashTrx,actor:string,bookingId:string,invoiceId:string,at:Date,rows:Deposit[]) {
  for(const row of rows)if(BigInt(row.availableVnd)>0n)await sql`insert into cashbook_delivery_deposit_allocations
    (receipt_id,booking_id,account_id,invoice_id,amount_vnd,actor_id,posted_at)
    values(${row.id},${bookingId},${row.accountId},${invoiceId},${row.availableVnd},${actor},${at})`.execute(trx);
}
