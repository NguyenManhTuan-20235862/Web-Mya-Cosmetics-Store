import {expect,test,type Page} from '@playwright/test';
import {catalogSession} from './staff.js';

const endpoint='**/api/v1/settings/origin/reconciliation';
async function open(page:Page,role:'ADMIN'|'READER',enabled:boolean,alert=true){
  let requests=0;
  await page.route('**/api/v1/**',route=>route.fulfill({status:404,json:{code:'FIXTURE_UNAVAILABLE'}}));
  await page.route('**/api/v1/session',route=>route.fulfill({json:{id:'origin-alert-'+role,displayName:'Fixture',...catalogSession(role),enabledModules:['goods','stocktake','origin']}}));
  await page.route('**/api/v1/dashboard/inventory',route=>route.fulfill({json:{quantity:'5',valueVnd:role==='ADMIN'?'0.000000':null,inStock:1,lowStock:0,zeroStock:0,negative:0,canSeeValue:role==='ADMIN',asOf:new Date().toISOString()}}));
  await page.route(endpoint,route=>{
    requests++;
    return route.fulfill({json:{enabled,alert,dueDay:'2026-12-23',awaiting:1,runs:[{
      id:'fixture-run',clientId:'fixture-client',runDay:'2026-12-23',capturedAt:'2026-12-23T02:01:00+07:00',snapshotWatermark:'5',itemCount:3,
      diagnostics:{warehouseUnavailable:false,unmappedActive:2,missingMappedCatalog:0,missingOrderProjection:1,pendingEvents:3,laggedEvents:1},comparison:'NOT_REPORTED',
    }]}});
  });
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
  return ()=>requests;
}
test('Admin sees verified local reconciliation alert, not a cross-system match',async({page})=>{
  const requests=await open(page,'ADMIN',true);
  const panel=page.getByRole('region',{name:'Cảnh báo đối soát Store–Origin'});
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('1 tài khoản tích hợp chưa có báo cáo đêm đến hạn.');
  await expect(panel).not.toContainText('chưa có ánh xạ');
  await expect(panel).toContainText('Chưa có kết quả so sánh từ Origin.');
  await expect(panel).toContainText('không tự sửa dữ liệu');
  expect(requests()).toBeGreaterThan(0);
  await page.setViewportSize({width:390,height:850});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('Staff never requests Admin reconciliation data',async({page})=>{
  const requests=await open(page,'READER',true);
  await expect(page.getByRole('region',{name:'Cảnh báo đối soát Store–Origin'})).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Tổng lượng tồn',exact:true})).toBeVisible();
  expect(requests()).toBe(0);
});
test('disabled integration hides alert even for Admin',async({page})=>{
  const requests=await open(page,'ADMIN',false);
  await expect.poll(requests).toBeGreaterThan(0);
  await expect(page.getByRole('region',{name:'Cảnh báo đối soát Store–Origin'})).toHaveCount(0);
});
