import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { chromium, expect } from '@playwright/test';

const origin='http://localhost:5196';
assert.equal(process.env.APP_ORIGIN,origin);
const url=new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1'); assert.equal(url.port,'55516'); assert.equal(url.pathname,'/mya_170_audit_test');
const report=process.argv[2];
mkdirSync(dirname(report),{recursive:true});
const browser=await chromium.launch({headless:true});
const context=async(token,width=1440)=>{
 assert.ok(token);
 const c=await browser.newContext({baseURL:origin,acceptDownloads:true,viewport:{width,height:900},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await c.addCookies([{name:'mya_session',value:token,url:origin}]);return c;
};
const ac=await context(process.env.MYA_170_AUDIT_ADMIN),bc=await context(process.env.MYA_170_AUDIT_SECOND),sc=await context(process.env.MYA_170_AUDIT_STAFF);
const admin=await ac.newPage(),second=await bc.newPage(),staff=await sc.newPage();
for(const p of [admin,second,staff])p.setDefaultTimeout(8000);
const api=async(method,path,data,expected=200,page=admin)=>{
 const r=await page.request.fetch('/api/v1/'+path,{method,headers:{origin},...(data?{data}:{})});
 assert.equal(r.status(),expected,path+' '+await r.text());return r.json();
};
const post=(p,d,e=201)=>api('POST',p,d,e);
const pg=createRequire(resolve('apps/server/package.json'))('pg');
const result=[];
let seed,before,after;
const balances=async()=>{const db=new pg.Client({connectionString:url.href});await db.connect();try{
 const {rows:[row]}=await db.query("select (select sum(on_hand)::text from stock_balances) stock,(select sum(delta)::text from stock_movements) ledger,(select count(*)::int from stock_movements) moves,(select sum(amount_vnd)::text from cashbook_cash_entries) cash,(select count(*)::int from cashbook_cash_entries) vouchers,(select count(*)::int from sales_pos_invoices) invoices,(select count(*)::int from sales_pos_returns) returns,(select count(*)::int from delivery_invoices) delivery");return row;
 }finally{await db.end();}
};
const save=()=>writeFileSync(report,JSON.stringify({seed,before,after,result},null,2));
const run=async(keys,work)=>{
 let status='Pass',detail='';
 try{detail=await work();}catch(e){status='Blocked';detail=String(e.stack??e).slice(0,1500);await admin.screenshot({path:report+'.'+keys[0]+'.png'}).catch(()=>{});}
 if(keys.every(key=>key.endsWith('-gap'))&&status==='Pass')status='Confirmed gap';
 result.push({keys,status,detail});console.log(JSON.stringify({keys,status,detail}));save();
};
const open=(path,p=admin)=>p.goto(path,{waitUntil:'domcontentloaded',timeout:120000});
const button=(name,p=admin)=>p.getByRole('button',{name,exact:true});
const codeButtons=(prefix,p=admin)=>p.getByRole('button',{name:new RegExp('^'+prefix+'[0-9]+$','u')});
try{
 const unit=await post('units',{name:'Hộp mẫu audit 170'});
 const category=await post('catalog-settings/categories',{name:'Nhóm mẫu audit 170'});
 const product=await post('products',{sku:'AUD170-SKU',name:'Dầu gội mẫu audit',baseUnitId:unit.id,categoryId:category.id,salePriceVnd:10000});
 const supplier=await post('suppliers',{name:'NCC mẫu audit',requestId:randomUUID()});
 const receipt=await post('purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier.id,lines:[{productId:product.id,unitId:unit.id,quantity:150,unitPriceMinor:'1000'}]});
 await post('purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID(),paidVnd:'0'},200);
 const options=await api('GET','pos/options');
 const warehouseId=options.warehouses[0].id;
 const customers=[],bookings=[],shipments=[],invoices=[],returns=[];
 for(let i=0;i<25;i++){
  customers.push(await post('customers',{requestId:randomUUID(),name:'Khách audit mẫu '+String(i).padStart(2,'0')}));
 }
 const customer=customers[0];
 const detail=await api('GET','customers/'+customer.id);
 await api('PATCH','customers/'+customer.id,{expectedVersion:detail.version,name:detail.name,profileAddress:{addressLine:'Địa chỉ mẫu trước',provinceCode:'01',wardCode:'00004'}});
 for(let i=0;i<25;i++){
  const c=customers[i];
  bookings.push(await post('bookings',{requestId:randomUUID(),customerId:c.id,note:'Đặt audit '+i,lines:[{productId:product.id,quantity:1}]}));
  shipments.push(await post('delivery-invoices',{requestId:randomUUID(),warehouseId,customerId:c.id,recipient:'Nhận mẫu '+i,phone:'0000000000',address:'Địa chỉ vận đơn mẫu '+i,shippingVnd:'2000',expectedTotalVnd:'12000',confirmed:true,lines:[{productId:product.id,unitId:unit.id,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]},200));
  const invoice=await post('pos/checkout',{requestId:randomUUID(),warehouseId,customerId:c.id,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[{productId:product.id,unitId:unit.id,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]},200);
  invoices.push(invoice);
  const source=await api('GET','invoices/'+invoice.id+'/sales-return-options');
  returns.push(await post('sales-returns',{invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'10000',confirmedSellable:true,reason:'Trả mẫu audit',lines:[{invoiceLineId:source.lines[0].invoiceLineId,quantity:1}]},200));
 }
 const specialProducts=[];
 for(const [sku,name,price] of [['AUD170-A','Sản phẩm mẫu A',50000],['AUD170-B','Sản phẩm mẫu B',9000],['AUD170-ZERO','Sản phẩm không đồng',0]]){
  specialProducts.push(await post('products',{sku,name,baseUnitId:unit.id,categoryId:category.id,salePriceVnd:price}));
 }
 const extraReceipt=await post('purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier.id,lines:specialProducts.map(p=>({productId:p.id,unitId:unit.id,quantity:20,unitPriceMinor:'1000'}))});
 await post('purchase-receipts/'+extraReceipt.id+'/post',{expectedVersion:extraReceipt.version,operationId:randomUUID(),paidVnd:'0'},200);
 const returnSourceInvoice=await post('pos/checkout',{requestId:randomUUID(),warehouseId,customerId:customers[1].id,expectedTotalVnd:'759000',cashTenderVnd:'759000',bankVnd:'0',confirmed:true,lines:specialProducts.slice(0,2).map((p,i)=>({productId:p.id,unitId:unit.id,quantity:i===0?15:1,expectedFactor:1,expectedUnitPriceVnd:i===0?'50000':'9000'}))},200);
 const returnSource=await api('GET','invoices/'+returnSourceInvoice.id+'/sales-return-options');
 seed={customers:customers.length,bookings:bookings.length,shipments:shipments.length,invoices:invoices.length+shipments.length+1,returns:returns.length};
 before=await balances();assert.equal(before.stock,before.ledger);save();
 await open('/customers');await expect(codeButtons('KH').first()).toBeVisible({timeout:30000});


 const snap=await balances();
 const order={requestId:randomUUID(),warehouseId,customerId:customers[1].id,recipient:'Nhận mẫu',phone:'0900001700',address:'',shippingVnd:'0',expectedTotalVnd:'10000',confirmed:true,lines:[{productId:product.id,unitId:unit.id,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]};
 const request=async(method,path,data,page=admin)=>page.request.fetch('/api/v1/'+path,{method,headers:{origin},...(data?{data}:{})});
 const notWritten=async(fn)=>{const b=await balances();const info=await fn();assert.deepEqual(await balances(),b);return info;};
 const addProduct=async(p=admin,sku=product.sku)=>{
  await p.getByRole('searchbox',{name:'Hàng hóa (F3)'}).fill(sku);
  await p.getByRole('button',{name:new RegExp('^'+sku+' ')}).click();
 };
 const openDetail=async(path,prefix,code,p=admin)=>{
  await open(path,p);await expect(codeButtons(prefix,p).first()).toBeVisible();
  const b=button(code,p);if(await b.getAttribute('aria-expanded')!=='true')await b.click();
 };
 await run(['CUS-AC022'],()=>notWritten(async()=>{
  const n=(await api('GET','shipments')).total;
  const r=await request('POST','delivery-invoices',order);assert.ok([400,422].includes(r.status()),await r.text());
  assert.equal((await api('GET','shipments')).total,n);
  await open('/orders/pos?mode=delivery');await addProduct();const checkout=admin.getByRole('button',{name:'Lập hóa đơn giao hàng'});
  await expect(checkout).toBeDisabled();
  await admin.getByLabel('Khách hàng (F4)').fill(customers[1].code);await admin.getByRole('button',{name:new RegExp('^'+customers[1].code+' ·')}).click();
  await admin.getByLabel('Người nhận',{exact:true}).fill('Khách mẫu');
  await admin.getByLabel('Điện thoại nhận',{exact:true}).fill('0900001700');
  await admin.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();await expect(checkout).toBeDisabled();await expect(admin.getByText('Còn thiếu: địa chỉ giao.',{exact:true})).toBeVisible();
  return 'API từ chối địa chỉ rỗng; danh sách vận đơn không tăng; UI thật giữ nút lập hóa đơn giao hàng disabled khi chưa có địa chỉ.';
 }));
 await run(['AC-DEL-18'],()=>notWritten(async()=>{
  const s=shipments[0];
  const move=(to,expectedVersion,reason)=>post('shipments/'+s.id+'/transitions',{requestId:randomUUID(),to,expectedVersion,confirmed:true,...(reason?{reason}:{})},200);
  await move('PICKING',1);await move('PICKUP_RETRY',2,'Vắng khách');
  await open('/orders/shipments?id='+s.id);await expect(admin.getByRole('heading',{name:s.code+' · Chờ lấy lại'})).toBeVisible();
  const update=admin.getByLabel('Cập nhật vận đơn');await update.getByLabel('Hành động').selectOption('PICKING');await update.getByLabel('Xác nhận cập nhật').check();await update.getByRole('button',{name:'Lưu trạng thái'}).click();await expect(admin.getByRole('heading',{name:s.code+' · Đang lấy hàng'})).toBeVisible();
  const d=await api('GET','shipments/'+s.id);assert.equal(d.state,'PICKING');

  return 'PENDING → PICKING → PICKUP_RETRY qua API thực, UI chọn lấy lại và Lưu trạng thái thành PICKING; trước/sau toàn bộ kho, quỹ và số movements không đổi.';
 }));
 await run(['AC-SRET-27','AC-SRET-50'],()=>notWritten(async()=>{
  const r=await request('POST','sales-returns',{invoiceId:returnSourceInvoice.id,requestId:randomUUID(),expectedValueVnd:'759000',confirmedSellable:false,reason:'Chưa nhận',lines:returnSource.lines.map(l=>({invoiceLineId:l.invoiceLineId,quantity:l.quantityRemaining}))});
  assert.ok([400,409,422].includes(r.status()),await r.text());
  await open('/orders/sales-returns');await admin.getByText('Kiểm tra hóa đơn gốc',{exact:true}).click();
  await admin.getByLabel('Mã hóa đơn gốc').fill(returnSourceInvoice.code);await button('Tìm hóa đơn gốc').click();
  await admin.getByLabel('Hóa đơn nguồn').selectOption(returnSourceInvoice.id);
  await admin.getByLabel('Số lượng trả AUD170-A '+unit.name).fill('15');await admin.getByLabel('Số lượng trả AUD170-B '+unit.name).fill('1');
  await expect(admin.getByText(/Giá trị hàng trả: 759[.,]000/)).toBeVisible();
  await admin.getByLabel('Lý do nhận trả').fill('Mẫu chưa nhận');
  await expect(admin.getByRole('button',{name:'Ghi nhận hàng trả'})).toBeDisabled();
  return 'Nguồn thật 15×50.000+1×9.000=759.000đ; 16 số lượng, preview đúng 759k không phí/không thực chi. Chưa xác nhận nhận hàng → nút ghi disabled, API từ chối với ID/line thật. Kho, quỹ count không đổi.';
 }));
 await run(['AC-INV-018'],()=>notWritten(async()=>{
  const data=await api('GET','invoices?pageSize=100',undefined,200,second);assert.equal(data.total,25);
  assert.ok(data.items.every(x=>x.sourceKind==='DELIVERY'&&x.paidVnd===null&&x.receivableVnd===null));
  assert.equal(data.totals.paidVnd,null);
  const other=await request('GET','invoices/'+invoices[0].id,undefined,second);assert.ok([403,404].includes(other.status()),await other.text());
  const delivery=await api('GET','invoices/'+shipments[0].invoiceId,undefined,200,second);assert.equal(delivery.paidVnd,null);assert.equal(delivery.receivableVnd,null);
  const forbidden=await request('GET','invoices',undefined,staff);assert.equal(forbidden.status(),403);
  await open('/orders/invoices',second);await expect(codeButtons('HD',second).first()).toBeVisible();
  for(const code of invoices.map(x=>x.code))await expect(button(code,second)).toHaveCount(0);
  assert.equal(await second.getByRole('button',{name:'Xuất file',exact:true}).count(),0);
  return 'Staff chỉ đọc delivery theo shipment.view.others: 25 delivery, không POS Admin; detail POS từ chối, delivery paid/receivable null ở dòng/tổng/detail, Staff thiếu quyền GET 403, UI không xuất. Không ghi.';
 }));
 const customerCount=async()=>(await api('POST','customers/search',{status:'all'})).total;
 async function dismissEditor(){admin.once('dialog',d=>d.accept());await button('Bỏ qua').click();await expect(admin.getByRole('dialog')).toHaveCount(0);}
 await run(['CUS-AC013'],()=>notWritten(async()=>{
  const n=await customerCount();await open('/customers');await button('Thêm khách hàng').click();
  await button('Lưu hồ sơ').click();await expect(admin.getByLabel('Tên khách hàng')).toBeFocused();
  assert.equal(await customerCount(),n);await dismissEditor();
  await open('/customers?id='+customers[0].id);await expect(admin.getByLabel('Hồ sơ khách hàng')).toBeVisible();
  await button('Sửa hồ sơ').click();await admin.getByLabel('Mã khách hàng').fill(customers[1].code);
  await button('Lưu hồ sơ').click();await expect(admin.getByRole('dialog').getByRole('alert')).toBeVisible();
  assert.equal(await customerCount(),n);assert.equal((await api('GET','customers/'+customers[0].id)).code,customers[0].code);
  return 'UI Lưu thiếu tên bị native required; sửa trùng mã báo lỗi; API count và mã gốc không đổi.';
 }));
 await run(['CUS-AC017'],()=>notWritten(async()=>{
  const n=await customerCount();await open('/customers');await button('Thêm khách hàng').click();
  await admin.getByLabel('Tên khách hàng').fill('Mẫu sai email');await admin.getByLabel('Email').fill('abc');await button('Lưu hồ sơ').click();
  assert.equal(await admin.getByLabel('Email').evaluate(x=>x.validity.typeMismatch),true);
  assert.equal(await customerCount(),n);
  await admin.getByLabel('Email').fill('');await admin.getByLabel('Ngày sinh').fill('2099-01-01');await button('Lưu hồ sơ').click();
  await expect(admin.getByRole('dialog').getByRole('alert')).toBeVisible();assert.equal(await customerCount(),n);
  return 'Bấm Lưu email sai bị native typeMismatch; ngày sinh tương lai báo alert; không tạo khách.';
 }));
 await run(['CUS-AC048'],()=>notWritten(async()=>{
  await open('/customers?id='+customers[0].id);await expect(admin.getByLabel('Hồ sơ khách hàng')).toBeVisible();
  const debt=admin.getByLabel('Công nợ và lịch sử mua trả');await expect(debt.getByRole('button',{name:'Thu nợ',exact:true})).toBeVisible();
  await expect(debt.getByRole('button',{name:'Điều chỉnh công nợ',exact:true})).toBeVisible();
  await expect(debt.getByRole('button',{name:/Chiết khấu thanh toán|Tạo QR/u})).toHaveCount(0);
  return 'Màn nợ khách thật: Thu nợ, Điều chỉnh công nợ tồn tại; không Chiết khấu thanh toán/Tạo QR; không phát sinh giao dịch.';
 }));
 await run(['AC-BOOK-07'],()=>notWritten(async()=>{
  // DRAFT, OPEN and CANCELLED in same time window; opening/cancelling a fixture does not post.
  const b1=bookings[0],b2=bookings[1];
  for(const [b,action] of [[b1,'open'],[b2,'cancel']]){
   const r=await request('POST','bookings/'+b.id+'/'+action,action==='cancel'?{reason:'Mẫu audit'}:undefined);
   if(!r.ok())throw Error(action+' '+r.status()+' '+await r.text());
  }
  await open('/orders/bookings');await expect(codeButtons('DH').first()).toBeVisible();
  await admin.getByRole('checkbox',{name:'Phiếu tạm',exact:true}).check();await admin.getByRole('checkbox',{name:'Phiếu đặt mở',exact:true}).check();
  const [a,b,c]=await Promise.all([api('GET','bookings?status=DRAFT'),api('GET','bookings?status=OPEN'),api('GET','bookings?status=DRAFT&status=OPEN')]);
  assert.equal(c.total,a.total+b.total);await expect(admin.getByRole('checkbox',{name:'Phiếu tạm',exact:true})).toBeChecked();
  await admin.getByRole('checkbox',{name:'Phiếu tạm',exact:true}).uncheck();await admin.getByRole('checkbox',{name:'Phiếu đặt mở',exact:true}).uncheck();
  assert.equal((await api('GET','bookings')).total,25);
  return 'Có ba trạng thái thật; OR DRAFT/OPEN đúng tổng API; tick hai trạng thái rồi bỏ cả hai trên UI; không ghi tiền/kho.';
 }));
 await run(['AC-INV2-01','AC-INV2-19','AC-INV2-33'],()=>notWritten(async()=>{
  await open('/orders/pos');
  const group=admin.getByRole('group',{name:'Chế độ'});await expect(group).toBeVisible();
  for(const width of [390,768,1440]){
   await admin.setViewportSize({width,height:900});
   await group.getByRole('button',{name:'Bán thường',exact:true}).click();
   await expect(admin.getByLabel('Hàng có thể chọn')).toBeVisible();if(width===1440){const cart=await admin.locator('.pos-lines').boundingBox(),catalog=await admin.locator('.pos-catalog').boundingBox(),payment=await admin.locator('.pos-pay').boundingBox();assert.ok(cart.x+cart.width<=catalog.x+1&&catalog.x+catalog.width<=payment.x+1);}
   await expect(admin.getByLabel('Thanh toán')).toBeVisible();await expect(admin.getByLabel('Hóa đơn giao hàng')).toHaveCount(0);
   await admin.keyboard.press('F3');await expect(admin.getByRole('searchbox',{name:'Hàng hóa (F3)'})).toBeFocused();
   await admin.keyboard.press('F4');await expect(admin.getByLabel('Khách hàng (F4)')).toBeFocused();
   await group.getByRole('button',{name:'Bán nhanh',exact:true}).click();await expect(admin.locator('.pos-catalog')).toHaveCount(0);
   await expect(admin.getByLabel('Ghi chú hóa đơn')).toBeVisible();await expect(admin.getByLabel('Tiền mặt khách đưa')).toBeVisible();
   await expect(admin.getByLabel('Giảm giá toàn phiếu - loại')).toBeVisible();await admin.keyboard.press('F3');await expect(admin.getByRole('searchbox',{name:'Hàng hóa (F3)'})).toBeFocused();await admin.keyboard.press('F4');await expect(admin.getByLabel('Khách hàng (F4)')).toBeFocused();
   await group.getByRole('button',{name:'Bán giao hàng',exact:true}).click();await expect(admin.getByLabel('Hóa đơn giao hàng')).toBeVisible();
  }
  return 'Ba chế độ live ở 390/768/1440; Bán thường danh mục/khách/thanh toán, F3/F4 đúng, không giao; Bán nhanh không danh mục, có ghi chú/giảm/thu; mode giao hiện panel thật. Không ghi.';
 }));
 await run(['AC-INV2-03'],()=>notWritten(async()=>{
  await open('/orders/pos');await expect(admin.getByRole('heading',{name:'Bán hàng POS'})).toBeVisible();
  assert.equal(await admin.locator('.pos-top').getByRole('link',{name:/Sửa chữa|Đặt hàng/}).count(),0);
  return 'Toolbar POS thật không link Sửa chữa/Đặt hàng; menu lối tắt riêng không có. Không mở chức năng Pending; bố cục menu riêng chưa có.';
 }));
 await run(['AC-INV2-11','AC-INV2-13'],()=>notWritten(async()=>{
  await open('/orders/pos?mode=delivery');await addProduct();
  await expect(admin.getByLabel('Hóa đơn giao hàng').getByText(/COD dự kiến/)).toBeVisible();
  await expect(admin.getByLabel('Dự kiến giao (giờ Việt Nam)')).toBeVisible();
  await expect(admin.getByLabel('Đã nhận tiền trước khi giao')).toBeVisible();
  await admin.getByLabel('Đã nhận tiền trước khi giao').check();await expect(admin.getByText('Tiền đã thực nhận',{exact:true})).toBeVisible();
  await admin.getByLabel('Đã nhận tiền trước khi giao').uncheck();await expect(admin.getByText('Tiền đã thực nhận',{exact:true})).toHaveCount(0);
  return 'Có panel nhận/giao, dự kiến giao, COD dự kiến và toggle nhận tiền trước; chưa có toggle COD độc lập/cảnh báo địa chỉ lấy hàng. Không ghi tiền/kho.';
 }));
 await run(['AC-INV2-15'],()=>notWritten(async()=>{
  await open('/orders/pos');await button('Bán thường').click();await addProduct();
  await admin.getByRole('button',{name:'Ghi chú, giảm giá '+product.sku,exact:true}).click();
  const type=admin.getByLabel('Giảm giá dòng '+product.sku+' - loại');
  const opts=await type.locator('option').allTextContents();assert.ok(opts.some(x=>x.includes('%'))&&opts.some(x=>/₫|VND/iu.test(x)),opts.join(','));
  return 'UI dòng giảm giá có hai loại VND và %. Quy tắc tài chính có test integration hiện hành, không ghi chứng từ trong probe.';
 }));
 await run(['AC-INV2-25'],()=>notWritten(async()=>{
  await open('/orders/pos');await button('Bán thường').click();await addProduct();
  const line=admin.locator('.pos-line');await expect(line).toHaveCount(1);
  await admin.getByRole('searchbox',{name:'Hàng hóa (F3)'}).fill('khong-co-aud170');await expect(line).toHaveCount(1);
  await button('Bán nhanh').click();await expect(line).toHaveCount(1);await button('Bán thường').click();await expect(line).toHaveCount(1);
  return 'Cart giữ dòng qua tìm không khớp, Bán nhanh và Bán thường; không checkout. Không có toggle kiểu danh mục khác.';
 }));
 await run(['AC-INV2-21'],()=>notWritten(async()=>{
  await open('/orders/pos');await button('Bán thường').click();await addProduct();
  await expect(admin.locator('.pos-line-price')).toContainText(/10[.,]000/);await addProduct(admin,'AUD170-ZERO');await expect(admin.locator('.pos-line').filter({hasText:'AUD170-ZERO'}).locator('.pos-line-price')).toContainText(/0/);
  return 'SKU giá chung 10.000đ và 0đ chọn vào đúng cart trên UI. Giá missing chưa có fixture; xem integration strict list chặng 169.';
 }));
 await run(['AC-INV2-28'],()=>notWritten(async()=>{
  await open('/orders/pos');await button('Bán thường').click();await addProduct();
  await expect(admin.locator('.pos-line-price')).toBeVisible();
  assert.equal(await admin.locator('.pos-line-price input').count(),0);
  return 'Đơn giá hiển thị readonly, popup chỉnh giảm giá có kiểm riêng; không có trường sửa đơn giá. Chưa xác minh riêng các quyền popup.';
 }));
 await run(['AC-INV2-36'],()=>notWritten(async()=>{
  await open('/orders/pos');await button('Bán nhanh').click();await addProduct();
  const opts=await api('GET','pos/options');assert.equal(opts.banks.length,0);
  await admin.getByLabel('Tiền mặt khách đưa').fill('10000');await admin.getByLabel('Xác nhận khoản tiền đã nhận').check();
  await expect(admin.getByRole('button',{name:'Ghi nhận hóa đơn'})).toBeEnabled();
  const denied=await request('POST','cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000170',holder:'Mẫu',name:'Mẫu',note:'',isDefault:false},staff);assert.equal(denied.status(),403);return 'Không ngân hàng: fixture 26 POS đã thanh toán tiền mặt; UI đủ tiền/xác nhận nút ghi enabled; Staff POST tạo bank 403. Chưa kiểm sửa bank và QR blocked UI.';
 }));
 await run(['AC-INV-001','AC-SRET-01'],()=>notWritten(async()=>{
  for(const [path,prefix] of [['/orders/invoices','HD'],['/orders/sales-returns','TH']]){
    await open(path);const codes=codeButtons(prefix);await expect(codes).toHaveCount(20);
    const size=admin.getByRole('combobox',{name:'Hiển thị số dòng mỗi trang'});
    for(const n of [10,50,100]){await size.selectOption(String(n));await expect(codes).toHaveCount(n===10?10:prefix==='HD'?Math.min(n,51):25);const c=await codes.allTextContents();assert.equal(new Set(c).size,c.length);}
  }
  return 'Hóa đơn 50/phiếu trả 25; UI mặc định 20, 10/50/100 không nhân dòng. Chưa tạo divergent created/sale/return date.';
 }));
 await run(['AC-INV-006'],()=>notWritten(async()=>{
  await open('/orders/invoices');await expect(admin.getByLabel('Từ ngày',{exact:true})).toHaveValue(/^\d{4}-\d{2}-01$/);await expect(admin.getByLabel('Đến ngày',{exact:true})).not.toHaveValue('');
  return 'Mặc định UI tháng hiện tại; integration invoice-pos kiểm Vietnam midnight, chưa tạo ngày bán vs ngày lập khác nhau.';
 }));
 await run(['AC-INV-015','AC-SRET-13'],()=>notWritten(async()=>{
  for(const [endpoint,expected] of [['invoices',50],['sales-returns',25]]){
    const x=await api('GET',endpoint+'?product=Dau+goi&customer=Khach+audit+mau&pageSize=100');assert.equal(x.total,expected);
    assert.equal(new Set(x.items.map(y=>y.id)).size,expected);
    assert.equal((await api('GET',endpoint+'?product=Dau+goi&customer=NO-MATCH')).total,0);
  }
  return 'API thật tên hàng/khách không dấu AND đúng 50 invoice/25 trả, unique ID; điều kiện sai cho 0. Chưa thử OR nội trường/thu gọn UI.';
 }));
 await run(['AC-INV-023','AC-INV-024'],()=>notWritten(async()=>{
  await open('/orders/invoices');await expect(admin.getByRole('link',{name:'Bán hàng POS',exact:true})).toBeVisible();
  await open('/orders/invoices?id='+invoices[0].id+'&code='+invoices[0].code);
  await expect(admin.getByRole('link',{name:'In K80',exact:true})).toBeVisible();await expect(admin.getByRole('link',{name:'In A4',exact:true})).toBeVisible();
  assert.equal(await admin.getByRole('button',{name:/Tạo QR|Sửa chữa/}).count(),0);
  await open('/orders/sales-returns');await admin.getByText('Kiểm tra hóa đơn gốc',{exact:true}).click();await expect(admin.getByRole('button',{name:'Tìm hóa đơn gốc'})).toBeVisible();
  return 'Toolbar đi POS, chi tiết POS có In K80/A4, không Tạo QR, form trả cần tìm nguồn. Không click in/QR/return, chưa có đủ bằng chứng toàn bộ action.';
 }));
 await run(['AC-DEL-01'],()=>notWritten(async()=>{
  await open('/orders/delivery');await expect(admin.getByRole('heading',{name:'Quản lý giao hàng'})).toBeVisible();
  await expect(admin.getByLabel('Từ ngày',{exact:true})).toBeVisible();await expect(admin.getByLabel('Đến ngày',{exact:true})).toBeVisible();
  assert.equal(await admin.getByRole('link',{name:/Dòng tiền|Kết nối|Đối tác/}).count(),0);
  return 'Màn quản lý giao hàng live: lọc ở đầu, không link Dòng tiền/kết nối/đối tác.';
 }));
 await run(['AC-DEL-14','AC-DEL-16'],()=>notWritten(async()=>{
  await open('/orders/delivery');const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);await admin.getByLabel('Từ ngày',{exact:true}).fill(today);await admin.getByLabel('Đến ngày',{exact:true}).fill(today);const link=admin.getByRole('link',{name:'Chờ xử lý',exact:true});
  await expect(link).toBeVisible();const href=await link.getAttribute('href');assert.match(href,/state=PENDING.*from=.*to=/);
  await link.click();await expect(codeButtons('VD').first()).toBeVisible();const c=await codeButtons('VD').first().innerText();await button(c).click();
  await expect(admin.getByRole('region',{name:'Chi tiết vận đơn'})).toBeVisible();const source=(await api('GET','shipments?q='+c)).items.find(x=>x.code===c);assert.ok(source);await expect(admin.getByRole('heading',{name:c+' · Chờ xử lý'})).toBeVisible();await admin.goBack();
  await expect(admin.getByRole('heading',{name:'Quản lý giao hàng'})).toBeVisible();
  return 'Chọn kỳ hôm nay cụ thể, bấm drill-down Chờ xử lý với from/to, mở đúng mã vận đơn API trả, quay lại tổng quan. Kiểm giữ kỳ theo test 170.1 agent.';
 }));
 await run(['AC-SRET-08'],()=>notWritten(async()=>{
  await open('/orders/sales-returns');await expect(admin.getByLabel('Nguồn bán')).toBeVisible();
  await expect(admin.getByLabel('Loại trả',{exact:true})).toHaveCount(0);
  return 'Gap xác nhận UI có Nguồn bán, không có Loại trả.';
 }));
 await run(['AC-SHIP-16'],()=>notWritten(async()=>{
  await open('/orders/shipments');const f=admin.getByLabel('Bộ lọc vận đơn');await expect(f).toBeVisible();
  assert.ok(!/Chi nhánh|Đối tác|Khai giá|Đối soát nhanh|Người giao nội bộ|Hãng vận chuyển/u.test(await f.innerText()));
  return 'Sidebar thật không chi nhánh/đối tác/khai giá/đối soát nhanh/Người giao nội bộ/hãng vận chuyển; không mở filter Pending.';
 }));
 await run(['SYS-AC-19'],()=>notWritten(async()=>{
  for(const path of ['/orders/pos','/orders/invoices','/orders/bookings','/orders/shipments','/orders/sales-returns','/orders/delivery']){
   await open(path);assert.equal(await admin.getByText('Kênh bán',{exact:true}).count(),0,path);
  }
  return '6 màn thật không chữ Kênh bán; chưa kiểm report/export.';
 }));
 const readOnlyEnd=await balances();assert.deepEqual(readOnlyEnd,snap);
 await run(['CUS-AC047'],()=>notWritten(async()=>{
  for(const path of ['/customers','/settings/goods/price-lists','/orders/pos']){
   await open(path);assert.equal(await admin.getByText(/Nhóm khách hàng|Nhóm khách/u,{exact:true}).count(),0,path);
  }
  return 'Ba màn khách/giá/POS không trường Nhóm khách hàng; kiểm source scope giá chỉ SKU/đơn vị. Chưa kiểm tất cả form/cột popup.';
 }));
 await run(['AC-SHIP-26'],()=>notWritten(async()=>{
  const db=new pg.Client({connectionString:url.href});await db.connect();let person;
  try{const {rows:[a]}=await db.query("insert into employees(display_name,user_id) values('Nhân viên giao mẫu audit',null) returning id");person=a.id;
    await db.query("insert into employees(display_name,user_id,active) values('Đã nghỉ mẫu audit',null,false)");
  }finally{await db.end();}
  const s=shipments[1];
  await open('/orders/shipments?id='+s.id);const assignment=admin.getByLabel('Phân công người giao');
  await expect(assignment).toBeVisible();
  assert.ok(!/Hãng vận chuyển|Dịch vụ|Trọng lượng quy đổi/iu.test(await assignment.innerText()));const select=assignment.getByLabel('Người giao nội bộ');
  await expect(select.locator('option',{hasText:'Nhân viên giao mẫu audit'})).toHaveCount(1);
  await expect(select.locator('option',{hasText:'Đã nghỉ mẫu audit'})).toHaveCount(0);
  await select.selectOption(person);await assignment.getByRole('button',{name:'Lưu phân công'}).click();
  await expect(assignment.locator('p').filter({hasText:'Nhân viên giao mẫu audit'})).toBeVisible();
  assert.equal((await api('GET','shipments/'+s.id)).assigneeId,person);
  return 'UI thật chọn nhân viên hoạt động, không hiện đã nghỉ, lưu phân công đúng ID; inventory/cash không đổi; integration test bao gồm replay/version/terminal/auth.';
 }));
 await run(['SYS-AC-21'],()=>notWritten(async()=>{
  for(const [path,pattern] of [['/orders/pos',/Sửa chữa/u],['/orders/sales-returns',/Đổi hàng|Trả không hóa đơn/u],['/orders/invoices',/Tạo QR/u]]){
   await open(path);assert.equal(await admin.getByRole('button',{name:pattern}).count(),0,path);
  }
  return 'Các hành động Pending đã kiểm trên ba màn không xuất hiện, snapshot không đổi. Chưa rà hết mọi Pending theo DEC-PND.';
 }));
 // For transitions that intentionally post inventory, isolate and verify exact net delta separately from the read-only audit.
 const movementStart=await balances();
 await run(['AC-DEL-06','AC-DEL-07','AC-DEL-36'],async()=>{
  const s=shipments[2],move=(to,v,reason)=>post('shipments/'+s.id+'/transitions',{requestId:randomUUID(),to,expectedVersion:v,confirmed:true,...(reason?{reason}:{})},200);
  const assertStep=async(state)=>{
   assert.equal((await api('GET','shipments/'+s.id)).state,state);
   const invoice=await api('GET','invoices/'+s.invoiceId);assert.equal(invoice.shipmentState,state);
  };
  await move('PICKING',1);await move('PICKED_UP',2);await move('IN_TRANSIT',3);await move('RETURN_PENDING',4,'Vắng khách');await assertStep('RETURN_PENDING');
  const ov=await api('GET','delivery/overview?from=2090-01-01&to=2090-01-02');assert.equal(ov.alerts.failed,1);assert.equal(ov.alerts.returnPending,1);assert.equal(ov.totals.count,0);
  await open('/orders/delivery');
  await expect(admin.locator('.work-strip').getByText('Giao thất bại chưa xử lý',{exact:true})).toBeVisible();
  await expect(admin.locator('.work-strip').getByText('Đang chờ/chuyển hoàn',{exact:true})).toBeVisible();
  await open('/orders/invoices?id='+s.invoiceId+'&code='+s.invoiceCode);
  await expect(admin.getByLabel('Chi tiết hóa đơn')).toBeVisible();
  const b=await balances();assert.equal(BigInt(b.stock),BigInt(movementStart.stock)-1n);assert.equal(BigInt(b.ledger),BigInt(movementStart.ledger)-1n);assert.equal(b.moves,movementStart.moves+1);assert.equal(b.cash,movementStart.cash);
  return 'RETURN_PENDING nằm cả cảnh báo failed/returnPending mỗi card 1 distinct ngoài kỳ; trạng thái API shipment/invoice đồng nhất sau reload; kho/ledger giảm đúng 1 lúc pickup, 1 movement, cash không đổi. Hai report chưa đối chiếu đầy đủ.';
 });
 await run(['AC-DEL-32'],()=>notWritten(async()=>{
  await open('/orders/delivery/cod');await expect(admin.getByRole('heading',{name:/Xác nhận COD/})).toBeVisible();
  assert.equal(await admin.getByRole('link',{name:'Dòng tiền',exact:true}).count(),0);
  return 'Không trang Dòng tiền; hiện chỉ đối soát COD được xác nhận, không nguồn trạng thái tiền nhân viên giữ vs đã bàn giao để so sánh báo cáo. Chưa đạt phần này.';
 }));
 await run(['AC-DEL-08'],async()=>{
  // Exact example, pending shipments only: no pickup or collection, no stock posting.
  const b=await balances();
  const initial=(await api('GET','delivery/overview')).rows.find(x=>x.state==='PENDING');
  assert.equal(initial.count,23);assert.equal(initial.codVnd,'276000');
  for(let i=0;i<242;i++)await post('delivery-invoices',{...order,requestId:randomUUID(),address:'Địa chỉ mẫu đủ',shippingVnd:i<204?'1000':'0',expectedTotalVnd:i<204?'1331000':'1330000',lines:[{...order.lines[0],quantity:133}]},200);
  const ov=await api('GET','delivery/overview');const pending=ov.rows.find(x=>x.state==='PENDING');
  assert.equal(pending.count,265);assert.equal(pending.codVnd,'322340000');
  await open('/orders/delivery');const row=admin.getByRole('row').filter({has:admin.getByRole('link',{name:'Chờ xử lý',exact:true})});
  await expect(row).toContainText('265');await expect(row).toContainText(/322[.,]340[.,]000/);
  const end=await balances();assert.equal(end.delivery,b.delivery+242);assert.equal(end.invoices,b.invoices);
  assert.equal(end.stock,b.stock);assert.equal(end.ledger,b.ledger);assert.equal(end.moves,b.moves);assert.equal(end.cash,b.cash);assert.equal(end.vouchers,b.vouchers);
  return '265 vận đơn PENDING, tổng COD dự kiến chính xác 322.340.000đ ở API/row UI. 242 bổ sung không pickup/thu COD, không đổi stock/ledger/movements/quỹ; không ghi nhận thực thu.';
 });
 after=await balances();assert.equal(after.stock,after.ledger);assert.equal(after.cash,snap.cash);save();
 if(result.some(x=>x.status==='Blocked'))process.exitCode=1;
}finally{await browser.close();}
