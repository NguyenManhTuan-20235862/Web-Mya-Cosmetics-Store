import {expect,test,type Page} from '@playwright/test';

const fixtureId='d238489b-8088-4fd7-b7ae-5fb168c71de7';
const admin={enabledModules:['goods','stocktake','sales','reports'],id:fixtureId,role:'ADMIN',displayName:'Smoke Admin',permissions:[],cashbookWorkspace:true,stocktakeWorkspace:true};
const settings=[
 ['/settings/goods','Thiết lập hàng hóa'],['/settings/users','Quản lý người dùng'],['/settings/store-profile','Thông tin cửa hàng'],
 ['/settings/currency','Quản lý tiền tệ'],['/settings/orders','Thiết lập Đơn hàng'],['/settings/delivery','Thiết lập Giao hàng'],
 ['/settings/customers','Thiết lập Khách hàng'],['/settings/purchase','Thiết lập Mua hàng'],['/settings/cashbook','Thiết lập Sổ quỹ'],
] as const;
const settingsNew=[['/settings/audit','Lịch sử thao tác'],['/settings/print','Mẫu in'],['/settings/security','Khóa sổ và bảo mật']] as const;
const settingsSubpages=[['/settings/goods/units','Đơn vị tính'],['/settings/goods/attributes','Thuộc tính'],['/settings/goods/categories','Nhóm hàng'],['/settings/goods/brands','Thương hiệu'],['/settings/goods/locations','Vị trí'],['/settings/goods/price-lists','Bảng giá chung']] as const;
const deferred=['/settings/locking','/settings/lock','/settings/bao-mat','/settings/khoa-so'];
const business=[['/','Tổng quan'],['/products','Hàng hóa'],['/purchase/suppliers','Nhà cung cấp'],['/warehouse/receipts','Nhập hàng'],['/warehouse/receipts/new','Nhập hàng'],['/warehouse/receipts/legacy','Nhập hàng'],['/warehouse/purchase-returns','Trả hàng nhập'],['/warehouse/purchase-returns/new','Trả hàng nhập'],['/inventory/stocktakes','Phiếu kiểm kho'],['/customers','Khách hàng'],['/employees','Nhân viên'],['/orders/bookings','Đặt hàng'],['/orders/invoices','Hóa đơn'],['/orders/pos','Bán hàng POS'],['/orders/shipments','Vận đơn'],['/orders/delivery','Quản lý giao hàng'],['/orders/sales-returns','Trả hàng'],['/orders/delivery/cod','Xác nhận COD thực nhận'],['/cashbook','Sổ quỹ tiền mặt'],['/reports','Báo cáo cuối ngày']] as const;
const details=[`/warehouse/receipts/${fixtureId}/edit`,`/warehouse/purchase-returns/${fixtureId}/edit`,`/orders/invoices/${fixtureId}/print/a4`];
async function setup(page:Page,role:'ADMIN'|'STAFF'='ADMIN'){
 const runtime:string[]=[],writes:string[]=[],requests:string[]=[];
 page.on('pageerror',e=>runtime.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/Uncaught|TypeError|ReferenceError|Warning: React|Encountered two children|hydration|validateDOMNesting/iu.test(m.text()))runtime.push(m.text());});
 await page.route('**/api/v1/**',r=>{const req=r.request(),path=new URL(req.url()).pathname;
  if(path==='/api/v1/session')return r.fulfill({json:{...admin,role}});
  // Customer search and the report snapshot built on opening /reports read posted data; they are not mutations.
  if(req.method()!=='GET'&&!(req.method()==='POST'&&['/api/v1/customers/search','/api/v1/reports/snapshots'].includes(path)))writes.push(`${req.method()} ${path}`);requests.push(path);
  return r.fulfill({status:503,json:{code:'SMOKE_UNAVAILABLE',detail:'Fixture unavailable'}});
 });
 return {runtime,writes,requests};
}
async function layout(page:Page,width:number){
 await expect(page.locator('main').first()).toBeVisible();
 await expect.poll(()=>page.locator('html').evaluate(e=>e.scrollWidth)).toBeLessThanOrEqual(width+1);
 await page.keyboard.press('Tab');
 const focus=await page.evaluate(()=>{const a=document.activeElement;return !!a&&a!==document.body&&a!==document.documentElement&&a.getBoundingClientRect().width>0&&a.getBoundingClientRect().height>0;});
 expect(focus).toBe(true);
}
for(const [group,routes] of [['business',business],['settings',settings],['settings subpages',settingsSubpages],['new audit/print',settingsNew]] as const){
 for(const [path,heading] of routes)test(`155.4 ${group}: ${path} renders on 390 and 1440 with unavailable API`,async({page})=>{
  const {runtime,writes}=await setup(page);
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:900});await page.goto(path);
   // Report Viewer now hosts all three report modes; the heading may be the common report heading.
   const name=path==='/reports'?/Báo cáo/u:heading;
   if(path==='/orders/pos'){await expect(page.getByRole('alert')).toHaveText('Không đọc được thiết lập bán hàng.');await expect(page.getByRole('button',{name:'Tải lại thiết lập'})).toBeVisible();}
   else await expect(page.getByRole('heading',{name,exact:typeof name==='string'}).first()).toBeVisible();
   expect(new URL(page.url()).pathname).toBe(path==='/reports'?'/reports/daily':path);
   await layout(page,width);
  }
  expect(runtime).toEqual([]);expect(writes).toEqual([]);
 });
}
for(const path of details)test(`155.4 detail failure: ${path}`,async({page})=>{
 const {runtime,writes}=await setup(page);
 for(const width of [390,1440]){await page.setViewportSize({width,height:900});await page.goto(path);await expect(page.getByText(/Fixture unavailable|Không thể|Không tải|Không đọc/u).first()).toBeVisible();expect(new URL(page.url()).pathname).toBe(path);await layout(page,width);}
 expect(runtime).toEqual([]);expect(writes).toEqual([]);
});

