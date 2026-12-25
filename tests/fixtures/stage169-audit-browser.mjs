import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { chromium, expect } from '@playwright/test';

const origin='http://localhost:5187';
assert.equal(process.env.APP_ORIGIN,origin);
const url=new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1'); assert.equal(url.port,'55477'); assert.equal(url.pathname,'/mya_169_audit_test');
const report=process.argv[2];
mkdirSync(dirname(report),{recursive:true});
const browser=await chromium.launch({headless:true});
const context=async(token,width=1440)=>{
 assert.ok(token);
 const c=await browser.newContext({baseURL:origin,acceptDownloads:true,viewport:{width,height:900},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await c.addCookies([{name:'mya_session',value:token,url:origin}]);return c;
};
const ac=await context(process.env.MYA_169_AUDIT_ADMIN),bc=await context(process.env.MYA_169_AUDIT_SECOND),sc=await context(process.env.MYA_169_AUDIT_STAFF);
const admin=await ac.newPage(),second=await bc.newPage(),staff=await sc.newPage();
for(const p of [admin,second,staff])p.setDefaultTimeout(12000);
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
const csv=async()=>{
 await button('Xuất file').click();
 const dlg=admin.getByRole('dialog');await dlg.getByLabel('Định dạng').selectOption('csv');
 const download=admin.waitForEvent('download');
 await dlg.getByRole('button',{name:'Tải xuống',exact:true}).click();
 return readFileSync(await (await download).path(),'utf8');
};
const auditTag='AUD169';
const listSpecs=[
 {prefix:'KH',path:'/customers',region:'Hồ sơ khách hàng',search:'Tìm khách hàng',submit:true},
 {prefix:'DH',path:'/orders/bookings',region:'Chi tiết phiếu đặt',search:'Tìm phiếu đặt',submit:true},
 {prefix:'VD',path:'/orders/shipments',region:'Chi tiết vận đơn',search:'Mã vận đơn / hóa đơn'},
 {prefix:'HD',path:'/orders/invoices',region:'Chi tiết hóa đơn',search:'Mã hóa đơn'},
 {prefix:'TH',path:'/orders/sales-returns',region:'Chi tiết phiếu trả',search:'Mã phiếu trả',submit:true},
];
async function search(spec,q){
 const field=admin.getByRole('searchbox',{name:spec.search,exact:true});
 await field.fill(q);
 if(spec.submit)await field.press('Enter');
}
async function pageSelection(spec,expected,exportFile=true){
 const codes=codeButtons(spec.prefix);
 await open(spec.path);await expect(codes).toHaveCount(20);
 const a=await codes.allTextContents();
 await admin.getByRole('checkbox',{name:'Chọn '+a[0],exact:true}).check();
 await button('Trang sau').click();await expect(admin.getByLabel('Số trang')).toHaveValue('2');
 await expect(codes).toHaveCount(Math.min(expected-20,20));
 const b=await codes.allTextContents();
 assert.equal(new Set([...a,...b]).size,a.length+b.length);
 const next=b[0];await admin.getByRole('checkbox',{name:'Chọn '+next,exact:true}).check();
 await expect(admin.getByText(/^Đã chọn 2 /)).toBeVisible();
 if(exportFile){
   const out=await csv();
   assert.ok(out.includes(a[0])&&out.includes(next));
   // Compare exactly the exported document codes; linked source codes have different prefixes.
   const expectedCodes=[a[0],next].sort(), found=[...new Set(out.match(new RegExp(spec.prefix+'[0-9]+','gu'))??[])].sort();
   assert.deepEqual(found,expectedCodes);if(spec.prefix==='KH')assert.ok(!/CCCD|Căn cước|Mẫu địa chỉ|0000000000/iu.test(out));
 }
 await button('Trang trước').click();
 await expect(admin.getByRole('checkbox',{name:'Chọn '+a[0],exact:true})).toBeChecked();
 await search(spec,a[0]);await expect(admin.getByText(/^Đã chọn /)).toHaveCount(0);await expect(codes).toHaveCount(1);
 return 'Chọn trang 1/2 giữ 2 mã; '+(exportFile?'CSV đúng hai mã; ':'')+'đổi tìm xóa lựa chọn; không trùng trang.';
}
async function sizing(spec,expected){
 await open(spec.path);const codes=codeButtons(spec.prefix),size=admin.getByRole('combobox',{name:'Hiển thị số dòng mỗi trang'});
 await expect(codes).toHaveCount(20);
 for(const n of [10,50,100]){
  await size.selectOption(String(n));await expect(codes).toHaveCount(Math.min(n,expected));
  const values=await codes.allTextContents();assert.equal(new Set(values).size,values.length);
 }
 return '20 mặc định, 10/50/100 đúng số dòng và mã không trùng.';
}
async function inline(spec){
 await open(spec.path);const codes=codeButtons(spec.prefix);await expect(codes).toHaveCount(20);
 const [a,b]=await codes.allTextContents();
 if(await button(a).getAttribute('aria-expanded')==='true')await button(a).click();
 await admin.getByRole('checkbox',{name:'Chọn '+a,exact:true}).check();
 await button(a).click();await expect(button(a)).toHaveAttribute('aria-expanded','true');
 await button(b).click();await expect(button(b)).toHaveAttribute('aria-expanded','true');await expect(button(a)).toHaveAttribute('aria-expanded','false');
 await expect(admin.getByRole('checkbox',{name:'Chọn '+a,exact:true})).toBeChecked();
 if(spec.prefix==='HD'){await admin.getByRole('button',{name:'Đánh dấu '+a,exact:true}).click();await expect(admin.getByRole('button',{name:'Bỏ đánh dấu '+a,exact:true})).toBeVisible();await expect(button(a)).toHaveAttribute('aria-expanded','false');await expect(button(b)).toHaveAttribute('aria-expanded','true');}
 return 'Mở A rồi B, chỉ B còn mở; giữ nguyên checkbox A.';
}
async function searchEmpty(spec){
 await open(spec.path);const code=await codeButtons(spec.prefix).first().innerText();
 await search(spec,spec.prefix==='DH'?code.slice(2):code);await expect(codeButtons(spec.prefix)).toHaveCount(1);await expect(button(code)).toBeVisible();
 await search(spec,'NO-MATCH-AUD169');await expect(codeButtons(spec.prefix)).toHaveCount(0);await expect(admin.getByText(/Không có .*khớp bộ lọc|Không có .*phù hợp|Không tìm thấy|Chưa có phiếu đặt/u).first()).toBeVisible();
 if(spec.prefix==='VD')await expect(admin.getByText('0 vận đơn',{exact:true})).toBeVisible();
 return 'Tìm mã, mã không có trả empty và không hiện dòng.';
}
try{
 const unit=await post('units',{name:'Hộp mẫu audit 169'});
 const category=await post('catalog-settings/categories',{name:'Nhóm mẫu audit 169'});
 const product=await post('products',{sku:'AUD169-SKU',name:'Dầu gội mẫu audit',baseUnitId:unit.id,categoryId:category.id,salePriceVnd:10000});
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
 seed={customers:customers.length,bookings:bookings.length,shipments:shipments.length,invoices:invoices.length+shipments.length,returns:returns.length};
 before=await balances();assert.equal(before.stock,before.ledger);save();
 await open('/customers');await expect(codeButtons('KH').first()).toBeVisible({timeout:30000});
 const [cus,book,ship,inv,ret]=listSpecs;
 await run(['CUS-AC002','CUS-AC045'],()=>pageSelection(cus,25));
 await run(['AC-SHIP-05','AC-SHIP-06','AC-SHIP-09'],()=>pageSelection(ship,25));
 await run(['AC-SHIP-10'],async()=>{
  await open(ship.path);const codes=codeButtons('VD');await expect(codes).toHaveCount(20);
  const first=await codes.allTextContents();await button('Trang sau').click();await expect(codes).toHaveCount(5);
  const last=await codes.allTextContents();const expected=[...first,...last];assert.deepEqual(expected,[...expected].sort().reverse());
  await button('Trang trước').click();const out=await csv();
  assert.deepEqual([...new Set(out.match(/VD[0-9]+/gu))].sort(),[...expected].sort());
  return 'Không chọn dòng: CSV đúng toàn bộ 25 mã qua 2 trang; 20 mới nhất, tiếp 5, không trùng.';
 });
 await run(['AC-BOOK-02'],()=>sizing(book,25));
 await run(['AC-SHIP-04'],async()=>{
  const db=new pg.Client({connectionString:url.href});await db.connect();
  const ids=shipments.map(x=>x.id),original=(await db.query('select id,created_at from shipments where id=any($1::uuid[])',[ids])).rows;
  try{
   // Exact 25 distinct synthetic creation dates in one month, with a controlled
   // UTC timestamp offset that remains in the Vietnam calendar date.
   for(const [i,id] of ids.entries()) await db.query('update shipments set created_at=$2 where id=$1',[id,'2025-02-'+String(i+1).padStart(2,'0')+'T02:00:00Z']);
   const first=await api('GET','shipments?from=2025-02-01&to=2025-02-28'),next=await api('GET','shipments?from=2025-02-01&to=2025-02-28&page=2');
   assert.deepEqual([...first.items,...next.items].map(r=>r.id),ids.slice().reverse());
   await open(ship.path+'?from=2025-02-01&to=2025-02-28');const codes=codeButtons('VD');await expect(codes).toHaveCount(20);
   assert.deepEqual(await codes.allTextContents(),first.items.map(r=>r.code));
   await admin.getByRole('button',{name:'Trang sau',exact:true}).click();await expect(codes).toHaveCount(5);assert.deepEqual(await codes.allTextContents(),next.items.map(r=>r.code));
   for(const n of [10,50,100]){await admin.getByRole('combobox',{name:'Hiển thị số dòng mỗi trang'}).selectOption(String(n));await expect(codes).toHaveCount(Math.min(n,25));assert.equal(new Set(await codes.allTextContents()).size,Math.min(n,25));}
  }finally{for(const row of original)await db.query('update shipments set created_at=$2 where id=$1',[row.id,row.created_at]);await db.end();}
  return '25 ngày tạo khác nhau, thứ tự mới nhất 20+5 đúng API/UI, 10/50/100 không trùng; timestamp fixture được khôi phục.';
 });
 await run(['AC-SRET-02'],()=>sizing(ret,25));
 await run(['AC-BOOK-05'],()=>inline(book));
 await run(['AC-SHIP-07'],()=>inline(ship));
 await run(['AC-INV-004'],()=>inline(inv));
 await run(['AC-SRET-05'],()=>inline(ret));
 await run(['CUS-AC003-inline'],()=>inline(cus));
 await run(['AC-BOOK-11','AC-BOOK-14-empty'],()=>searchEmpty(book));
 await run(['AC-SHIP-08'],()=>searchEmpty(ship));
 await run(['AC-SRET-12','AC-SRET-15-empty'],()=>searchEmpty(ret));
  const errorCase=async(spec,endpoint)=>{
  await admin.route(url=>url.pathname==='/api/v1/'+endpoint,route=>route.fulfill({status:503,json:{detail:'Audit lỗi mạng tổng hợp'}}));
  try{await open(spec.path);await expect(admin.getByText('Audit lỗi mạng tổng hợp',{exact:true})).toBeVisible({timeout:30000});
    await expect(codeButtons(spec.prefix)).toHaveCount(0);}
  finally{await admin.unrouteAll({behavior:'wait'});}
  await open(spec.path);await expect(codeButtons(spec.prefix).first()).toBeVisible();
  return 'Lỗi 503 có thông báo riêng, không hiện dòng giả; bỏ lỗi tải lại dữ liệu thật.';
 };
 await run(['AC-BOOK-14-error'],()=>errorCase(book,'bookings'));
 await run(['AC-SRET-15-error'],()=>errorCase(ret,'sales-returns'));
 await run(['CUS-AC019'],async()=>{
  await open(cus.path);await button('Thêm khách hàng').click();
  await admin.getByLabel('Tên khách hàng').fill('Giữ nháp audit');
  admin.once('dialog',d=>d.dismiss());await button('Bỏ qua').click();
  await expect(admin.getByLabel('Tên khách hàng')).toHaveValue('Giữ nháp audit');
  admin.once('dialog',d=>d.accept());await button('Bỏ qua').click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  const found=await api('POST','customers/search',{q:'Giữ nháp audit'});
  assert.equal(found.total,0);return 'Hủy xác nhận bỏ thay đổi giữ nháp, xác nhận bỏ thì không tạo khách.';
 });
 await run(['CUS-AC013','CUS-AC017'],async()=>{
  const beforeCount=(await api('POST','customers/search',{status:'all'})).total;
  await post('customers',{requestId:randomUUID(),name:''},422);
  await post('customers',{requestId:randomUUID(),name:'Mẫu lỗi email',email:'not-email'},422);
  await post('customers',{requestId:randomUUID(),name:'Mẫu lỗi sinh nhật',birthDate:'2099-01-01'},422);
  const c1=await api('GET','customers/'+customers[0].id),c2=await api('GET','customers/'+customers[1].id);
  const r=await admin.request.patch('/api/v1/customers/'+c1.id,{headers:{origin},data:{name:c1.name,code:c2.code,expectedVersion:c1.version}});
  assert.ok([409,422].includes(r.status()),await r.text());
  assert.equal((await api('POST','customers/search',{status:'all'})).total,beforeCount);
  assert.equal((await api('GET','customers/'+c1.id)).code,c1.code);return 'API tên rỗng, email sai, ngày tương lai, sửa mã trùng đều từ chối, không thêm khách/đổi mã.';
 });
 await run(['CUS-AC015'],async()=>{
  const names=customers.map(x=>x.code);assert.equal(new Set(names).size,25);
  for(const c of customers)assert.match(c.code,/^KH[0-9]+$/u);
  // Customer 21 has booking/delivery obligations; check a newly created customer with no transactions.
  const fresh=await post('customers',{requestId:randomUUID(),name:'Khách mới kiểm nợ 0',});
  assert.ok(fresh.id&&!customers.some(x=>x.id===fresh.id));assert.ok(!names.includes(fresh.code));
  const d=await api('GET','customers/'+fresh.id);assert.equal(d.active,true);
  const list=await api('POST','customers/search',{q:fresh.code});
  assert.equal(list.total,1);assert.equal(list.items[0].debtVnd,'0');
  return 'Mã KH unique, id khác, active và nợ 0 trên khách mới không giao dịch.';
 });
 await run(['CUS-AC023'],async()=>{
  const created=shipments[0],old=await api('GET','shipments/'+created.id);
  assert.equal(old.address,'Địa chỉ vận đơn mẫu 0');
  const d=await api('GET','customers/'+customer.id);
  await api('PATCH','customers/'+customer.id,{expectedVersion:d.version,name:d.name,profileAddress:{addressLine:'Địa chỉ mẫu sau',provinceCode:'04',wardCode:'01273'}});
  const changed=await api('GET','shipments/'+created.id);
  assert.equal(changed.address,old.address);assert.equal(changed.recipient,old.recipient);assert.equal(changed.phone,old.phone);
  await open(ship.path+'?id='+created.id);
  await expect(admin.getByRole('region',{name:'Chi tiết vận đơn'})).toContainText('Địa chỉ vận đơn mẫu 0');
  await expect(admin.getByRole('region',{name:'Chi tiết vận đơn'})).not.toContainText('Địa chỉ mẫu sau');
  return 'Sửa địa chỉ hồ sơ qua PATCH, vận đơn cũ giữ đúng địa chỉ/recipient/phone cả API và detail UI.';
 });
 const preferences=async(path,dir)=>{
  const route='sales-list-preferences/'+dir;
  const a=await api('GET',route),b=await api('GET',route,undefined,200,second);
  const chosen=a.columns.filter(x=>x==='code');assert.ok(chosen.length);
  await open(path);await button('Cấu hình cột').click();
  const dlg=admin.getByRole('dialog');const checks=dlg.getByRole('checkbox');
  for(const check of await checks.all())if(await check.isChecked())await check.uncheck();
  await expect(dlg.getByRole('button',{name:'Lưu cột'})).toBeDisabled();
  await checks.first().check();await dlg.getByRole('button',{name:'Lưu cột'}).click();await expect(dlg).toHaveCount(0);
  const changed=await api('GET',route),other=await api('GET',route,undefined,200,second);
  assert.equal(changed.columns.length,1);assert.deepEqual(other.columns,b.columns);
  await open(path,second);await button('Cấu hình cột',second).click();
  const bdlg=second.getByRole('dialog');await expect(bdlg).toBeVisible();
  assert.equal(await bdlg.getByRole('checkbox',{checked:true}).count(),b.columns.length);
  await bdlg.getByRole('button',{name:'Hủy',exact:true}).click();
  await button('Cấu hình cột').click();await checks.nth(1).check();await dlg.getByRole('button',{name:'Hủy',exact:true}).click();
  assert.deepEqual((await api('GET',route)).columns,changed.columns);
  await api('PUT',route,{columns:a.columns});
  return 'Admin lưu 1 cột; zero không lưu được; Staff có quyền mở màn giữ cột B; Hủy nháp không ghi thay đổi A.';
 };
 await run(['CUS-AC011'],()=>preferences('/customers','CUSTOMER'));
 await run(['AC-SHIP-20'],()=>preferences('/orders/shipments','SHIPMENT'));
 await run(['AC-SHIP-12'],async()=>{
  const db=new pg.Client({connectionString:url.href});await db.connect();
  const ids=shipments.slice(0,3).map(x=>x.id),original=(await db.query('select id,created_at from shipments where id=any($1::uuid[])',[ids])).rows;
  try{
   for(const [i,date] of ['2025-01-30T02:00:00Z','2025-02-15T02:00:00Z','2025-03-01T02:00:00Z'].entries())await db.query('update shipments set created_at=$2 where id=$1',[ids[i],date]);
   const filtered=await api('GET','shipments?from=2025-02-01&to=2025-02-28');
   assert.deepEqual(filtered.items.map(x=>x.id),[ids[1]]);assert.equal(filtered.total,1);
   await open(ship.path+'?from=2025-02-01&to=2025-02-28');await expect(codeButtons('VD')).toHaveCount(1);
   await expect(button(filtered.items[0].code)).toBeVisible();
  }finally{for(const row of original)await db.query('update shipments set created_at=$2 where id=$1',[row.id,row.created_at]);await db.end();}
  return 'Ba vận đơn synthetic trước/trong/sau khoảng; API và UI chỉ đúng một mã trong khoảng; khôi phục timestamp fixture.';
 });
 await run(['AC-SHIP-38'],async()=>{
  const row=await api('GET','shipments/'+shipments[0].id,undefined,200,second);
  await open(ship.path+'?id='+row.id,second);await expect(second.getByRole('region',{name:'Chi tiết vận đơn'})).toBeVisible();
  await expect(second.getByRole('button',{name:'Xuất file',exact:true})).toHaveCount(0);
  await expect(second.getByRole('link',{name:'Xác nhận COD',exact:true})).toHaveCount(0);
  await expect(second.getByRole('button',{name:'Lưu trạng thái',exact:true})).toHaveCount(0);
  const check=async(path,data)=>{const r=await second.request.post('/api/v1/'+path,{headers:{origin},data});assert.equal(r.status(),403,await r.text());};
  await check('shipments/export',{format:'csv',scope:'selected',ids:[row.id]});
  await check('shipments/'+row.id+'/transitions',{requestId:randomUUID(),expectedVersion:row.version,confirmed:true,to:'PICKING'});
  const cod=await second.request.get('/api/v1/delivery/cod');assert.equal(cod.status(),403);
  return 'Staff view-only mở vận đơn, không có nút sửa/trạng thái/xuất/COD; API export, transition và COD đều 403.';
 });
 await run(['AC-INV-009'],async()=>{
  await open(inv.path);const sidebar=admin.getByRole('complementary',{name:'Bộ lọc hóa đơn'});
  await expect(sidebar).toBeVisible();await expect(sidebar).not.toContainText('Đối tác');await expect(sidebar).not.toContainText('Kênh bán');return 'Sidebar thật không có Đối tác/Kênh bán.';
 });
 await run(['AC-SHIP-16'],async()=>{
  await open(ship.path);const sidebar=admin.getByRole('complementary',{name:'Bộ lọc vận đơn'});
  await expect(sidebar).toBeVisible();for(const word of ['Chi nhánh','Đối tác','Khai giá','Đối soát nhanh'])await expect(sidebar).not.toContainText(word);
  return 'Bộ lọc thật không có chi nhánh/đối tác/khai giá/đối soát nhanh; chưa kiểm toàn bộ nội bộ Pending.';
 });
 await run(['AC-DEL-11'],async()=>{
  await open('/orders/delivery');await admin.getByLabel('Đến ngày').fill('2090-01-02');await admin.getByLabel('Từ ngày').fill('2090-01-01');
  const chart=admin.getByRole('region',{name:'Biểu đồ trạng thái vận đơn'});
  await expect(chart).toBeVisible();
  for(const metric of ['count','codVnd','shippingVnd']){
   await chart.getByLabel('Tiêu chí').selectOption(metric);
   await expect(admin.getByText('Không có giá trị trong kỳ cho tiêu chí này.')).toBeVisible();
   await expect(chart).not.toContainText(/NaN|Infinity/);
  }
  return 'Ba metric đều bằng 0; thông báo rỗng, không NaN/Infinity/chia 0.';
 });
 await run(['AC-CASH-014','AC-CASH-022'],async()=>{
  await open('/cashbook');
  const codes=admin.getByRole('button',{name:/^(PT|PC)[0-9]+$/u});
  await expect(codes.first()).toBeVisible();
  const [a,b]=await codes.allTextContents();
  await button(a).click();await expect(button(a)).toHaveAttribute('aria-expanded','true');
  await button(b).click();await expect(button(b)).toHaveAttribute('aria-expanded','true');await expect(button(a)).toHaveAttribute('aria-expanded','false');
  await admin.getByText('Ghi thu, chi hoặc chuyển quỹ',{exact:true}).click();
  const dlg=admin.getByRole('dialog');
  await dlg.getByLabel('Loại thu chi').selectOption('OTHER_RECEIPT');
  await dlg.getByLabel('Người nộp/nhận').fill('Mẫu bỏ qua');
  await dlg.getByLabel('Số tiền (₫)').fill('1000');
  await dlg.getByLabel('Diễn giải').fill('Mẫu hủy nháp');
  await dlg.getByRole('button',{name:'Bỏ qua',exact:true}).click();
  await dlg.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
  await expect(dlg).toHaveCount(0);
  return 'Mở A/B chỉ B mở; nhập form rồi Bỏ qua, snapshot quỹ không đổi.';
 });
 await run(['CUS-AC008-gap','CUS-AC010-gap'],async()=>{
  const r=await admin.request.post('/api/v1/customers/search',{headers:{origin},data:{gender:'MALE'}});
  assert.equal(r.status(),422);
  const area=await admin.request.post('/api/v1/customers/search',{headers:{origin},data:{provinceCode:'01'}});
  assert.equal(area.status(),422);
  await open('/customers');
  await expect(admin.getByRole('combobox',{name:'Giới tính',exact:true})).toHaveCount(0);
  await expect(admin.getByRole('combobox',{name:'Khu vực',exact:true})).toHaveCount(0);
  // Expected absence is a gap, not a pass for original criterion.
  return 'Xác minh thiếu hai bộ lọc UI và API trả 422 khi gửi gender/provinceCode; không coi Đạt theo tiêu chí gốc.';
 });
 after=await balances();assert.deepEqual(after,before);save();
 if(result.some(x=>x.status==='Blocked'))process.exitCode=1;
}finally{await browser.close();}
