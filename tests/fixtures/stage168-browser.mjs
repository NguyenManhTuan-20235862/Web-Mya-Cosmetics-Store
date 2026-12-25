import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { chromium, expect } from '@playwright/test';

const origin='http://localhost:52868';
assert.ok(process.env.MYA_168_ADMIN && process.env.MYA_168_STAFF);
assert.equal(process.env.APP_ORIGIN,origin);
assert.equal(new URL(process.env.DATABASE_URL).pathname,'/mya_168_test');
const report=process.argv[2];
mkdirSync(dirname(report),{recursive:true});
const browser=await chromium.launch({headless:true});
const context=async(token,width=1440)=>{
 const c=await browser.newContext({baseURL:origin,acceptDownloads:true,viewport:{width,height:900},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await c.addCookies([{name:'mya_session',value:token,url:origin}]);return c;
};
const ac=await context(process.env.MYA_168_ADMIN),sc=await context(process.env.MYA_168_STAFF);
const admin=await ac.newPage(),staff=await sc.newPage(),second=await ac.newPage();
admin.setDefaultTimeout(12000);staff.setDefaultTimeout(12000);second.setDefaultTimeout(12000);
const api=async(method,path,data,expected=200,page=admin)=>{
 const r=await page.request.fetch('/api/v1/'+path,{method,headers:{origin},...(data?{data}:{})});
 assert.equal(r.status(),expected,path+' '+await r.text());return r.json();
};
const post=(p,d,e=201)=>api('POST',p,d,e);
const result=[];
let seed,before,after;
const Pg=createRequire(resolve('apps/server/package.json'))('pg');
const balances=async()=>{const db=new Pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();try{const {rows:[row]}=await db.query("select (select sum(on_hand)::text from stock_balances) stock,(select sum(delta)::text from stock_movements) ledger,(select count(*)::int from stock_movements) moves,(select sum(amount_vnd)::text from cashbook_cash_entries) cash,(select sum(amount_vnd)::text from supplier_debt_ledger) debt,(select count(*)::int from purchase_receipts) receipts,(select count(*)::int from purchase_returns) returns");return row;}finally{await db.end();}};
const save=()=>writeFileSync(report,JSON.stringify({seed,before,after,result},null,2));
const run=async(keys,work)=>{
 let status='Đạt',detail='';
 try{detail=await work();}catch(e){status='Vướng';detail=String(e.stack??e).slice(0,1600);await admin.screenshot({path:report+'.'+keys[0]+'.png'}).catch(()=>{});}
 result.push({keys,status,detail});console.log(JSON.stringify({keys,status,detail}));save();
};
const open=(path,p=admin)=>p.goto(path,{waitUntil:'domcontentloaded'});
const home='/warehouse/receipts',ret='/warehouse/purchase-returns',sup='/purchase/suppliers';
const pn=()=>admin.getByRole('button',{name:/^PN[0-9]+$/u}),thn=()=>admin.getByRole('button',{name:/^THN[0-9]+$/u});
const detail=()=>admin.getByRole('region',{name:'Chi tiết phiếu nhập'});
const returnDetail=()=>admin.getByRole('region',{name:'Chi tiết phiếu trả'});
const discard=async()=>{admin.once('dialog',d=>d.accept());await admin.getByRole('link',{name:'Quay lại',exact:true}).click();};
const exportCsv=async()=>{
 await admin.getByRole('button',{name:'Xuất file',exact:true}).click();
 const dlg=admin.getByRole('dialog');await dlg.getByLabel('Định dạng').selectOption('csv');
 const dl=admin.waitForEvent('download');await dlg.getByRole('button',{name:'Tải xuống',exact:true}).click();
 return readFileSync(await (await dl).path(),'utf8');
};
try{
 const unit=await post('units',{name:'Hộp mẫu 168'}),category=await post('catalog-settings/categories',{name:'Nhóm mẫu 168'});
 const product=await post('products',{sku:'STAGE168-SKU',name:'Kem dưỡng mẫu 168',baseUnitId:unit.id,categoryId:category.id,salePriceVnd:10000});
 const supplier=await post('suppliers',{name:'Nhà cung cấp mẫu 168 A',requestId:randomUUID()});
 const supplierB=await post('suppliers',{name:'Nhà cung cấp mẫu 168 B',requestId:randomUUID()});
 const accounts=await api('GET','cashbook/accounts');const cash=(Array.isArray(accounts)?accounts:accounts.accounts).find(a=>a.kind==='CASH');
 await post('cashbook/vouchers',{requestId:randomUUID(),accountId:cash.id,direction:'receipt',amountVnd:'500000',confirmed:true,note:'Quỹ mẫu 168',counterparty:'Mẫu 168'});
 // Seed only through real business APIs, including a paid receipt and two real returns against one source.
 const receipts=[],returns=[];
 for(let i=0;i<22;i++){
  const doc=await post('purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier.id,note:'Nguồn mẫu 168 '+i,
    lines:[{productId:product.id,unitId:unit.id,quantity:5,unitPriceMinor:'10000',note:'Dòng mẫu 168 '+i}]});
  await post('purchase-receipts/'+doc.id+'/post',{expectedVersion:doc.version,operationId:randomUUID(),paidVnd:i===0?'10000':'0',...(i===0?{cashAccountId:cash.id}:{})},200);
  const source=await api('GET','purchase-return-sources/'+doc.id);
  const r=await post('purchase-returns',{requestId:randomUUID(),receiptId:doc.id,note:'Phiếu trả mẫu 168 '+i,
    lines:[{receiptLineId:source.lines[0].id,quantity:i===0?3:1,note:'Ghi dòng trả 168 '+i}]});
  await post('purchase-returns/'+r.id+'/post',{expectedVersion:r.version,operationId:randomUUID()},200);
  receipts.push(doc);returns.push(r);
 }
 const source=await api('GET','purchase-return-sources/'+receipts[0].id);
 const additional=await post('purchase-returns',{requestId:randomUUID(),receiptId:receipts[0].id,lines:[{receiptLineId:source.lines[0].id,quantity:1}]});
 await post('purchase-returns/'+additional.id+'/post',{expectedVersion:additional.version,operationId:randomUUID()},200);
 returns.push(additional);
 const stockProduct=(await api('GET','stocktake-products?q='+product.sku))[0];
 const stock=await post('stocktakes',{requestId:randomUUID(),note:'Phiếu kiểm mẫu 168',lines:[{productId:product.id,version:stockProduct.version,actual:5}]});
 seed={receipts:receipts.length,returns:returns.length,sku:product.sku};before=await balances();assert.equal(before.stock,before.ledger);
 save();
 // Prewarm the actual Vite cold entry point before measuring UI actions; no readiness is inferred from HTTP only.
 await admin.goto(home,{waitUntil:'domcontentloaded',timeout:60000});await expect(pn().first()).toBeVisible({timeout:30000});
 const pages=async(path,codes,expected)=>{
  await open(path);await expect(codes()).toHaveCount(20);
  const first=await codes().allTextContents();await admin.getByRole('checkbox',{name:'Chọn '+first[0],exact:true}).check();
  await admin.getByRole('button',{name:'Trang sau',exact:true}).click();
  await expect(admin.getByLabel('Số trang')).toHaveValue('2');await expect(codes()).toHaveCount(expected-20);
  const next=await codes().allTextContents();assert.equal(new Set([...first,...next]).size,expected);
  await admin.getByRole('checkbox',{name:'Chọn '+next[0],exact:true}).check();
  await expect(admin.getByText('Đã chọn 2 phiếu',{exact:true})).toBeVisible();
  const csv=await exportCsv();const docCodes=csv.match(/(?:PN|THN)[0-9]+/gu)??[];
  assert.ok(csv.includes(first[0])&&csv.includes(next[0]));
  assert.equal(new Set(docCodes.filter(c=>c.startsWith(first[0].match(/^[A-Z]+/u)[0]))).size,2);
  await admin.getByRole('button',{name:'Trang trước',exact:true}).click();
  await expect(admin.getByRole('checkbox',{name:'Chọn '+first[0],exact:true})).toBeChecked();
  return 'Hai trang '+first.length+' + '+next.length+' không trùng, giữ 2 mã, CSV đúng 2 phiếu.';
 };
 await run(['AC-IMP-01','AC-IMP-03'],()=>pages(home,pn,receipts.length));
 await run(['RET-AC01','RET-AC02'],()=>pages(ret,thn,returns.length));
 await run(['RET-AC03'],async()=>{
  await open(ret);await thn().first().waitFor();const [a,b]=await thn().allTextContents();
  await admin.getByRole('button',{name:a,exact:true}).click();await expect(returnDetail()).toContainText(a);
  await admin.getByRole('button',{name:b,exact:true}).click();await expect(returnDetail()).toHaveCount(1);
  await expect(returnDetail()).toContainText(b);return 'Mở A rồi B, chỉ B còn mở.';
 });
 await run(['AC-IMP-14'],async()=>{
  await open(home+'?receipt='+receipts[0].id,staff);
  const d=staff.getByRole('region',{name:'Chi tiết phiếu nhập'});
  await expect(d.getByText(supplier.name,{exact:true})).toBeVisible();await expect(d.getByText(product.sku,{exact:true})).toBeVisible();
  await expect(d.getByRole('link',{name:supplier.name,exact:true})).toHaveCount(0);
  await expect(d.getByRole('link',{name:product.sku,exact:true})).toHaveCount(0);
  return 'Staff có purchase.view/others, thiếu supplier.view/product.view: chỉ chữ.';
 });
 await run(['AC-IC-040','TC-IC-015'],async()=>{
  await open('/inventory/stocktakes',staff);
  const link=staff.getByRole('link',{name:stock.code,exact:true});await link.click();
  const d=staff.getByRole('region',{name:'Chi tiết phiếu kiểm kho'});await expect(d.getByText(product.sku,{exact:true})).toBeVisible();
  await expect(d.getByRole('link',{name:product.sku,exact:true})).toHaveCount(0);return 'Staff xem được phiếu, mã SKU là chữ không link.';
 });
 await run(['AC-IMP-21'],async()=>{
  await open(home+'?receipt='+receipts[0].id);await detail().getByRole('link',{name:'Sao chép thành nháp'}).click();
  await expect(admin.getByText('Chưa cấp mã phiếu',{exact:true})).toBeVisible();
  await expect(admin.getByLabel('Đơn giá 1 (₫)',{exact:true})).toHaveValue('');
  await expect(admin.getByLabel(/Tiền trả NCC/u)).toHaveValue('0');await discard();
  return 'Nguồn đã trả 10.000đ, bản sao để trống đơn giá và tiền trả = 0.';
 });
 await run(['AC-IMP-26'],async()=>{
  await open(home);const pattern=/\/api\/v1\/purchase-receipts\/directory\?/u,abort=r=>r.abort('failed');await admin.route(pattern,abort);
  try{await admin.getByRole('searchbox',{name:'Tìm theo mã phiếu nhập'}).fill('Mất mạng 168');await expect(admin.getByRole('button',{name:'Thử lại'})).toBeVisible();
   await expect(admin.getByRole('button',{name:'Xuất file',exact:true})).toBeDisabled();}
  finally{await admin.unroute(pattern,abort);}
  return 'Request danh sách thật bị ngắt; hiển thị Thử lại, nút Xuất disabled.';
 });
 await run(['AC-IMP2-05'],async()=>{
  await open(home+'/new');const search=admin.getByRole('searchbox',{name:'Tìm SKU, tên hoặc mã vạch'});
  await search.fill(product.sku);await admin.getByRole('button',{name:new RegExp('^'+product.sku)}).first().click();
  await admin.getByRole('button',{name:'Tạo hàng hóa',exact:true}).click();
  const dlg=admin.getByRole('dialog',{name:'Tạo hàng hóa'});const name='Hàng tạo trong phiếu 168';
  await dlg.getByLabel('Tên hàng',{exact:true}).fill(name);
  await dlg.getByRole('combobox',{name:'Nhóm hàng',exact:true}).selectOption({label:category.name});
  await dlg.getByRole('combobox',{name:'Đơn vị cơ bản',exact:true}).selectOption({label:unit.name});
  await dlg.getByRole('button',{name:'Lưu hàng hóa',exact:true}).click();await expect(dlg).toHaveCount(0);
  await expect(admin.getByRole('row',{name:'Dòng 1'})).toContainText(product.sku);
  await expect(admin.getByRole('row',{name:'Dòng 2'})).toContainText(name);await discard();
  const data=await api('GET','product-catalog?q='+encodeURIComponent(name));const sku=data.items[0].skus[0];assert.equal(sku.onHand,0);
  assert.deepEqual(await api('GET','products/'+sku.id+'/stock-ledger'),[]);
  await open('/products?q='+encodeURIComponent(name));await admin.getByRole('button',{name:'Xem thẻ kho '+sku.sku}).click();
  await expect(admin.getByRole('dialog',{name:'Thẻ kho'})).toBeVisible();
  return 'SKU tạo từ phiếu nháp có onHand chính xác 0, ledger rỗng; mở thẻ kho thật.';
 });
 await run(['RET-AC06','RET-AC08'],async()=>{
  await open(ret);const q=admin.getByRole('searchbox',{name:'Tìm theo mã phiếu trả'});await q.fill(returns[1].code);
  await admin.getByRole('button',{name:'Tìm nâng cao',exact:true}).click();
  const filters=[['Theo mã nhập hàng',receipts[1].code],['Theo mã hoặc tên hàng',product.sku],['Theo mã hoặc tên nhà cung cấp',supplier.name],
   ['Theo ghi chú phiếu','Phiếu trả mẫu 168 1'],['Theo ghi chú dòng','Ghi dòng trả 168 1']];
  for(const [name,value] of filters)await admin.getByLabel(name,{exact:true}).fill(value);
  const matching=url=>{const q=url.searchParams;return q.get('q')===returns[1].code&&q.get('source')===receipts[1].code&&q.get('product')===product.sku&&q.get('supplier')===supplier.name&&q.get('note')==='Phiếu trả mẫu 168 1'&&q.get('lineNote')==='Ghi dòng trả 168 1';};
  const requested=admin.waitForResponse(r=>r.url().includes('/api/v1/purchase-returns?')&&matching(new URL(r.url()))&&r.status()===200);
  await admin.getByRole('button',{name:'Tìm kiếm',exact:true}).click();await expect(admin).toHaveURL(matching);await requested;await expect(thn()).toHaveCount(1);await expect(thn()).toHaveText(returns[1].code);
  await admin.getByRole('button',{name:'Tìm nâng cao',exact:true}).click();
  for(const [name,value] of filters)await expect(admin.getByLabel(name,{exact:true})).toHaveValue(value);
  await admin.getByLabel('Theo ghi chú dòng',{exact:true}).fill('KHONG-CO-168');
  await admin.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
  await expect(admin.getByText('Không tìm thấy phiếu trả phù hợp.',{exact:true})).toBeVisible();
  const pattern=/\/api\/v1\/purchase-returns\?/u,abort=r=>r.abort('failed');await admin.route(pattern,abort);
  try{await q.fill('mat-mang-168');await expect(admin.getByRole('button',{name:'Thử lại'})).toBeVisible();
   await expect(admin.getByText('Không tìm thấy phiếu trả phù hợp.',{exact:true})).toHaveCount(0);}
  finally{await admin.unroute(pattern,abort);}
  return '6 điều kiện AND, mở lại giữ 5 ô; kết quả rỗng và mất mạng phân biệt.';
 });
 await run(['RET-AC27'],async()=>{
  await open(ret+'?return='+returns[0].id);await returnDetail().getByRole('link',{name:'Sao chép thành nháp'}).click();
  const q=admin.getByRole('spinbutton',{name:/Số lượng trả/u}).first();await expect(q).toHaveValue('3');
  await admin.getByRole('button',{name:'Lưu tạm',exact:true}).click();await expect(admin.getByRole('alert')).toContainText('vượt lượng còn trả');
  await expect(q).toHaveValue('3');await discard();
  return 'Nguồn 5, trả 3 rồi trả thêm 1 thật; copy giữ 3, còn 1 nên bị chặn.';
 });
 await run(['SUP-AC08','SUP-AC11'],async()=>{
  for(const [tab,path] of [['Thông tin',''],['Lịch sử nhập/trả hàng','/receipts'],['Nợ cần trả NCC','/debt']]){
   await open(sup);const trigger=admin.getByRole('button',{name:supplier.name,exact:true});await expect(trigger).toBeVisible();
   const pattern=new RegExp('/api/v1/suppliers/'+supplier.id+path+'(?:\\?|$)','u'),abort=r=>r.abort('failed');
   await admin.route(pattern,abort);
   try{await trigger.focus();await trigger.press('Enter');await expect(trigger).toHaveAttribute('aria-expanded','true');
    const info=admin.getByRole('tab',{name:'Thông tin',exact:true});await info.focus();
    if(tab!=='Thông tin')await info.press('ArrowRight');if(tab==='Nợ cần trả NCC')await admin.getByRole('tab',{name:'Lịch sử nhập/trả hàng'}).press('ArrowRight');
    await expect(admin.getByRole('tab',{name:tab,exact:true})).toBeFocused();await expect(admin.getByRole('tabpanel').getByRole('alert').first()).toBeVisible();
    await expect(admin.getByRole('button',{name:supplierB.name,exact:true})).toBeVisible();
   }finally{await admin.unroute(pattern,abort);}
   await admin.getByRole('tabpanel').getByRole('button',{name:'Thử lại'}).first().click();await expect(admin.getByRole('tabpanel').getByRole('alert')).toHaveCount(0);
   await trigger.focus();await trigger.press('Enter');await expect(trigger).toBeFocused();await expect(trigger).toHaveAttribute('aria-expanded','false');
  }
  for(const width of [390,768,1440]){
   await admin.setViewportSize({width,height:900});await open(sup);const trigger=admin.getByRole('button',{name:supplier.name,exact:true});await expect(trigger).toBeVisible();await trigger.focus();await trigger.press('Enter');
   const info=admin.getByRole('tab',{name:'Thông tin',exact:true});await expect(info).toBeVisible();
   const tabTo=async target=>{for(let i=0;i<40;i++){if(await target.evaluate(x=>x===document.activeElement))return;await admin.keyboard.press('Tab');}throw Error('Target unreachable by Tab');};
   await tabTo(info);await info.press('ArrowRight');await expect(admin.getByRole('tab',{name:'Lịch sử nhập/trả hàng'})).toBeFocused();await admin.keyboard.press('ArrowRight');await expect(admin.getByRole('tab',{name:'Nợ cần trả NCC'})).toBeFocused();await admin.keyboard.press('Home');await expect(info).toBeFocused();
   const edit=admin.getByRole('button',{name:'Chỉnh sửa',exact:true});await tabTo(edit);await admin.keyboard.press('Enter');const dlg=admin.getByRole('dialog',{name:'Sửa nhà cung cấp'});await expect(dlg).toBeVisible();await admin.keyboard.press('Escape');await expect(dlg).toHaveCount(0);await expect(edit).toBeFocused();
   for(let i=0;i<40&&!await trigger.evaluate(x=>x===document.activeElement);i++)await admin.keyboard.press('Shift+Tab');await expect(trigger).toBeFocused();await admin.keyboard.press('Enter');await expect(trigger).toHaveAttribute('aria-expanded','false');await expect(trigger).toBeFocused();
  }
  return 'Ba tab lỗi độc lập/retry; Tab, mũi tên, Home, Enter, Escape, Shift+Tab và focus về nút mở/đóng, ở 390/768/1440.';
 });
 await run(['SUP-AC12'],async()=>{
  await open(sup);await admin.getByRole('checkbox',{name:'Chọn '+supplierB.name,exact:true}).check();
  await open(sup,second);await second.getByRole('button',{name:supplierB.name,exact:true}).click();
  await second.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();const editor=second.getByRole('dialog',{name:'Sửa nhà cung cấp'});
  const updated=supplierB.name+' sửa';await editor.getByLabel('Tên nhà cung cấp').fill(updated);
  await editor.getByRole('button',{name:'Lưu',exact:true}).click();await expect(editor).toHaveCount(0);
  const csv=await exportCsv();assert.ok(csv.includes(updated));assert.ok(!csv.includes(supplier.name));
  return 'Hai màn thực: chọn B, màn kia lưu tên mới, xuất tải file có tên mới và không có A.';
 });
 await run(['SUP-AC21'],async()=>{
  await open(sup);await admin.setViewportSize({width:390,height:850});
  const pattern=/\/api\/v1\/suppliers$/u;
  let original,committed;
  const lose=async route=>{if(route.request().method()!=='POST')return route.continue();original=route.request().postDataJSON();
   const res=await route.fetch();assert.equal(res.status(),201);committed=await res.json();await route.abort('failed');};
  await admin.getByRole('button',{name:'Thêm nhà cung cấp',exact:true}).click();const dlg=admin.getByRole('dialog',{name:'Thêm nhà cung cấp'});
  const name='NCC mất phản hồi 168';await dlg.getByLabel('Tên nhà cung cấp').fill(name);
  await admin.route(pattern,lose);
  try{await dlg.getByRole('button',{name:'Lưu',exact:true}).click();await expect(dlg.getByRole('button',{name:'Thử lại'})).toBeVisible();}
  finally{await admin.unroute(pattern,lose);}
  assert.ok(committed.id);const req=admin.waitForRequest(r=>pattern.test(r.url())&&r.method()==='POST');
  await dlg.getByRole('button',{name:'Thử lại'}).click();assert.deepEqual((await req).postDataJSON(),original);
  await expect(dlg).toHaveCount(0);const rows=await api('GET','suppliers?q='+encodeURIComponent(name));assert.equal(rows.total,1);assert.equal(rows.items[0].id,committed.id);
  return 'POST đã commit thật, response bị bỏ, retry payload giống hệt, đúng 1 NCC.';
 });
}finally{after=await balances();await browser.close();save();if(before)assert.deepEqual(after,before,'Nonposting browser checks changed stock/cash/debt/document count');}
if(result.some(r=>r.status!=='Đạt'))process.exitCode=1;
