import {expect,test} from '@playwright/test';
const id=(n:number)=>'40000000-0000-4000-8000-'+String(n).padStart(12,'0');
const funds=[{id:id(1),kind:'CASH',name:'Old warehouse',active:true},{id:id(2),kind:'CASH',name:'Current warehouse',active:true},{id:id(3),kind:'BANK',name:'Bank',active:true}];
const totals={openingVnd:'100',receivedVnd:'300',paidVnd:'20',balanceVnd:'380'};
const defaults=['code','invoiceCode','state','createdAt','codVnd','shippingVnd','sellerName','assigneeName'];
for(const width of [390,768,1440]){
 test('169.1 month, clear and cash status at '+width,async({page})=>{
  await page.clock.setFixedTime(new Date('2026-12-31T17:10:00Z'));
  await page.setViewportSize({width,height:900});
  const last:Record<string,URLSearchParams>={};
  await page.route('**/api/v1/**',route=>{
   const url=new URL(route.request().url()),key=url.pathname.replace('/api/v1/','');
   last[key]=url.searchParams;
   const empty={items:[],total:0,page:1,pageSize:20};
   const replies:Record<string,unknown>={
    session:{id:id(99),role:'ADMIN',displayName:'Fixture',permissions:[],enabledModules:['goods','sales','stocktake','reports'],cashbookWorkspace:true},
    sellers:[],'customer-administrative-areas':{items:[]},
    bookings:{...empty,creatorOptions:[],totals:{totalVnd:'0',paidVnd:'0'}},
    shipments:empty,'invoices/filter-options':{creators:[],priceLists:[]},
    'sales-list-preferences/SHIPMENT':{columns:defaults,defaultColumns:defaults,availableColumns:defaults},
    'cashbook/vouchers':{...empty,funds,defaultCashAccountId:id(2),totals,filteredTotals:{receivedVnd:'0',paidVnd:'0',netVnd:'0'},creators:[]},
    'cashbook/categories':{items:[]},
   };
   return key in replies?route.fulfill({json:replies[key]}):route.fulfill({status:404,json:{detail:'Fixture not available'}});
  });
  const month=async(key:string)=>{
   await expect.poll(()=>[last[key]?.get('from'),last[key]?.get('to')]).toEqual(['2027-01-01','2027-01-31']);
  };
  const clear=async(key:string)=>{
   // Danh sách trống có lối tìm trong tất cả; Xóa bộ lọc trong bảng lọc đưa về kỳ mặc định.
   await page.getByRole('button',{name:/^Xem tất cả/}).click();
   await expect.poll(()=>[last[key]?.get('from'),last[key]?.get('to')]).toEqual([null,null]);
  };
  await page.goto('/orders/bookings');await month('bookings');
  expect(last.bookings.get('pageSize')??'20').toBe('20');
  await clear('bookings');
  await page.goto('/orders/bookings?id='+id(90)+'&from=2026-12-01&to=2026-12-31');
  await expect.poll(()=>last.bookings.get('id')).toBe(id(90));
  expect(last.bookings.get('from')).toBe('2026-12-01');expect(last.bookings.get('to')).toBe('2026-12-31');
  await page.goto('/orders/shipments');await month('shipments');
  await expect(page.locator('thead th').filter({hasText:'Người bán'})).toHaveCount(1);
  await expect(page.locator('thead th').filter({hasText:'Người giao'})).toHaveCount(1);
  await clear('shipments');
  await page.goto('/cashbook');await month('cashbook/vouchers');
  await expect.poll(()=>last['cashbook/vouchers'].get('accountId')).toBe(id(2));
  expect(last['cashbook/vouchers'].get('status')).toBe('POSTED');
  const filters=page.getByRole('complementary',{name:'Bộ lọc sổ quỹ'});
  if(!await filters.isVisible())await page.getByRole('button',{name:/^Bộ lọc/}).click();
  const strip=page.getByLabel('Số theo quỹ và kỳ');
  await expect(strip).toContainText('380');
  const baseline=await strip.locator('dd').allTextContents();
  const status=filters.getByRole('group',{name:'Trạng thái',exact:true});
  await status.getByRole('checkbox',{name:'Đã thanh toán'}).uncheck();await status.getByRole('checkbox',{name:'Đã hủy'}).check();
  await expect.poll(()=>last['cashbook/vouchers'].get('status')).toBe('CANCELLED');
  await expect(strip.locator('dd')).toHaveText(baseline);
  await status.getByRole('checkbox',{name:'Đã thanh toán'}).check();
  await expect.poll(()=>last['cashbook/vouchers'].get('status')).toBe(null);
  await expect(strip.locator('dd')).toHaveText(baseline);
  await page.goto('/cashbook');
  await expect.poll(()=>last['cashbook/vouchers'].get('accountId')).toBe(id(2));
  await page.getByLabel('Tìm mã phiếu').fill('PT000003');
  await expect(page.getByText('Đang tìm trong: Current warehouse, từ 01/01/2027, đến 31/01/2027, phiếu đã thanh toán.')).toBeVisible();
  await page.getByRole('button',{name:'Tìm trong tất cả phiếu'}).click();
  await expect.poll(()=>last['cashbook/vouchers'].toString()).toBe('page=1&pageSize=20&q=PT000003');
  await page.goto('/cashbook');
  await expect.poll(()=>last['cashbook/vouchers'].get('accountId')).toBe(id(2));
  // Xóa bộ lọc đưa về tháng này, quỹ mặc định và phiếu đã thanh toán.
  if(!await filters.isVisible())await page.getByRole('button',{name:/^Bộ lọc/}).click();
  await status.getByRole('checkbox',{name:'Đã hủy'}).check();
  await expect.poll(()=>last['cashbook/vouchers'].get('status')).toBe(null);
  await filters.getByRole('button',{name:'Xóa bộ lọc'}).click();
  await expect.poll(()=>last['cashbook/vouchers'].get('status')).toBe('POSTED');
  await month('cashbook/vouchers');
  expect(last['cashbook/vouchers'].get('accountId')).toBe(id(2));
  await page.goto('/cashbook?q=PT0001&from=2026-12-01&to=2026-12-31');
  await expect.poll(()=>last['cashbook/vouchers'].get('q')).toBe('PT0001');
  expect(last['cashbook/vouchers'].get('from')).toBe('2026-12-01');
  expect(last['cashbook/vouchers'].get('accountId')).toBe(null);
  expect(last['cashbook/vouchers'].get('status')).toBe(null);
 });
}