test('155.3 Staff cannot open any of the eleven settings pages or subpages',async({page})=>{
 test.setTimeout(60_000);
 const {runtime,writes,requests}=await setup(page,'STAFF');
 for(const [path] of [...settings,...settingsSubpages,...settingsNew]){await page.goto(path);await expect(page).toHaveURL(/\/$/u);await expect(page.getByRole('heading',{name:'Tổng quan'})).toBeVisible();}
 expect(requests.filter(path=>/\/api\/v1\/(settings|security|catalog-settings|users|units|price-lists|cashbook\/accounts)/u.test(path))).toEqual([]);
 expect(writes).toEqual([]);expect(runtime).toEqual([]);
});
test('178: old deferred security aliases remain closed, only canonical Admin page exists',async({page})=>{
 const {runtime,writes,requests}=await setup(page);
 await page.goto('/settings');await expect(page).toHaveURL(/settings\/goods$/u);await expect(page.getByRole('heading',{name:'Thiết lập hàng hóa'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Khóa sổ và bảo mật'})).toBeVisible();
 for(const path of deferred){await page.goto(path);await expect(page).toHaveURL(/\/$/u);}
 expect(requests.filter(path=>/\/settings\/(security|lock|locking|bao-mat|khoa-so)/u.test(path))).toEqual([]);expect(writes).toEqual([]);expect(runtime).toEqual([]);
});
test('155.3 currency and purchase policies are read-only with exact format and no write',async({page})=>{
 const {writes}=await setup(page);await page.goto('/settings/currency');
 await expect(page.getByText('Ví dụ: 1.234.567',{exact:true})).toBeVisible();await expect(page.getByText(/1.234,56789/u)).toBeVisible();
 await expect(page.getByRole('button',{name:/Lưu|Cập nhật/u})).toHaveCount(0);
 await page.goto('/settings/purchase');await expect(page.getByRole('heading',{name:'Thiết lập Mua hàng'})).toBeVisible();await expect(page.getByRole('button',{name:/Lưu|Cập nhật/u})).toHaveCount(0);expect(writes).toEqual([]);
});
test('155.4 session loading, empty product list and explicit data error are distinct',async({page})=>{
 let release!:()=>void;const wait=new Promise<void>(r=>release=r);
 await page.route('**/api/v1/session',async r=>{await wait;return r.fulfill({json:admin});});
 await page.route('**/api/v1/product-list-columns',r=>r.fulfill({json:{columns:['sku','name']}}));
 let fail=false;
 await page.route('**/api/v1/product-catalog?*',r=>fail?r.fulfill({status:503,json:{detail:'Fixture unavailable'}}):r.fulfill({json:{page:1,pageSize:20,totalGroups:0,totalSkus:0,items:[],filterOptions:[]}}));
 await page.goto('/products');await expect(page.getByText('Đang kiểm tra phiên đăng nhập…')).toBeVisible();release();
 await expect(page.getByRole('heading',{name:'Hàng hóa'})).toBeVisible();await expect(page.getByText('Không tìm thấy hàng phù hợp.',{exact:true})).toBeVisible();
 fail=true;await page.reload();await expect(page.getByRole('region',{name:'Danh sách hàng hóa'}).getByRole('alert')).toHaveText(/Fixture unavailable|Không tải được danh sách hàng hóa/u);await expect(page.getByText('Không tìm thấy hàng phù hợp.',{exact:true})).toHaveCount(0);
});
