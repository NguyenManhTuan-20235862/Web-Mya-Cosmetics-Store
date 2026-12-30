import {expect,test,type Page} from '@playwright/test';

const id='e236489b-8088-4fd7-b7ae-5fb168c71de7';
const customer={id,code:'KH001',name:'Khách thử',active:true,createdAt:'2026-12-19T08:00:00Z'};
const photo=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5uQAAAAASUVORK5CYII=','base64');

async function base(page:Page,role:'ADMIN'|'STAFF',permissions:string[]){
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','sales','reports'],id:'customer-photo-ui',role,displayName:'Mẫu',permissions,cashbookWorkspace:role==='ADMIN'}}));
  await page.route('**/api/v1/customers/search',route=>route.fulfill({json:{page:1,pageSize:20,total:1,items:[customer],creators:[]}}));
  await page.route('**/api/v1/sales-list-preferences/CUSTOMER',route=>route.fulfill({json:{columns:['code','name'],availableColumns:['code','name'],defaultColumns:['code','name']}}));
  await page.route('**/api/v1/customers/*/addresses',route=>route.fulfill({json:{items:[],version:1}}));
  await page.route('**/api/v1/customers/'+id+'/debt',route=>route.fulfill({json:{
    scope:'POS_AND_DELIVERY',carrierOutstandingVnd:'0',carrierPendingVnd:'0',deliveryUnverified:false,deliveryInvoices:[],openingVerified:true,ledgerBalanceVnd:'0',receivableVnd:'0',invoices:[],unapplied:[],history:[]
  }}));
}
test('177.3/4 Admin adds and deletes customer photo; sales period validation and loaded totals on mobile',async({page})=>{
  await page.setViewportSize({width:390,height:820});
  await base(page,'ADMIN',[]);
  let hasPhoto=false,version=1,writes=0,salesCalls=0;
  await page.route('**/api/v1/customers/'+id,route=>route.fulfill({json:{...customer,version,hasPhoto,creatorName:'Admin',profileAddressReady:false}}));
  await page.route('**/api/v1/customers/'+id+'/photo*',route=>{
    if(route.request().method()==='GET')return route.fulfill({contentType:'image/png',body:photo});
    const url=new URL(route.request().url());expect(url.searchParams.get('expectedVersion')).toBe(String(version));
    if(route.request().method()==='PUT'){expect(route.request().headers()['content-type']).toBe('image/png');hasPhoto=true;}
    else{expect(route.request().method()).toBe('DELETE');hasPhoto=false;}
    writes++;version++;return route.fulfill({json:{hasPhoto,version}});
  });
  await page.route('**/api/v1/customers/'+id+'/sales-period?*',route=>{
    salesCalls++;const url=new URL(route.request().url()),from=url.searchParams.get('from'),to=url.searchParams.get('to');
    return route.fulfill({json:{from,to,grossVnd:'100000',returnedVnd:'40000',netVnd:'60000'}});
  });
  await page.goto('/customers');await page.getByRole('button',{name:'KH001',exact:true}).click();
  const input=page.getByLabel('Ảnh khách hàng');
  await input.setInputFiles({name:'to.png',mimeType:'image/png',buffer:Buffer.alloc(3*1024*1024)});
  await expect(page.getByText('Ảnh không được vượt quá 2 MB.')).toBeVisible();expect(writes).toBe(0);
  await input.setInputFiles({name:'mau.png',mimeType:'image/png',buffer:photo});
  await expect(page.getByRole('img',{name:'Ảnh Khách thử'})).toBeVisible();expect(writes).toBe(1);
  await page.getByRole('button',{name:'Gỡ ảnh',exact:true}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Gỡ ảnh'}).click();
  await expect(page.getByRole('img',{name:'Ảnh Khách thử'})).toHaveCount(0);expect(writes).toBe(2);
  await page.getByRole('tab',{name:'Lịch sử bán/trả hàng',exact:true}).click();
  const sales=page.getByRole('region',{name:'Doanh số theo kỳ'});
  await expect(sales).toContainText('60.000');
  await sales.getByLabel('Từ ngày').fill('2026-01-01');
  await sales.getByLabel('Đến ngày').fill('2026-02-01');
  const before=salesCalls;await sales.getByRole('button',{name:'Xem doanh số'}).click();
  await expect(sales.getByRole('alert')).toContainText('31 ngày');expect(salesCalls).toBe(before);
  await sales.getByLabel('Đến ngày').fill('2026-01-31');
  await sales.getByRole('button',{name:'Xem doanh số'}).click();
  await expect(sales).toContainText('01/01/2026 – 31/01/2026');
  await expect(sales).toContainText('100.000');await expect(sales).toContainText('40.000');await expect(sales).toContainText('60.000');
});
test('177.3/4 limited Staff sees neither photo nor private sales numbers and never requests them',async({page})=>{
  await base(page,'STAFF',['customer.view']);
  await page.route('**/api/v1/customers/'+id,route=>route.fulfill({json:{...customer,version:1,creatorName:'Admin'}}));
  let privateCalls=0;
  await page.route('**/api/v1/customers/'+id+'/photo*',route=>{privateCalls++;return route.fulfill({status:403});});
  await page.route('**/api/v1/customers/'+id+'/sales-period?*',route=>{privateCalls++;return route.fulfill({status:403});});
  await page.goto('/customers');await page.getByRole('button',{name:'KH001',exact:true}).click();
  await expect(page.getByRole('region',{name:'Hồ sơ khách hàng'})).toContainText('Khách thử');
  await expect(page.getByLabel('Ảnh khách hàng')).toHaveCount(0);
  await expect(page.getByRole('region',{name:'Doanh số theo kỳ'})).toHaveCount(0);
  expect(privateCalls).toBe(0);
});
