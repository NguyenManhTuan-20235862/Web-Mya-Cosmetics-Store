import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { config } from '../platform/config.js';
import { makeDb,sql } from '../platform/db.js';
import { createReceiptWorkspace, receiptWorkspaceCreateInput } from '../modules/receiving/receipt-draft.js';
import { postWorkspaceReceipt, receiptPostInput } from '../modules/receiving/receipt-workspace-post.js';
import { createPurchaseReturnDraft,purchaseReturnCreateInput } from '../modules/receiving/purchase-return-draft.js';
import { postPurchaseReturn,purchaseReturnPostInput } from '../modules/purchase-returns/return-post.js';
import { createStocktakeDraft,stocktakeDraftInput } from '../modules/stocktake/drafts.js';
import { previewStocktake,balanceStocktake,stocktakeBalanceInput } from '../modules/stocktake/finalize.js';
import { createManualVoucher,manualVoucherInput } from '../modules/cashbook/workflow.js';
import { collectCustomerDebt,collectCustomerDebtInput } from '../modules/parties/customer-debt.js';
import { receiveSalesReturn,receiveSalesReturnInput } from '../modules/sales/return-post.js';
import { salesRefundOptions,confirmSalesRefund,salesRefundInput } from '../modules/sales/return-refund.js';
import { deliveryReturnOptions,receiveDeliveredReturn,deliveredReturnInput } from '../modules/delivery/financial-returns.js';
import { createSupplier } from '../modules/parties/suppliers.js';
import { createBooking,bookingInput,openBooking,cancelBooking } from '../modules/booking/bookings.js';
import { createDeliveryInvoice,deliveryInput } from '../modules/delivery/create.js';
import { transitionShipment,transitionInput,cancelDeliveryInvoice } from '../modules/delivery/workflow.js';
import { checkoutPos,posCheckoutInput } from '../modules/sales/pos-source.js';
import { createFund } from '../modules/cashbook/accounts.js';
import { settleCod,receiveReturn } from '../modules/delivery/settlement.js';
import type { State } from '../modules/delivery/directory.js';

const env=config(),url=new URL(env.DATABASE_URL);
if(process.env.TRIAL_MODE!=='1'||!/^\/mya_[a-z0-9_]+_(trial|test)$/u.test(url.pathname)||
  !['postgres','127.0.0.1','localhost'].includes(url.hostname)||url.search||url.hash)throw Error('Only explicit isolated customer trial DB is allowed');
