import {sql,type Transaction} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {reportMaxRows} from './contract.js';
import {creatorFilter,type DailyFilters} from './daily-filters.js';
import type {ReportProjection} from './snapshots.js';

type CashRow={id:string;code:string;at:Date;fundId:string;fund:string;kind:string;amount:string;transfer:boolean;receipt:boolean};
type Totals={receipt:bigint;expense:bigint;transfer:bigint};

const blank=():Totals=>({receipt:0n,expense:0n,transfer:0n});
function apply(sum:Totals,row:CashRow){
  const amount=BigInt(row.amount);
  if(row.transfer)sum.transfer+=amount;
  else if(row.receipt)sum.receipt+=amount;
  else sum.expense-=amount;
}
function totalsText(sum:Totals){
  return 'Thu '+sum.receipt+' ₫ · Chi '+sum.expense+' ₫ · Chênh lệch ngoài quỹ '+(sum.receipt-sum.expense)
    +' ₫ · Chuyển nội bộ '+sum.transfer+' ₫ · Biến động quỹ '+(sum.receipt-sum.expense+sum.transfer)+' ₫';
}

export async function readDailyCash(trx:Transaction<Schema>,owner:string|null,lower:Date,upper:Date,filters:DailyFilters={},admin=false):Promise<ReportProjection>{
  const {rows}=await sql<CashRow>`
    select e.id,e.code,e.posted_at as at,e.account_id as "fundId",coalesce(e.account_name_snapshot,a.name) as fund,
      case when e.reverses_id is not null then 'Đảo phiếu'
           when e.transfer_id is not null then 'Chuyển quỹ'
           when e.entry_kind='DELIVERY_COD_FEE' then 'Phí hãng vận chuyển'
           when e.entry_kind='DELIVERY_COD' then 'Thu COD'
           when e.entry_kind='CUSTOMER_DEBT_RECEIPT' then 'Thu nợ khách hàng'
           when e.entry_kind='DELIVERY_INVOICE_PAYMENT' then 'Nhận tiền trước giao hàng'
           when e.entry_kind='DELIVERY_INVOICE_REFUND' then 'Hoàn tiền trước khi hủy giao hàng'
           when e.entry_kind='DELIVERY_SALES_REFUND' then 'Hoàn tiền hàng giao'
           when e.entry_kind='QUICK_RETURN' then 'Hoàn tiền trả nhanh'
           when e.entry_kind='DEPOSIT' then 'Nhận cọc'
           when e.entry_kind='DEPOSIT_REFUND' then 'Hoàn cọc'
           when e.return_id is not null then 'Hoàn tiền hàng bán'
           when e.amount_vnd>0 then 'Phiếu thu'
           else 'Phiếu chi' end as kind,
      e.amount_vnd::text as amount,coalesce(e.transfer_id,o.transfer_id) is not null as transfer,
      coalesce(o.amount_vnd,e.amount_vnd)>0 as receipt
    from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
    left join cashbook_cash_entries o on o.id=e.reverses_id
    where e.posted_at>=${lower} and e.posted_at<${upper} and (${owner}::uuid is null or e.created_by=${owner}) and ${creatorFilter(filters,sql`e.created_by`)} and (${filters.paymentMethod??null}::text is null or a.kind=${filters.paymentMethod??null})
    limit ${reportMaxRows+1}`.execute(trx);
  if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ báo cáo.');
  const funds=new Map<string,{name:string;latest:number;sum:Totals}>();
  const total=blank();
  for(const row of rows){
    let fund=funds.get(row.fundId);
    if(!fund){fund={name:row.fund,latest:+row.at,sum:blank()};funds.set(row.fundId,fund);}
    if(+row.at>fund.latest||(+row.at===fund.latest&&row.fund<fund.name)){fund.latest=+row.at;fund.name=row.fund;}
    apply(fund.sum,row);apply(total,row);
  }
  if(funds.size>1000)throw new Problem(422,'REPORT_TOO_LARGE','Có hơn 1.000 quỹ. Thu hẹp kỳ báo cáo.');
  const names=new Map<string,number>();
  const stats=[{label:'Thu và chi toàn kỳ (không gộp chuyển nội bộ)',value:totalsText({...total,transfer:0n})},
    ...[...funds.values()].sort((a,b)=>a.name.localeCompare(b.name,'vi')||totalsText(a.sum).localeCompare(totalsText(b.sum)))
      .map(f=>{const n=(names.get(f.name)??0)+1;names.set(f.name,n);
        return {label:f.name+(n===1?'':' ('+n+')'),value:totalsText(f.sum)};})];
  return {money:true,stats,columns:[{label:'Quỹ',money:false},{label:'Thu (VND)',money:true},
    {label:'Chi (VND)',money:true},{label:'Chuyển nội bộ (VND)',money:true}],
    notes:['Theo giờ ghi sổ phiếu thu/chi. Phiếu đảo làm giảm đúng khoản thu hoặc chi của phiếu gốc tại kỳ ghi phiếu đảo.',
      'Chuyển nội bộ chỉ ảnh hưởng từng quỹ, không vào chênh lệch thu chi toàn kỳ. Biến động trong kỳ không phải số dư cuối kỳ.',
      ...(owner?['Chỉ gồm phiếu do tài khoản này ghi, không dùng để chốt số dư toàn cửa hàng.']:[])],
    rows:rows.map(row=>({id:row.id,code:row.code,label:row.kind,at:row.at.toISOString(),amountVnd:row.transfer?'0':row.amount,
      ...(admin?{source:{kind:'cash-voucher' as const,id:row.id}}:{}),
      values:[row.fund,row.transfer||!row.receipt?null:row.amount,
        row.transfer||row.receipt?null:String(-BigInt(row.amount)),row.transfer?row.amount:null]}))};
}