test('Sổ quỹ giữ quỹ tiền mặt mặc định khi gõ mã phiếu đúng lúc trang vừa tải',async({page})=>{
 let last=new URLSearchParams();
 await page.route('**/api/v1/**',route=>{
  const url=new URL(route.request().url()),key=url.pathname.replace('/api/v1/','');
  if(key==='cashbook/vouchers')last=url.searchParams;
  const replies:Record<string,unknown>={
   session:{id:id(99),role:'ADMIN',displayName:'Fixture',permissions:[],enabledModules:['goods','sales','reports'],cashbookWorkspace:true},
   'cashbook/vouchers':{items:[],total:0,page:1,pageSize:20,funds,defaultCashAccountId:id(2),totals,filteredTotals:{receivedVnd:'0',paidVnd:'0',netVnd:'0'},creators:[]},
   'cashbook/categories':{items:[]},
  };
  return key in replies?route.fulfill({json:replies[key]}):route.fulfill({status:404,json:{detail:'Fixture not available'}});
 });
 // Gõ sau đúng n lượt xử lý kể từ khi dữ liệu đầu tiên về, để quét qua khoảnh khắc trang tự chọn quỹ.
 await page.addInitScript(()=>{
  const real=window.fetch;let started=false;
  const type=()=>{
   const input=[...document.querySelectorAll('input')].find(e=>(e.getAttribute('aria-label')??e.labels?.[0]?.textContent??'').includes('Tìm mã phiếu'));
   if(!input)return;
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'PT1');
   input.dispatchEvent(new Event('input',{bubbles:true}));
  };
  window.fetch=async(...args)=>{
   const reply=await real(...args);
   if(!started&&reply.url.includes('/cashbook/vouchers')){
    started=true;let turns=Number(location.hash.slice(1));
    const channel=new MessageChannel();
    channel.port1.onmessage=()=>{if(turns--<=0)type();else channel.port2.postMessage(0);};
    channel.port2.postMessage(0);
   }
   return reply;
  };
 });
 for(let turns=0;turns<6;turns++){
  last=new URLSearchParams();
  await page.goto('about:blank');await page.goto('/cashbook#'+turns);
  await expect.poll(()=>[last.get('q'),last.get('accountId')],{message:'lượt '+turns}).toEqual(['PT1',id(2)]);
 }
});
