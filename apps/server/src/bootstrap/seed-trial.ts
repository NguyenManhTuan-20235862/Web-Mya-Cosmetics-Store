import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { config } from '../platform/config.js';
import { makeDb,sql } from '../platform/db.js';
import { postStock } from '../modules/inventory/post.js';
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
const subjects=z.tuple([z.uuid(),z.uuid()]).refine(([a,b])=>a!==b).parse([process.env.TRIAL_ADMIN_SUBJECT,process.env.TRIAL_STAFF_SUBJECT]);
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
  const [admin,staff]=await db.insertInto('users').values(subjects.map((subject,i)=>({issuer:env.OIDC_ISSUER,subject,role:i===0?'ADMIN' as const:'STAFF' as const,display_name:i===0?adminName:staffName}))).returning('id').execute();
  if(!admin||!staff)throw Error('Trial identity setup failed');
  await db.insertInto('employees').values([{user_id:admin.id,display_name:adminName},{user_id:staff.id,display_name:staffName}]).execute();
  await db.insertInto('user_permissions').columns(['user_id','permission_code']).expression(db.selectFrom('permissions').select([sql<string>`${staff.id}::uuid`.as('user_id'),'code as permission_code']).where('code','in',['product.view','product.saleprice.view','booking.view','booking.create','booking.edit','customer.view','finance.revenue.view','invoice.view','invoice.create','invoice.payment.collect'])).execute();
  const {id:warehouseId}=await db.insertInto('warehouses').values({code:'TRIAL',name:'Kho dùng thử'}).returning('id').executeTakeFirstOrThrow();
  const {id:unitId}=await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow();
  const products=await db.insertInto('products').values(['Sữa rửa mặt','Kem dưỡng','Son môi'].map((name,i)=>({sku:'TRIAL-00'+(i+1),name,base_unit_id:unitId,sale_price_vnd:'100000',product_group_id:null}))).returning('id').execute();
  const productId=products[0]!.id;
  const customers=await db.insertInto('customers').values(['Khách mẫu A','Khách mẫu B'].map((name,i)=>({code:'TRIAL-KH'+(i+1),name,created_by:admin.id}))).returning('id').execute();
  const customerId=customers[0]!.id;
  await createSupplier(db,admin.id,{requestId:randomUUID(),name:'Nhà cung cấp mẫu'});
  const cash=await createFund(db,admin.id,{requestId:randomUUID(),kind:'CASH',warehouseId,name:'Quỹ mẫu',note:''});
  const bank=await createFund(db,admin.id,{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'00001234',holder:'TAI KHOAN MAU',name:'Ngân hàng mẫu',note:'Chỉ là dữ liệu mẫu',isDefault:true});
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId,documentId:randomUUID()},products.map(p=>({productId:p.id,lineId:randomUUID(),quantityBase:100,unitCost:'50000'}))));
  const line={productId,unitId,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'};
  for(const [state,label] of [['DRAFT','phiếu tạm'],['OPEN','đã xác nhận'],['CANCELLED','đã hủy']] as const){
    const b=await createBooking(db,admin.id,bookingInput.parse({requestId:randomUUID(),customerId,note:'Phiếu mẫu '+label,lines:[{productId,unitId,quantity:1}]}),{canViewCustomer:true,canViewContact:true});
    if(state==='OPEN')await openBooking(db,admin.id,b.id,true,{canViewCustomer:true,canViewContact:true});
    if(state==='CANCELLED')await cancelBooking(db,admin.id,b.id,{reason:'Hủy mẫu'},true,true);
  }
  await checkoutPos(db,admin.id,posCheckoutInput.parse({requestId:randomUUID(),warehouseId,customerId,expectedTotalVnd:'100000',cashTenderVnd:'100000',bankVnd:'0',confirmed:true,lines:[line]}));
  const paths:State[][]=[[],['PICKING'],['PICKING','PICKUP_RETRY'],['PICKING','PICKED_UP'],['PICKING','PICKED_UP','IN_TRANSIT'],
    ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERY_RETRY'],['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'],
    ['PICKING','PICKED_UP','IN_TRANSIT','RETURN_PENDING'],['PICKING','PICKED_UP','IN_TRANSIT','RETURN_PENDING','RETURNING'],
    ['PICKING','PICKED_UP','IN_TRANSIT','RETURN_PENDING','RETURNING','RETURN_RETRY'],['PICKING','PICKED_UP','IN_TRANSIT','RETURN_PENDING','RETURNING']];
  for(const [index,path] of paths.entries()){
    const shipment=await createDeliveryInvoice(db,admin.id,deliveryInput.parse({requestId:randomUUID(),warehouseId,customerId,
      recipient:'Người nhận mẫu',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line]}));
    let version=1;
    for(const to of path){await transitionShipment(db,admin.id,shipment.id,transitionInput.parse({requestId:randomUUID(),expectedVersion:version++,confirmed:true,to,reason:'Trạng thái mẫu'}));}
    if(path.at(-1)==='DELIVERED')await settleCod(db,admin.id,{requestId:randomUUID(),accountId:bank.id,confirmed:true,reference:'COD mẫu',rows:[{shipmentId:shipment.id,expectedVersion:version,netVnd:'100000',feeVnd:'0'}]});
    if(index===paths.length-1){const {rows:[row]}=await sql<{id:string}>`select id from delivery_invoice_lines where invoice_id=${shipment.invoiceId}`.execute(db);if(!row)throw Error('Sample return line missing');await receiveReturn(db,admin.id,shipment.id,{requestId:randomUUID(),expectedVersion:version,confirmed:true,lines:[{id:row.id,good:1}]});}
  }
  const cancelled=await createDeliveryInvoice(db,admin.id,deliveryInput.parse({requestId:randomUUID(),warehouseId,customerId,recipient:'Người nhận mẫu',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line]}));
  await cancelDeliveryInvoice(db,admin.id,cancelled.invoiceId,{requestId:randomUUID(),expectedVersion:1,confirmed:true,reason:'Hủy mẫu'});
  if(!cash.id)throw Error('Sample cash fund missing');
  await sql`update trial_fixture_marker set state='READY' where singleton`.execute(db);
  process.stdout.write('Synthetic trial data ready. No existing data was overwritten.\n');
}finally{await db.destroy();}