const subjects=z.tuple([z.uuid(),z.uuid(),z.uuid()]).refine(values=>new Set(values).size===3).parse([process.env.TRIAL_ADMIN_SUBJECT,process.env.TRIAL_STAFF_SUBJECT,process.env.TRIAL_DELIVERY_SUBJECT]);
const adminName='Quản trị mẫu',staffName='Nhân viên mẫu';
const db=makeDb(env.DATABASE_URL);
try {
  // This marker is created atomically before seeding. Any partial failure blocks retries;
  // do not delete/recreate it. Reset the explicitly disposable project instead.
  await db.transaction().execute(async trx=>{
    await sql`lock table users,warehouses,products,customers,suppliers,bookings,stock_movements,sales_pos_invoices,delivery_invoices in access exclusive mode`.execute(trx);
    const {rows:[state]}=await sql<{occupied:boolean}>`select exists(select 1 from users) or exists(select 1 from warehouses)
      or exists(select 1 from products) or exists(select 1 from customers) or exists(select 1 from suppliers)
      or exists(select 1 from bookings) or exists(select 1 from stock_movements) or exists(select 1 from sales_pos_invoices)
      or exists(select 1 from delivery_invoices) or exists(select 1 from audit_logs) as occupied`.execute(trx);
    if(state?.occupied)throw Error('Refusing seed: business data already exists');
    await sql`create table trial_fixture_marker (singleton boolean primary key default true check(singleton), state text not null check(state in ('SEEDING','READY')), created_at timestamptz not null default now()); insert into trial_fixture_marker(state) values('SEEDING')`.execute(trx);
  });
  const [admin,staff,deliveryStaff]=await db.insertInto('users').values(subjects.map((subject,i)=>({issuer:env.OIDC_ISSUER,subject,role:i===0?'ADMIN' as const:'STAFF' as const,display_name:i===0?adminName:i===1?staffName:'Nhân viên giao hàng mẫu'}))).returning('id').execute();
  if(!admin||!staff||!deliveryStaff)throw Error('Trial identity setup failed');
  await db.insertInto('employees').values([{user_id:admin.id,display_name:adminName},{user_id:staff.id,display_name:staffName},{user_id:deliveryStaff.id,display_name:'Nhân viên giao hàng mẫu'}]).execute();
  const counter=['product.view','product.saleprice.view','booking.view','booking.create','booking.edit','customer.view','customer.sensitive.view','customer.create','finance.revenue.view','invoice.view','invoice.create','invoice.payment.collect','invoice.print'];
  const deliveryRights=[...counter,'shipment.view','shipment.create','shipment.process','sales_return.view','sales_return.create'];
  for(const [id,codes] of [[staff.id,counter],[deliveryStaff.id,deliveryRights]] as const){
    await db.insertInto('user_permissions').columns(['user_id','permission_code']).expression(db.selectFrom('permissions').select([sql<string>`${id}::uuid`.as('user_id'),'code as permission_code']).where('code','in',codes)).execute();
  }
  const actor={role:'ADMIN' as const,id:admin.id};
  const {id:warehouseId}=await db.insertInto('warehouses').values({code:'TRIAL',name:'Kho dùng thử'}).returning('id').executeTakeFirstOrThrow();
  const {id:unitId}=await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow();
  const {id:packId}=await db.insertInto('units').values({name:'Lốc mẫu',normalized_name:'lốc mẫu'}).returning('id').executeTakeFirstOrThrow();
  const categories=await db.insertInto('categories').values(['Chăm sóc da mẫu','Trang điểm mẫu','Chăm sóc tóc mẫu','Cơ thể mẫu'].map(name=>({name}))).returning('id').execute();
  const brands=await db.insertInto('brands').values(['Mya mẫu A','Mya mẫu B','Mya mẫu C'].map(name=>({name}))).returning('id').execute();
  const groups=await db.insertInto('product_groups').values([{name:'Son môi mẫu – biến thể'},{name:'Kem dưỡng mẫu – biến thể'}]).returning('id').execute();
  const names=['Sữa rửa mặt','Kem dưỡng','Son môi','Toner','Serum','Kem chống nắng','Dầu gội','Sữa tắm','Mặt nạ','Phấn phủ'];
  const products=await db.insertInto('products').values(Array.from({length:40},(_,i)=>({sku:'TRIAL-'+String(i+1).padStart(3,'0'),name:names[i%10]!+(i<10?'':' mẫu '+(Math.floor(i/10)+1)),base_unit_id:unitId,sale_price_vnd:'100000',product_group_id:i>=20&&i<=23?groups[i%2]!.id:null,variant_key:i>=20&&i<=23?'mau-'+i:null,category_id:categories[i%4]!.id,brand_id:brands[i%3]!.id,active:i!==39}))).returning(['id','sku']).execute();
  await db.insertInto('product_units').values(products.slice(0,8).map(p=>({product_id:p.id,unit_id:packId,factor:3,direct_sale:true,sale_price_vnd:'300000'}))).execute();
  const productId=products[0]!.id;
  const customers=await db.insertInto('customers').values(Array.from({length:10},(_,i)=>({code:'TRIAL-KH'+(i+1),name:'Khách mẫu '+String.fromCharCode(65+i),primary_phone:'00000000'+String(i+1).padStart(2,'0'),created_by:admin.id}))).returning('id').execute();
  const customerId=customers[0]!.id;
  const suppliers=[];
  for(const label of ['A','B','C'])suppliers.push(await createSupplier(db,admin.id,{requestId:randomUUID(),name:'Nhà cung cấp mẫu '+label,phone:'000000001'+String(label.charCodeAt(0)-64)}));
  const cash=await createFund(db,admin.id,{requestId:randomUUID(),kind:'CASH',warehouseId,name:'Quỹ mẫu',note:''});
  const bank=await createFund(db,admin.id,{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'00001234',holder:'TAI KHOAN MAU',name:'Ngân hàng mẫu',note:'Chỉ là dữ liệu mẫu',isDefault:true});
  await createManualVoucher(db,admin.id,manualVoucherInput.parse({requestId:randomUUID(),accountId:cash.id,direction:'receipt',amountVnd:'500000',confirmed:true,note:'Tiền mẫu',counterparty:'Đối tượng mẫu'}));
  for(let offset=0;offset<38;offset+=13){
    const draft=await createReceiptWorkspace(db,actor,receiptWorkspaceCreateInput.parse({requestId:randomUUID(),supplierId:suppliers[Math.floor(offset/13)]!.id,lines:products.slice(offset,Math.min(offset+13,38)).map((p,i)=>({productId:p.id,quantity:offset+i>=35?2:100,unitPriceMinor:'50000'}))}));
    await postWorkspaceReceipt(db,draft.id,{id:admin.id,viewOthers:true,editOthers:true,pay:true},receiptPostInput.parse({expectedVersion:draft.version,operationId:randomUUID()}));
    if(offset===0){
      const source=await db.selectFrom('purchase_receipt_lines').select('id').where('receipt_id','=',draft.id).executeTakeFirstOrThrow();
      const ret=await createPurchaseReturnDraft(db,actor,purchaseReturnCreateInput.parse({requestId:randomUUID(),receiptId:draft.id,lines:[{receiptLineId:source.id,quantity:1}]}));
      await postPurchaseReturn(db,actor,ret.id,purchaseReturnPostInput.parse({expectedVersion:ret.version,operationId:randomUUID()}));
    }
  }
  const line={productId,unitId,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'};
  for(const [state,label] of [['DRAFT','phiếu tạm'],['OPEN','đã xác nhận'],['CANCELLED','đã hủy']] as const){
    const b=await createBooking(db,admin.id,bookingInput.parse({requestId:randomUUID(),customerId,note:'Phiếu mẫu '+label,lines:[{productId,unitId,quantity:1}]}),{canViewCustomer:true,canViewContact:true});
    if(state==='OPEN')await openBooking(db,admin.id,b.id,true,{canViewCustomer:true,canViewContact:true});
    if(state==='CANCELLED')await cancelBooking(db,admin.id,b.id,{reason:'Hủy mẫu'},true,true);
  }
  const paidPos=await checkoutPos(db,staff.id,posCheckoutInput.parse({requestId:randomUUID(),warehouseId,customerId,expectedTotalVnd:'100000',cashTenderVnd:'100000',bankVnd:'0',confirmed:true,lines:[line]}));
  const sold=await sql<{id:string}>`select id from sales_pos_invoice_lines where invoice_id=${paidPos.id}`.execute(db);
  const returned=await receiveSalesReturn(db,admin.id,receiveSalesReturnInput.parse({invoiceId:paidPos.id,requestId:randomUUID(),reason:'Trả hàng mẫu',expectedValueVnd:'100000',confirmedSellable:true,lines:[{invoiceLineId:sold.rows[0]!.id,quantity:1}]}));
  const refund=await salesRefundOptions(db,returned.id);
  await confirmSalesRefund(db,admin.id,returned.id,salesRefundInput.parse({requestId:randomUUID(),receiptId:refund.receipts[0]!.receiptId,amountVnd:'100000',reason:'Hoàn tiền mẫu',confirmedDisbursed:true}));
  const credit=await checkoutPos(db,admin.id,posCheckoutInput.parse({requestId:randomUUID(),warehouseId,customerId,expectedTotalVnd:'100000',cashTenderVnd:'0',bankVnd:'0',allowReceivable:true,confirmed:true,lines:[line]}));
  await collectCustomerDebt(db,admin.id,customerId,collectCustomerDebtInput.parse({requestId:randomUUID(),accountId:cash.id,amountVnd:'30000',reason:'Thu nợ mẫu',confirmed:true,allocations:[{invoiceId:credit.id,amountVnd:'30000'}]}));
  await createManualVoucher(db,admin.id,manualVoucherInput.parse({requestId:randomUUID(),accountId:cash.id,direction:'expense',amountVnd:'10000',confirmed:true,note:'Chi mẫu',counterparty:'Đối tượng mẫu'}));
  const paths:State[][]=[[],['PICKING'],['PICKING','PICKUP_RETRY'],['PICKING','PICKED_UP'],['PICKING','PICKED_UP','IN_TRANSIT'],
    ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERY_RETRY'],['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'],
    ['PICKING','PICKED_UP','IN_TRANSIT','RETURN_PENDING'],['PICKING','PICKED_UP','IN_TRANSIT','RETURN_PENDING','RETURNING'],
    ['PICKING','PICKED_UP','IN_TRANSIT','RETURN_PENDING','RETURNING','RETURN_RETRY'],['PICKING','PICKED_UP','IN_TRANSIT','RETURN_PENDING','RETURNING']];
  for(const [index,path] of paths.entries()){
    const shipment=await createDeliveryInvoice(db,index===paths.length-1?deliveryStaff.id:admin.id,deliveryInput.parse({requestId:randomUUID(),warehouseId,customerId,
      recipient:'Người nhận mẫu',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line]}));
    let version=1;
    for(const to of path){await transitionShipment(db,admin.id,shipment.id,transitionInput.parse({requestId:randomUUID(),expectedVersion:version++,confirmed:true,to,reason:'Trạng thái mẫu'}));}
    if(path.at(-1)==='DELIVERED')await settleCod(db,admin.id,{requestId:randomUUID(),accountId:bank.id,confirmed:true,reference:'COD mẫu',rows:[{shipmentId:shipment.id,expectedVersion:version,netVnd:'100000',feeVnd:'0'}]});
    if(path.at(-1)==='DELIVERED'){
      const options=await deliveryReturnOptions(db,shipment.id);
      await receiveDeliveredReturn(db,admin.id,shipment.id,deliveredReturnInput.parse({requestId:randomUUID(),reason:'Hàng giao trả mẫu',confirmedSellable:true,expectedValueVnd:'100000',lines:[{invoiceLineId:options.lines[0]!.invoiceLineId,quantity:1}]}));
    }
    if(index===paths.length-1){const {rows:[row]}=await sql<{id:string}>`select id from delivery_invoice_lines where invoice_id=${shipment.invoiceId}`.execute(db);if(!row)throw Error('Sample return line missing');await receiveReturn(db,admin.id,shipment.id,{requestId:randomUUID(),expectedVersion:version,confirmed:true,lines:[{id:row.id,good:1}]});}
  }
  const cancelled=await createDeliveryInvoice(db,admin.id,deliveryInput.parse({requestId:randomUUID(),warehouseId,customerId,recipient:'Người nhận mẫu',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line]}));
  await cancelDeliveryInvoice(db,admin.id,cancelled.invoiceId,{requestId:randomUUID(),expectedVersion:1,confirmed:true,reason:'Hủy mẫu'});
  const stock=await db.selectFrom('stock_balances').select(['product_id','on_hand','version']).where('warehouse_id','=',warehouseId).where('product_id','=',products[2]!.id).executeTakeFirstOrThrow();
  const check=await createStocktakeDraft(db,actor,stocktakeDraftInput.parse({requestId:randomUUID(),note:'Kiểm kho mẫu',lines:[{productId:stock.product_id,version:stock.version,actual:stock.on_hand-1}]}));
  const preview=await previewStocktake(db,actor,check.id,{expectedVersion:check.version});
  await balanceStocktake(db,actor,check.id,stocktakeBalanceInput.parse({expectedVersion:check.version,operationId:randomUUID(),previewToken:preview.previewToken}));
  if(!cash.id)throw Error('Sample cash fund missing');
  await sql`update trial_fixture_marker set state='READY' where singleton`.execute(db);
  process.stdout.write('Synthetic trial data ready. No existing data was overwritten.\n');
}finally{await db.destroy();}
