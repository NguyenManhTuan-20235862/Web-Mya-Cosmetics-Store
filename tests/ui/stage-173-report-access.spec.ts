import {expect,test} from '@playwright/test';
test('173.1: Staff with report.daily permissions sees only Cuối ngày, deep link cannot open an admin mode',async({page})=>{
 const id='17300000-0000-4000-8000-000000000001';
 const at=new Date().toISOString();const sent:string[]=[];
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id,displayName:'Staff mẫu 173',role:'STAFF',permissions:['report.daily.view','report.daily.money','report.daily.export','report.daily.print'],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options',r=>r.fulfill({json:{customers:[],sellers:[],creators:[],categories:[],truncated:false}}));
 const snapshot=(filters:unknown)=>({id,filters,asOf:at,expiresAt:at,page:1,pageSize:20,count:0,matched:0,totalVnd:'0',series:[],rows:[],coverage:'POSTED_TEST',storeName:'Mya'});
 await page.route('**/api/v1/reports/snapshots',r=>{const body=r.request().postDataJSON();sent.push(body.report);return r.fulfill({status:201,json:snapshot(body)});});
 await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:snapshot({report:'DAILY_SALES',from:at.slice(0,10),to:at.slice(0,10)})}));
 for(const mode of ['BOOKING_GOODS','CUSTOMER_PROFIT','SUPPLIER_DEBT','EMPLOYEE_SALES']){
   await page.goto('/reports?report='+mode);
   await expect(page.getByRole('heading',{level:1,name:'Báo cáo cuối ngày'})).toBeVisible();
   await expect(page.getByRole('group',{name:'Loại báo cáo'})).toHaveCount(0);
   await expect(page.getByRole('region',{name:'Kết quả báo cáo'}).getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
 }
 expect(sent).toEqual(Array(4).fill('DAILY_SALES'));
});
