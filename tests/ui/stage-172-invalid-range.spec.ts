import {expect,test} from '@playwright/test';

for(const width of [390,1440])test('172.2 AC-REPORT-013: rejected range opens the filter panel and hides the previous numbers at '+width,async({page})=>{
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
  const result=page.getByRole('region',{name:'Kết quả báo cáo'}),row=result.getByRole('rowheader',{name:'HD000001'});
  await expect(row).toBeVisible();
  const toggle=page.getByRole('button',{name:/^Bộ lọc/});
  if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
  await page.getByLabel('Từ giờ (không bắt buộc)').fill('09:00');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await page.getByRole('group',{name:'Loại báo cáo'}).getByRole('button',{name:'Bán hàng',exact:true}).click();
  const message=page.getByRole('alert').filter({hasText:'Lọc giờ chỉ hỗ trợ một ngày'});
  await expect(message).toBeInViewport();
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(row).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Xuất Excel'})).toHaveCount(0);
  await expect(result.getByText('Sửa bộ lọc rồi lập lại báo cáo.')).toBeVisible();
  expect(inputs).toHaveLength(1);
  await page.getByLabel('Đến trước giờ').fill('10:00');
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  await expect(row).toBeVisible();
  await expect(message).toHaveCount(0);
  expect(inputs.at(-1)).toMatchObject({report:'SALES_TIME',fromTime:'09:00',untilTime:'10:00'});
});
