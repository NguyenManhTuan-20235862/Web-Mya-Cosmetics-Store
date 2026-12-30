import {expect,test} from '@playwright/test';
import {pickDatePreset} from './filter-date.js';
import {reportScreen} from './report-panel.js';

for(const width of [390,1440])test('172.2 AC-REPORT-013: rejected hours show the reason and hide the previous numbers at '+width,async({page})=>{
  await page.setViewportSize({width,height:844});
  const id='20000000-0000-4000-8000-000000000173',at='2026-12-26T03:00:00Z';
  const inputs:{report:string}[]=[];
  const snapshot=()=>({id,filters:inputs.at(-1),storeName:'Cửa hàng mẫu',asOf:at,expiresAt:at,coverage:'POSTED_TEST',page:1,pageSize:20,count:1,matched:1,totalVnd:'52000',
    projection:{money:true,notes:[],columns:[]},rows:[{id:'r',code:'HD000001',label:'Khách lẻ',at,amountVnd:'52000'}],series:[],top10:[]});
  await page.route('**/api/v1/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/session'))return route.fulfill({json:{id,role:'ADMIN',displayName:'Kiểm thử',permissions:[],enabledModules:['goods','stocktake','sales','reports'],cashbookWorkspace:true}});
    if(path.endsWith('/reports/filter-options'))return route.fulfill({json:{truncated:false,customers:[],sellers:[],creators:[],categories:[]}});
    if(path.endsWith('/reports/snapshots')){inputs.push(route.request().postDataJSON());return route.fulfill({status:201,json:snapshot()});}
    if(path.includes('/reports/snapshots/'))return route.fulfill({json:snapshot()});
    return route.fulfill({status:404,json:{detail:'Không có dữ liệu thử'}});
  });
  await page.goto('/reports');
  const {panel,sheet,result,lines}=reportScreen(page),row=lines.filter({hasText:'HD000001'});
  await expect(row).toBeVisible();
  const toggle=page.getByRole('button',{name:/^(Bộ|Ẩn bộ|Hiện bộ) lọc/});
  if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
  await panel.getByLabel('Từ giờ').fill('10:00');
  await panel.getByLabel('Đến trước giờ').fill('09:00');
  const message=panel.getByRole('alert');
  await expect(message).toHaveText('Giờ kết thúc phải sau giờ bắt đầu.');
  await expect(message).toBeInViewport();
  await expect(row).toHaveCount(0);
  await expect(sheet.getByText('Sửa giờ ở bộ lọc để xem báo cáo.')).toBeVisible();
  for(const name of ['Làm mới','In báo cáo'])await expect(result.getByRole('button',{name,exact:true})).toBeDisabled();
  await panel.getByLabel('Đến trước giờ').fill('11:00');
  await expect(row).toBeVisible();
  await expect(message).toHaveCount(0);
  expect(inputs.at(-1)).toMatchObject({report:'DAILY_SALES',fromTime:'10:00',untilTime:'11:00'});
  expect(inputs.some(x=>JSON.stringify(x).includes('"untilTime":"09:00"'))).toBe(false);
  // Kỳ nhiều ngày thì ẩn ô giờ và không gửi giờ đã gõ.
  await pickDatePreset(page,'Thời gian','7 ngày qua');
  await expect(panel.getByLabel('Từ giờ')).toHaveCount(0);
  await expect.poll(()=>inputs.at(-1)).not.toHaveProperty('fromTime');
});
