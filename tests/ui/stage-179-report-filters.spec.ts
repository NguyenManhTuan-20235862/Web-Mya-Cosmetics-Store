import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

const c1='17900000-0000-4000-8000-000000000001',c2='17900000-0000-4000-8000-000000000002',s1='17900000-0000-4000-8000-000000000003',s2='17900000-0000-4000-8000-000000000004';
test('179.1/2/3/4: week boundaries and accent-free customer/supplier search keep distinct stable IDs',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.clock.setFixedTime(new Date('2026-12-05T02:00:00Z'));
 const at='2026-12-05T02:00:00Z',retained=new Map<string,object>();
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:randomUUID(),displayName:'Admin',role:'ADMIN',permissions:[],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options*',r=>{
  const mode=new URL(r.request().url()).searchParams.get('report')??'';
  const cust=mode==='BOOKING_GOODS'||mode.startsWith('CUSTOMER_');
  return r.fulfill({json:{customers:[{id:c1,label:'Đặng Mai · KH17901',...(cust?{searchText:'KH17901 Đặng Mai 0901790001'}:{})},{id:c2,label:'Đặng Mai · KH17902',...(cust?{searchText:'KH17902 Đặng Mai 0901790002'}:{})}],suppliers:mode.startsWith('SUPPLIER_')?[{id:s1,label:'NCC179001 · Đặng Lan',searchText:'NCC179001 Đặng Lan 0911790001'},{id:s2,label:'NCC179002 · Bình Minh',searchText:'NCC179002 Bình Minh 0911790002'}]:[],sellers:[],creators:[],categories:[],truncated:false}});
 });
 await page.route('**/api/v1/reports/snapshots',r=>{
  const id=randomUUID(),filters=r.request().postDataJSON();
  const data={id,filters,asOf:at,expiresAt:'2026-12-05T03:00:00Z',page:1,pageSize:20,count:0,matched:0,totalVnd:'0',series:[],rows:[],top10:[],coverage:'POSTED_TEST',storeName:'Mẫu'};
  retained.set(id,data);return r.fulfill({status:201,json:data});
 });
 await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:retained.get(new URL(r.request().url()).pathname.split('/').at(-1)!)}));
 const panel=page.getByRole('complementary',{name:'Kỳ báo cáo'}),result=page.getByRole('region',{name:'Kết quả báo cáo'});
 const send=async(action:()=>Promise<unknown>)=>{
  const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/v1/reports/snapshots')&&r.request().method()==='POST'),action()]);
  expect(res.status()).toBe(201);
  await expect(result.getByRole('button',{name:'Bảng',exact:true})).toHaveAttribute('aria-pressed','true');
  return (await res.json()).filters;
 };
 const refresh=()=>panel.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
 const group=(name:string)=>page.getByRole('group',{name:'Loại báo cáo'}).getByRole('button',{name,exact:true}).click();
 const period=panel.getByRole('combobox',{name:'Kỳ',exact:true});
 const customer=panel.getByRole('combobox',{name:'Khách hàng',exact:true}),search=panel.getByRole('searchbox',{name:'Tìm khách hàng',exact:true});
 await send(()=>page.goto('/reports?report=BOOKING_GOODS'));
 expect(await send(()=>period.selectOption('thisWeek'))).toMatchObject({from:'2026-11-30',to:'2026-12-06'});
 expect(await send(()=>period.selectOption('week'))).toMatchObject({from:'2026-11-29',to:'2026-12-05'});
 await search.fill('dang mai');await expect(customer.locator('option[value="'+c1+'"]')).toHaveCount(1);await expect(customer.locator('option[value="'+c2+'"]')).toHaveCount(1);
 await search.fill('KH17902');await expect(customer.locator('option[value="'+c1+'"]')).toHaveCount(0);
 await customer.selectOption(c2);expect(await send(refresh)).toMatchObject({report:'BOOKING_GOODS',customerId:c2});
 await send(()=>group('Khách hàng'));await expect(search).toHaveValue('');
 await customer.selectOption('');await search.fill('dang mai');await expect(customer.locator('option[value="'+c1+'"]')).toHaveCount(1);await expect(customer.locator('option[value="'+c2+'"]')).toHaveCount(1);
 await search.fill('KH17902');await expect(customer.locator('option[value="'+c1+'"]')).toHaveCount(0);await customer.selectOption(c2);
 await search.fill('Đặng Mai');await expect(customer.locator('option[value="'+c1+'"]')).toHaveCount(1);await expect(customer.locator('option[value="'+c2+'"]')).toHaveCount(1);
 await search.fill('');await customer.selectOption('walk-in');expect(await send(refresh)).toMatchObject({report:'CUSTOMER_SALES',customerWalkIn:true});
 await search.fill('0901790001');await customer.selectOption(c1);
 expect(await send(refresh)).toMatchObject({report:'CUSTOMER_SALES',customerId:c1});
 expect(await send(()=>period.selectOption('thisWeek'))).toMatchObject({from:'2026-11-30',to:'2026-12-06',customerId:c1});
 await send(()=>group('Nhà cung cấp'));
 expect(await send(()=>period.selectOption('week'))).toMatchObject({from:'2026-11-29',to:'2026-12-05'});
 await panel.getByText('Nhà cung cấp',{exact:true}).click();
 const supplierSearch=panel.getByRole('searchbox',{name:'Tìm trong Nhà cung cấp'});
 await supplierSearch.fill('dang lan');await expect(panel.getByRole('checkbox',{name:/NCC179001/})).toBeVisible();await expect(panel.getByRole('checkbox',{name:/NCC179002/})).toHaveCount(0);
 await supplierSearch.fill('Đặng Lan');await expect(panel.getByRole('checkbox',{name:/NCC179001/})).toBeVisible();await supplierSearch.fill('');await expect(panel.getByRole('checkbox',{name:/NCC179002/})).toBeVisible();
 await supplierSearch.fill('NCC179002');await expect(panel.getByRole('checkbox',{name:/NCC179002/})).toBeVisible();
 await supplierSearch.fill('0911790001');await panel.getByRole('checkbox',{name:/NCC179001/}).check();
 expect(await send(refresh)).toMatchObject({report:'SUPPLIER_PURCHASES',supplierIds:[s1]});
 await send(()=>group('Nhân viên'));
 expect(await send(()=>period.selectOption('thisWeek'))).toMatchObject({from:'2026-11-30',to:'2026-12-06'});
 await send(()=>group('Cuối ngày'));await expect(search).toHaveCount(0);
});
