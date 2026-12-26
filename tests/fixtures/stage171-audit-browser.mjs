import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { chromium, expect } from '@playwright/test';

const origin='http://localhost:5197';
assert.equal(process.env.APP_ORIGIN,origin);
const url=new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1'); assert.equal(url.port,'55517'); assert.equal(url.pathname,'/mya_171_audit_test');
const report=process.argv[2];
mkdirSync(dirname(report),{recursive:true});
const browser=await chromium.launch({headless:true});
const context=async(token,width=1440)=>{
 assert.ok(token);
 const c=await browser.newContext({baseURL:origin,acceptDownloads:true,viewport:{width,height:900},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await c.addCookies([{name:'mya_session',value:token,url:origin}]);return c;
};
const ac=await context(process.env.MYA_171_AUDIT_ADMIN),bc=await context(process.env.MYA_171_AUDIT_SECOND),sc=await context(process.env.MYA_171_AUDIT_STAFF);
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
 const {rows:[row]}=await db.query("select (select sum(on_hand)::text from stock_balances) stock,(select sum(delta)::text from stock_movements) ledger,(select count(*)::int from stock_movements) moves,(select sum(amount_vnd)::text from cashbook_cash_entries) cash,(select count(*)::int from cashbook_cash_entries) vouchers,(select count(*)::int from sales_pos_invoices) invoices,(select count(*)::int from sales_pos_returns) returns,(select count(*)::int from delivery_invoices) delivery,(select count(*)::int from bookings) bookings,(select count(*)::int from customers) customers,(select count(*)::int from suppliers) suppliers,(select count(*)::int from purchase_receipts) receipts,(select count(*)::int from purchase_returns) purchaseReturns,(select count(*)::int from stocktakes) stocktakes,(select count(*)::int from customer_debt_receipts) customerDebtReceipts,(select count(*)::int from supplier_debt_operations) supplierDebtOps");return row;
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
 const unit=await post('units',{name:'Hộp mẫu audit 171'});
 const category=await post('catalog-settings/categories',{name:'Nhóm mẫu audit 171'});
 const product=await post('products',{sku:'AUD171-SKU',name:'Dầu gội mẫu audit',baseUnitId:unit.id,categoryId:category.id,salePriceVnd:10000});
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
 for(const [sku,name,price] of [['AUD171-A','Sản phẩm mẫu A',50000],['AUD171-B','Sản phẩm mẫu B',9000],['AUD171-ZERO','Sản phẩm không đồng',0]]){
  specialProducts.push(await post('products',{sku,name,baseUnitId:unit.id,categoryId:category.id,salePriceVnd:price}));
 }
 const extraReceipt=await post('purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier.id,lines:specialProducts.map(p=>({productId:p.id,unitId:unit.id,quantity:20,unitPriceMinor:'1000'}))});
 await post('purchase-receipts/'+extraReceipt.id+'/post',{expectedVersion:extraReceipt.version,operationId:randomUUID(),paidVnd:'0'},200);
 const returnSourceInvoice=await post('pos/checkout',{requestId:randomUUID(),warehouseId,customerId:customers[1].id,expectedTotalVnd:'759000',cashTenderVnd:'759000',bankVnd:'0',confirmed:true,lines:specialProducts.slice(0,2).map((p,i)=>({productId:p.id,unitId:unit.id,quantity:i===0?15:1,expectedFactor:1,expectedUnitPriceVnd:i===0?'50000':'9000'}))},200);
 const returnSource=await api('GET','invoices/'+returnSourceInvoice.id+'/sales-return-options');

 // Real draft rows for export-only checks; these must not post stock or money.
 const seedDb=new pg.Client({connectionString:url.href});await seedDb.connect();
 try{
   const {rows:[source]}=await seedDb.query('select id from purchase_receipt_lines where receipt_id=$1 and product_id=$2',[receipt.id,product.id]);
   assert.ok(source);
   await post('purchase-returns',{requestId:randomUUID(),receiptId:receipt.id,lines:[{receiptLineId:source.id,quantity:1}]});
   const {rows:[balance]}=await seedDb.query('select version,on_hand from stock_balances where warehouse_id=$1 and product_id=$2',[warehouseId,product.id]);
   await post('stocktakes',{requestId:randomUUID(),note:'Mẫu audit',lines:[{productId:product.id,version:balance.version,actual:balance.on_hand}]});
 }finally{await seedDb.end();}

 seed={customers:customers.length,bookings:bookings.length,shipments:shipments.length,invoices:invoices.length+shipments.length+1,returns:returns.length};
 before=await balances();assert.equal(before.stock,before.ledger);save();
 await open('/customers');await expect(codeButtons('KH').first()).toBeVisible({timeout:30000});


 const snap=await balances();
 const order={requestId:randomUUID(),warehouseId,customerId:customers[1].id,recipient:'Nhận mẫu',phone:'0900001710',address:'',shippingVnd:'0',expectedTotalVnd:'10000',confirmed:true,lines:[{productId:product.id,unitId:unit.id,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]};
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


 const noGroup=async(p=admin)=>assert.doesNotMatch(await p.locator('body').innerText(),/Nhóm khách hàng|Nhóm khách\b/iu);
 const noChannel=async(p=admin)=>assert.doesNotMatch(await p.locator('body').innerText(),/Kênh bán/iu);
 const deny=async(method,path,data,p=admin,statuses=[400,403,404,409,422])=>{
   const r=await request(method,path,data,p);assert.ok(statuses.includes(r.status()),path+' '+r.status()+' '+await r.text());
 };
 const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 // Add a real secondary price list without customer targeting; audit its forms, matrix and POS.
 const list=await post('price-lists',{name:'Giá phụ mẫu audit',active:true});
 let testBank;
 await run(['CUS-AC047'],()=>notWritten(async()=>{
   await open('/customers');await expect(codeButtons('KH').first()).toBeVisible();await noGroup();
   await button('Cấu hình cột').click();await expect(admin.getByRole('dialog',{name:'Cấu hình cột khách hàng'})).toBeVisible();await noGroup();await admin.keyboard.press('Escape');
   await button('Thêm khách hàng').click();await expect(admin.getByRole('dialog')).toBeVisible();await noGroup();
   await open('/customers?id='+customer.id);await expect(admin.getByLabel('Hồ sơ khách hàng')).toBeVisible();await button('Sửa hồ sơ').click();await noGroup();
   await open('/settings/goods/price-lists');await expect(admin.getByRole('row').filter({hasText:list.name})).toBeVisible();
   await noGroup();await button('Xem mặt hàng').click();await expect(admin.getByLabel('Mặt hàng bảng '+list.name)).toBeVisible();await noGroup();await button('Đóng mặt hàng').click();
   await admin.getByLabel('So sánh bảng '+list.name).check();await noGroup();await admin.getByLabel('Dùng công thức khởi tạo').check();await noGroup();
   await open('/orders/pos');await expect(admin.getByRole('combobox',{name:/^Bảng giá/u})).toBeVisible();await noGroup();
   await button('Thêm khách').click();await expect(admin.getByRole('dialog')).toBeVisible();await noGroup();
   await deny('POST','customers/search',{status:'all',customerGroupId:randomUUID()},admin,[400,422]);
   await deny('POST','price-lists',{name:'Từ chối nhóm mẫu',active:true,customerGroupId:randomUUID()},admin,[400,422]);
   return 'Khách hàng: bộ lọc/cột/thêm/sửa; giá: tạo/công thức/dòng/matrix; POS: bảng giá/thêm khách; API từ chối customerGroupId.';
 }));
 await run(['AC-INV2-01','AC-INV2-19','AC-INV2-33'],()=>notWritten(async()=>{
   await open('/orders/pos');const group=admin.getByRole('group',{name:'Chế độ'});
   const tabs=admin.getByRole('navigation',{name:'Hóa đơn đang lập'});
   for(const width of [390,768,1440]){
     await admin.setViewportSize({width,height:900});
     for(const mode of ['Bán thường','Bán nhanh','Bán giao hàng']){
       await group.getByRole('button',{name:mode,exact:true}).click();
       await expect(tabs).toBeVisible();
       await admin.keyboard.press('F3');await expect(admin.getByRole('searchbox',{name:'Hàng hóa (F3)'})).toBeFocused();
       await admin.keyboard.press('F4');await expect(admin.getByLabel('Khách hàng (F4)')).toBeFocused();
       await expect(admin.getByLabel('Ghi chú hóa đơn')).toBeVisible();
       await expect(admin.getByLabel('Giảm giá toàn phiếu - loại')).toBeVisible();
       if(mode==='Bán nhanh')await expect(admin.locator('.pos-catalog')).toHaveCount(0);
       else await expect(admin.getByLabel('Hàng có thể chọn')).toBeVisible();
       if(mode==='Bán giao hàng'){
         await expect(admin.getByLabel('Hóa đơn giao hàng')).toBeVisible();
         for(const name of ['Người nhận','Điện thoại nhận','Dự kiến giao (giờ Việt Nam)'])await expect(admin.getByLabel(name,{exact:true})).toBeVisible();
         await expect(admin.getByLabel('Thanh toán',{exact:true})).toHaveCount(0);
       }else{
         await expect(admin.getByLabel('Hóa đơn giao hàng')).toHaveCount(0);
         await expect(admin.getByLabel('Thanh toán')).toBeVisible();
         await expect(admin.getByLabel('Tiền mặt khách đưa')).toBeVisible();
       }
       if(width===1440&&mode!=='Bán nhanh'){const cart=await admin.locator('.pos-lines').boundingBox(),catalog=await admin.locator('.pos-catalog').boundingBox(),payment=await admin.locator('.pos-pay').boundingBox();assert.ok(cart.x+cart.width<=catalog.x+1&&catalog.x+catalog.width<=payment.x+1);}
     }
   }
   return '3 mode x 3 widths; F3/F4, tab giỏ chung, ghi chú/tổng/giảm/thu, danh mục và giao nhận theo mode; desktop giỏ trái, danh mục và thanh toán phải. Tách dòng đã Hoãn DEC-170-001.';
 }));
 await run(['AC-INV2-03'],()=>notWritten(async()=>{
   await open('/orders/pos');const toolbar=admin.locator('.pos-top');await expect(toolbar).toBeVisible();
   assert.doesNotMatch(await toolbar.innerText(),/Sửa chữa|Đặt hàng/u);
   assert.equal(await toolbar.getByRole('link',{name:/Sửa chữa|Đặt hàng/u}).count(),0);
   assert.equal(await toolbar.getByRole('button',{name:/Sửa chữa|Đặt hàng/u}).count(),0);
   return 'Toolbar và nút/link thực không kích hoạt Đặt hàng/Sửa chữa. Không có menu lối tắt riêng: tiêu chí là không mở nghiệp vụ ngoài scope.';
 }));
 await run(['AC-INV2-36'],async()=>{
   const opts=await api('GET','pos/options',undefined,200,staff);assert.equal(opts.banks.length,0);
   await open('/orders/pos',staff);await button('Bán nhanh',staff).click();await addProduct(staff);
   await staff.getByLabel('Chuyển khoản đã nhận').fill('10000');
   await staff.getByLabel('Xác nhận khoản tiền đã nhận').check();
   await expect(staff.getByLabel('Tài khoản nhận').locator('option')).toHaveCount(1);
   await expect(button('Ghi nhận hóa đơn',staff)).toBeDisabled();
   assert.equal(await staff.getByRole('button',{name:/QR|Thêm ngân hàng|Sửa ngân hàng/u}).count(),0);
   const b=await balances();
   await deny('POST','cashbook/accounts',{kind:'BANK',bankCode:'VCB',bankNumber:'000171',holder:'Mẫu',name:'Mẫu'},staff,[403]);
   const account=await api('GET','cashbook/accounts');
   // PATCH access is evaluated before parsing input; use real cash account ID and no valid bank exists.
   const cashId=account.accounts[0].id;
   await deny('PATCH','cashbook/accounts/'+cashId,{name:'Không được sửa'},staff,[403]);
   assert.deepEqual(await api('GET','cashbook/accounts'),account);
   assert.deepEqual(await balances(),b);
   await staff.getByLabel('Chuyển khoản đã nhận').fill('0');await staff.getByLabel('Tiền mặt khách đưa').fill('10000');await staff.getByLabel('Xác nhận khoản tiền đã nhận').check();
   await button('Ghi nhận hóa đơn',staff).click();await expect(staff.getByRole('status').filter({hasText:/Đã lưu HD/})).toBeVisible();
   const end=await balances();assert.equal(end.invoices,b.invoices+1);assert.equal(BigInt(end.cash),BigInt(b.cash)+10000n);assert.equal(BigInt(end.stock),BigInt(b.stock)-1n);assert.equal(end.stock,end.ledger);assert.equal(end.moves,b.moves+1);
   testBank=await post('cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000171',holder:'Mẫu',name:'Mẫu ngân hàng audit',note:'',isDefault:false});
   const withBank=await api('GET','cashbook/accounts');
   await deny('PATCH','cashbook/accounts/'+testBank.id,{requestId:randomUUID(),expectedVersion:testBank.version,name:'Không được sửa',note:'',active:true,isDefault:false,bankCode:'VCB',bankNumber:'000172',holder:'Mẫu'},staff,[403]);
   assert.deepEqual(await api('GET','cashbook/accounts'),withBank);
   assert.deepEqual(await balances(),end);
   return 'Staff thật không bank: chuyển khoản blocked/QR không có, POST+PATCH 403. Bán tiền mặt qua UI thực: 1 hóa đơn, +10.000 quỹ, -1 tồn, ledger khớp. Admin thêm bank mẫu sau đó, Staff PATCH đúng ID ngân hàng 403; cấu hình và quỹ không đổi.';
 });
 await run(['AC-INV-001','AC-INV-006','AC-SRET-01'],()=>notWritten(async()=>{
   for(const [path,prefix,endpoint] of [['/orders/invoices','HD','invoices'],['/orders/sales-returns','TH','sales-returns']]){
     await open(path);const codes=codeButtons(prefix);await expect(codes).toHaveCount(20);
     const base=await api('GET',endpoint+'?pageSize=100');
     const sorted=[...base.items].sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt)||b.id.localeCompare(a.id));
     assert.deepEqual(base.items.map(x=>x.id),sorted.map(x=>x.id));
     assert.deepEqual(await codes.allTextContents(),base.items.slice(0,20).map(x=>x.code));
     const size=admin.getByRole('combobox',{name:'Hiển thị số dòng mỗi trang'});
     for(const n of [10,50,100]){await size.selectOption(String(n));await expect(codes).toHaveCount(Math.min(n,base.total));const c=await codes.allTextContents();assert.deepEqual(c,base.items.slice(0,n).map(x=>x.code));assert.equal(new Set(c).size,c.length);}
     await expect(admin.getByLabel('Từ ngày',{exact:true})).toHaveValue(today.slice(0,7)+'-01');
     await admin.getByLabel('Từ ngày',{exact:true}).fill(today);await admin.getByLabel('Đến ngày',{exact:true}).fill(today);
     if(prefix==='TH')await button('Lọc phiếu').click();
     const sameDay=await api('GET',endpoint+'?from='+today+'&to='+today+'&pageSize=100');
     assert.equal(sameDay.total,base.total);await expect(codes).toHaveCount(base.total);
     await admin.getByLabel('Từ ngày',{exact:true}).fill('2090-01-01');await admin.getByLabel('Đến ngày',{exact:true}).fill('2090-01-02');
     if(prefix==='TH')await button('Lọc phiếu').click();await expect(codes).toHaveCount(0);
   }
   const past='2000-01-01T00:00:00.000Z',baseOrder={requestId:randomUUID(),warehouseId,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:order.lines};
   for(const field of ['createdAt','completedAt','saleDate'])await deny('POST','pos/checkout',{...baseOrder,[field]:past},admin,[400,422]);
   for(const field of ['createdAt','completedAt','saleDate'])await deny('POST','delivery-invoices',{...order,requestId:randomUUID(),address:'Mẫu đủ',[field]:past},admin,[400,422]);
   for(const field of ['createdAt','completedAt','returnDate'])await deny('POST','sales-returns',{invoiceId:returnSourceInvoice.id,requestId:randomUUID(),expectedValueVnd:'759000',confirmedSellable:true,reason:'Mẫu',lines:returnSource.lines.map(l=>({invoiceLineId:l.invoiceLineId,quantity:l.quantityRemaining})),[field]:past},admin,[400,422]);
   const db=new pg.Client({connectionString:url.href});await db.connect();
   try{
     const {rows}=await db.query("select table_name,column_name from information_schema.columns where table_name in ('sales_pos_invoices','sales_pos_returns','delivery_invoices','delivery_sales_returns') and column_name in ('created_at','completed_at','posted_at','sale_date','return_date') order by table_name,column_name");
     assert.deepEqual(rows,[{table_name:'delivery_invoices',column_name:'created_at'},{table_name:'delivery_sales_returns',column_name:'posted_at'},{table_name:'sales_pos_invoices',column_name:'completed_at'},{table_name:'sales_pos_returns',column_name:'completed_at'}]);
   }finally{await db.end();}
   return 'Fixture 52 hóa đơn/25 trả (gồm Staff sale), 20/10/50/100 chính xác từng ID theo timestamp DESC/ID DESC; tháng VN/ngày hiện tại đúng, kỳ tương lai 0. POST giả ngày bị 400/422, schema chỉ một timestamp nghiệp vụ mỗi nguồn; DEC-PND-001.';
 }));
 await run(['AC-INV-015','AC-SRET-13'],()=>notWritten(async()=>{
   for(const [path,prefix,endpoint,filterLabel] of [['/orders/invoices','HD','invoices','Bộ lọc hóa đơn'],['/orders/sales-returns','TH','sales-returns','Bộ lọc phiếu trả']]){
     await open(path);const codes=codeButtons(prefix),aside=admin.getByLabel(filterLabel);await expect(aside).toBeVisible();
     await admin.getByRole('combobox',{name:'Hiển thị số dòng mỗi trang'}).selectOption('100');
     for(const [p,c] of [['Dau goi','Khach audit mau'],[product.sku,customers[0].code],['Dau goi','NO-MATCH']]){
       await aside.getByLabel('Mã / tên hàng').fill(p);await aside.getByLabel('Mã / tên khách').fill(c);
       if(prefix==='TH')await button('Lọc phiếu').click();
       const x=await api('GET',endpoint+'?product='+encodeURIComponent(p)+'&customer='+encodeURIComponent(c)+'&pageSize=100');
       await expect(codes).toHaveCount(x.total);assert.deepEqual(await codes.allTextContents(),x.items.map(y=>y.code));assert.equal(new Set(x.items.map(y=>y.id)).size,x.total);
       if(c==='NO-MATCH')assert.equal(x.total,0);
       if(c===customers[0].code)assert.equal(x.total,prefix==='HD'?2:1);
       await admin.getByRole('button',{name:/^Bộ lọc/}).click();await expect(aside).toBeHidden();
       await admin.getByRole('button',{name:/^Bộ lọc/}).click();await expect(aside.getByLabel('Mã / tên hàng')).toHaveValue(p);await expect(aside.getByLabel('Mã / tên khách')).toHaveValue(c);
     }
   }
   return 'UI và API đồng nhất tên không dấu, mã SKU/mã khách, OR trong trường (mã hoặc tên), AND giữa trường, sai 0; unique ID và thu gọn/mở giữ điều kiện.';
 }));
 await run(['AC-INV-023','AC-INV-024'],()=>notWritten(async()=>{
   await open('/orders/invoices');await expect(admin.getByRole('link',{name:'Bán hàng POS',exact:true})).toBeVisible();
   await admin.getByRole('link',{name:'Bán hàng POS',exact:true}).click();await expect(admin.getByRole('heading',{name:'Bán hàng POS'})).toBeVisible();
   await open('/orders/invoices?id='+returnSourceInvoice.id+'&code='+returnSourceInvoice.code);
   for(const f of ['K80','A4']){
     const link=admin.getByRole('link',{name:'In '+f,exact:true});await expect(link).toBeVisible();
     assert.ok((await link.getAttribute('href')).includes(returnSourceInvoice.id+'/print/'+f.toLowerCase()));
     await link.click();await expect(admin.locator('body')).toContainText(returnSourceInvoice.code);await admin.goBack();
   }
   assert.equal(await admin.getByRole('button',{name:/Tạo QR|Sửa chữa|VAT|Trả nhanh/u}).count(),0);
   await open('/orders/sales-returns');await admin.getByText('Kiểm tra hóa đơn gốc',{exact:true}).click();
   await expect(button('Tìm hóa đơn gốc')).toBeVisible();
   await admin.getByLabel('Mã hóa đơn gốc').fill('KHONG-TON-TAI');await button('Tìm hóa đơn gốc').click();
   await expect(admin.getByLabel('Hóa đơn nguồn').locator('option')).toHaveCount(1);
   await deny('POST','sales-returns',{requestId:randomUUID(),expectedValueVnd:'10000',confirmedSellable:true,reason:'Mẫu không nguồn',lines:[]},admin,[400,422]);
   await admin.getByLabel('Mã hóa đơn gốc').fill(returnSourceInvoice.code);await button('Tìm hóa đơn gốc').click();await admin.getByLabel('Hóa đơn nguồn').selectOption(returnSourceInvoice.id);
   await admin.getByLabel('Số lượng trả AUD171-A '+unit.name).fill('16');await admin.getByLabel('Lý do nhận trả').fill('Mẫu vượt lượng');await admin.getByLabel('Đã nhận hàng và xác nhận hàng còn bán được').check();await expect(button('Ghi nhận hàng trả')).toBeDisabled();
   await deny('POST','sales-returns',{invoiceId:returnSourceInvoice.id,requestId:randomUUID(),expectedValueVnd:'800000',confirmedSellable:true,reason:'Mẫu vượt lượng',lines:[{invoiceLineId:returnSource.lines[0].invoiceLineId,quantity:16}]},admin,[400,409,422]);
   await open('/orders/invoices/'+returnSourceInvoice.id+'/print/unknown');await expect(admin.getByRole('alert')).toContainText('Mẫu in không hợp lệ');
   return 'Toolbar Bán hàng POS chỉ mở cart; in đúng ID A4/K80, không QR/VAT/trả nhanh; form trả nguồn hóa đơn bắt buộc, API thiếu nguồn/vượt cap bị từ chối, UI vượt 16/15 bị khóa; mẫu in lạ blocked. Không ghi.';
 }));
 await run(['AC-SRET-08'],()=>notWritten(async()=>{
   await open('/orders/sales-returns');await expect(admin.getByLabel('Nguồn bán')).toBeVisible();
   await admin.getByText('Kiểm tra hóa đơn gốc',{exact:true}).click();
   const pending=/Đổi hàng|Trả không hóa đơn|Trả nhanh|Hoàn tiền riêng/u;
   assert.equal(await admin.getByRole('button',{name:pending}).count(),0);
   assert.equal(await admin.getByRole('link',{name:pending}).count(),0);
   return 'Bộ lọc Nguồn bán, không Loại trả; không kích hoạt 3 Pending. Cần đối chiếu kỳ vọng chính xác: không cung cấp picker Loại trả.';
 }));
 await run(['AC-DEL-32'],()=>notWritten(async()=>{
   await open('/orders/delivery');await expect(admin.getByRole('heading',{name:'Quản lý giao hàng'})).toBeVisible();
   const ov=await api('GET','delivery/overview');assert.equal(ov.totals.codReceivedVnd,null);assert.ok(ov.rows.every(x=>x.codReceivedVnd===null));
   await expect(admin.getByRole('columnheader',{name:'Thu thực tế'})).toBeVisible();assert.ok(await admin.getByText('Chưa có dữ liệu',{exact:true}).count()>0);
   assert.equal(await admin.getByRole('link',{name:'Dòng tiền',exact:true}).count(),0);
   await open('/orders/delivery/cod');await expect(admin.getByRole('heading',{name:/Xác nhận COD/})).toBeVisible();
   assert.equal(await admin.getByRole('link',{name:'Dòng tiền',exact:true}).count(),0);
   return 'COD dự kiến khác Thu thực tế null khi chưa có chứng từ. UI Chưa có dữ liệu, không Dòng tiền; không có nguồn nhân viên giữ/bàn giao, không tự đồng nhất.';
 }));
 await run(['AC-DEL-36'],async()=>{
   const s=shipments[0],b=await balances();
   await open('/orders/delivery');
   const row=(label)=>admin.getByRole('row').filter({has:admin.getByRole('link',{name:label,exact:true})});
   await expect(row('Chờ xử lý')).toBeVisible();
   const ov0=await api('GET','delivery/overview');assert.equal(ov0.rows.find(x=>x.state==='PENDING').count,25);
   // Use a non-financial transition so both reports and invoice share the single shipment state without posting.
   await open('/orders/shipments?id='+s.id);const update=admin.getByLabel('Cập nhật vận đơn');await update.getByLabel('Hành động').selectOption('PICKING');await update.getByLabel('Xác nhận cập nhật').check();await update.getByRole('button',{name:'Lưu trạng thái'}).click();await expect(admin.getByRole('heading',{name:s.code+' · Đang lấy hàng'})).toBeVisible();
   const invoice=await api('GET','invoices/'+s.invoiceId);assert.equal(invoice.shipmentState,'PICKING');
   await open('/orders/delivery');const ov=await api('GET','delivery/overview');
   assert.equal(ov.rows.find(x=>x.state==='PENDING').count,24);assert.equal(ov.rows.find(x=>x.state==='PICKING').count,1);
   await expect(row('Đang lấy hàng')).toContainText('1');
   const chart=admin.getByLabel('Biểu đồ trạng thái vận đơn');await expect(chart.locator('.delivery-legend').getByRole('link',{name:/Đang lấy hàng/})).toContainText('1');
   await row('Đang lấy hàng').getByRole('link',{name:'Đang lấy hàng',exact:true}).click();await expect(codeButtons('VD')).toHaveCount(1);await expect(button(s.code)).toBeVisible();
   assert.equal((await api('GET','shipments?state=PICKING')).items[0].id,s.id);
   await open('/orders/invoices?id='+s.invoiceId+'&code='+s.invoiceCode);await expect(admin.getByLabel('Chi tiết hóa đơn')).toBeVisible();
   const history=admin.locator('.delivery-steps details').first();await history.locator('summary').click();await expect(history.getByText('Đang lấy hàng',{exact:true})).toBeVisible();
   assert.deepEqual(await balances(),b);
   return 'UI đổi PENDING→PICKING; invoice.state API cùng state, chart và bảng tổng PENDING 25→24/PICKING 1, drilldown chỉ đúng ID, hóa đơn reload cùng state. Kho/quỹ/chứng từ không đổi; báo cáo chi tiết dùng Vận đơn trực tiếp, không trang riêng.';
 });

 await run(['AC-DEL-32-confirmed'],async()=>{
   assert.ok(testBank?.id);
   const s=shipments[1],b=await balances();
   for(const [i,to] of ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'].entries())await post('shipments/'+s.id+'/transitions',{requestId:randomUUID(),to,expectedVersion:i+1,confirmed:true},200);
   const unsettled=await api('GET','delivery/overview');assert.equal(unsettled.rows.find(r=>r.state==='DELIVERED').codReceivedVnd,null);
   assert.equal((await balances()).cash,b.cash);
   const input={reference:'Mẫu COD audit 171',requestId:randomUUID(),confirmed:true,accountId:testBank.id,rows:[{shipmentId:s.id,expectedVersion:5,netVnd:'11000',feeVnd:'1000'}]};
   const first=await post('delivery/cod',input,200),replay=await post('delivery/cod',input,200);assert.deepEqual(replay,first);
   const ov=await api('GET','delivery/overview');assert.equal(ov.rows.find(r=>r.state==='DELIVERED').codReceivedVnd,'12000');
   assert.equal(ov.totals.codReceivedVnd,'12000');assert.equal(ov.rows.find(r=>r.state==='PENDING').codReceivedVnd,null);
   await open('/orders/delivery');const r=admin.getByRole('row').filter({has:admin.getByRole('link',{name:'Giao thành công',exact:true})});await expect(r).toContainText(/12[.,]000/u);
   assert.doesNotMatch(await admin.locator('body').innerText(),/Tiền nhân viên đang giữ|Tiền đã bàn giao/u);
   const a=await balances();assert.equal(BigInt(a.stock),BigInt(b.stock)-1n);assert.equal(a.stock,a.ledger);assert.equal(a.moves,b.moves+1);assert.equal(BigInt(a.cash),BigInt(b.cash)+11000n);assert.equal(a.vouchers,b.vouchers+2);
   const db=new pg.Client({connectionString:url.href});await db.connect();
   try {
      const {rows}=await db.query("select entry_kind,amount_vnd::text from cashbook_cash_entries where account_id=$1 order by amount_vnd desc",[testBank.id]);
      assert.deepEqual(rows,[{entry_kind:'DELIVERY_COD',amount_vnd:'12000'},{entry_kind:'DELIVERY_COD_FEE',amount_vnd:'-1000'}]);
   }finally{await db.end();}
   return 'Giao thành công chưa quyết toán: chưa thu (null), tiền không đổi. Admin xác nhận gross 12k/net 11k/phí 1k một lần: báo cáo Thu thực tế 12k, ledger +11k qua 2 phiếu riêng; PENDING vẫn null. Không suy diễn tiền nhân viên giữ hoặc bàn giao.';
 });

 await run(['SYS-AC-19'],()=>notWritten(async()=>{
   for(const path of ['/','/customers','/products','/orders/pos','/orders/invoices','/orders/bookings','/orders/shipments','/orders/sales-returns','/orders/delivery','/orders/delivery/cod','/cashbook','/settings/goods/price-lists','/purchase/suppliers','/warehouse/receipts','/warehouse/receipts/new','/warehouse/purchase-returns','/inventory/stocktakes']){
     await open(path);await expect(admin.locator('h1').first()).toBeVisible();await noChannel();
   }
   for(const [endpoint,filters] of [['invoices',{}],['sales-returns',{}],['bookings',{}],['shipments',{}],['delivery/overview',{from:today,to:today}],['customers',{status:'all'}],['cashbook/vouchers',{}],['purchase-receipts',{}],['purchase-returns',{}],['suppliers',{}],['stocktakes',{}]]){
     const r=await request('POST',endpoint+'/export',{format:'csv',scope:'filtered',filters});assert.equal(r.status(),200,endpoint+' '+await r.text());assert.doesNotMatch(await r.text(),/Kênh bán|salesChannel|sales_channel/iu);
   }
   const productCsv=await request('POST','product-catalog/export',{format:'csv',filters:{}});assert.equal(productCsv.status(),200,await productCsv.text());assert.doesNotMatch(await productCsv.text(),/Kênh bán|salesChannel|sales_channel/iu);
   for(const mode of ['DAILY_SALES','DAILY_GOODS','DAILY_CASH','SALES_TIME','SALES_GROSS_PROFIT','SALES_RETURNS','GOODS_SALES']){
     await open('/reports?report='+mode);await expect(admin.getByRole('button',{name:'Xuất CSV'})).toBeEnabled();await noChannel();
     const report=await api('POST','reports/snapshots',{report:mode,from:today,to:today},201);
     assert.doesNotMatch(JSON.stringify(report),/Kênh bán|salesChannel|sales_channel/iu);
     const r=await request('POST','reports/snapshots/'+report.id+'/export',{format:'csv',orientation:'portrait'});assert.equal(r.status(),200,await r.text());assert.doesNotMatch(await r.text(),/Kênh bán|salesChannel|sales_channel/iu);
   }
   return '17 live màn, 12 CSV directory và cả 7 loại báo cáo thực + CSV không Kênh bán; Nguồn bán POS/DELIVERY là khác. Không ghi tiền/kho.';
 }));
 await run(['SYS-AC-21'],()=>notWritten(async()=>{
   const blocked=[
     ['/orders/bookings',/Gộp đơn|Kết thúc phiếu đặt/u],
     ['/orders/pos',/Sửa chữa|Tách dòng|Thêm hàng hóa|VAT|Giảm thuế/u],
     ['/orders/invoices',/Trả nhanh|Hoàn tiền riêng|Tạo QR|VAT|Trạng thái in/u],
     ['/orders/sales-returns',/Đổi hàng|Trả không hóa đơn|Trả nhanh|Hoàn tiền riêng/u],
     ['/orders/shipments?id='+shipments[1].id,/Mã đối soát|Tiền bồi hoàn|Tách vận đơn/u],
     ['/purchase/suppliers',/Import NCC|Nhập nhà cung cấp từ file/u],
     ['/warehouse/receipts/new',/Thiết lập giá/u],
     ['/warehouse/purchase-returns',/Trả hàng nhập không có phiếu nhập gốc|Trả không phiếu nhập/u],
     ['/inventory/stocktakes',/Tạo nhiều biến thể/u],
   ];
   for(const [path,pattern] of blocked){await open(path);assert.equal(await admin.getByRole('button',{name:pattern}).count(),0,path);assert.equal(await admin.getByRole('link',{name:pattern}).count(),0,path);}
   // Known documented unimplemented writes fail closed; only fixture IDs.
   for(const [path,data] of [['bookings/'+bookings[0].id+'/merge',{}],['bookings/'+bookings[0].id+'/finish',{}],['invoices/'+invoices[0].id+'/quick-return',{}],['invoices/'+invoices[0].id+'/qr',{}],['shipments/'+shipments[0].id+'/split',{}]])await deny('POST',path,data);
   return '9 màn live không có các thao tác Pending đã liệt kê; 5 POST chưa hỗ trợ trả 4xx, không đổi DB. Kết hợp unit schema để xác nhận chặn payload giả nghiệp vụ chưa có hợp đồng.';
 }));
 after=await balances();assert.equal(after.stock,after.ledger);save();
 if(result.some(x=>x.status==='Blocked'))process.exitCode=1;
}finally{await browser.close();}
