import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {dateBoxes,pickDatePreset} from './filter-date.js';
import {reportScreen} from './report-panel.js';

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
 const {panel,send,section,customer,open}=reportScreen(page);
 const names=['Đặng Mai · KH17901','Đặng Mai · KH17902'];
 const listed=async(text:string,expected:string[],label='Khách hàng')=>{
  const dialog=await open(label);
  await dialog.getByRole('searchbox').fill(text);
  await expect(dialog.getByRole('group').getByRole('button')).toHaveText(expected);
  // Escape lần đầu xóa chữ trong ô tìm, lần sau mới đóng hộp.
  await dialog.getByRole('searchbox').fill('');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
 };
 await send(()=>page.goto('/reports?report=BOOKING_GOODS'));
 expect(await send(()=>pickDatePreset(page,'Thời gian đặt hàng','Tuần này'))).toMatchObject({from:'2026-11-30',to:'2026-12-06'});
 expect(await send(()=>pickDatePreset(page,'Thời gian đặt hàng','7 ngày qua'))).toMatchObject({from:'2026-11-29',to:'2026-12-05'});
 await listed('dang mai',names);await listed('KH17902',names.slice(1));
 expect(await send(()=>customer(names[1]!,'KH17902'))).toMatchObject({report:'BOOKING_GOODS',customerId:c2});
 await send(()=>section('Khách hàng'));
 await listed('dang mai',names);await listed('Đặng Mai',names);await listed('KH17902',names.slice(1));
 expect(await send(()=>customer('Khách lẻ'))).toMatchObject({report:'CUSTOMER_SALES',customerWalkIn:true});
 expect(await send(()=>customer(names[0]!,'0901790001'))).toMatchObject({report:'CUSTOMER_SALES',customerId:c1});
 expect(await send(()=>pickDatePreset(page,'Thời gian','Tuần này'))).toMatchObject({from:'2026-11-30',to:'2026-12-06',customerId:c1});
 await send(()=>section('Nhà cung cấp'));
 expect(await send(()=>pickDatePreset(page,'Thời gian','7 ngày qua'))).toMatchObject({from:'2026-11-29',to:'2026-12-05'});
 const suppliers=await open('Nhà cung cấp'),find=suppliers.getByRole('searchbox'),first=suppliers.getByRole('checkbox',{name:/NCC179001/}),second=suppliers.getByRole('checkbox',{name:/NCC179002/});
 await find.fill('dang lan');await expect(first).toBeVisible();await expect(second).toHaveCount(0);
 await find.fill('Đặng Lan');await expect(first).toBeVisible();await find.fill('');await expect(second).toBeVisible();
 await find.fill('NCC179002');await expect(second).toBeVisible();await expect(first).toHaveCount(0);
 await find.fill('0911790001');await first.check();
 expect(await send(()=>suppliers.getByRole('button',{name:'Áp dụng',exact:true}).click())).toMatchObject({report:'SUPPLIER_PURCHASES',supplierIds:[s1]});
 await send(()=>section('Nhân viên'));
 expect(await send(()=>pickDatePreset(page,'Thời gian','Tuần này'))).toMatchObject({from:'2026-11-30',to:'2026-12-06'});
 await send(()=>section('Cuối ngày'));await expect(dateBoxes(page,'Thời gian').first()).toContainText('Hôm nay');
 await expect(panel.getByRole('button',{name:/^Nhà cung cấp /})).toHaveCount(0);
});
