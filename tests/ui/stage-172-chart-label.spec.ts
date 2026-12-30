import {expect,test} from '@playwright/test';

import {pickDateRange} from './filter-date.js';
import {reportScreen} from './report-panel.js';

test('172.1 AC-RSALES-021: gross profit chart explicitly labels net sales, not gross profit',async({page})=>{
  const id='20000000-0000-4000-8000-000000000172';
  const at='2026-12-26T03:00:00Z';
  await page.route('**/api/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/session'))return route.fulfill({json:{id,role:'ADMIN',displayName:'Kiểm thử',permissions:[],enabledModules:['goods','stocktake','sales','reports'],cashbookWorkspace:true}});
    if(path.endsWith('/reports/filter-options'))return route.fulfill({json:{truncated:false,customers:[],sellers:[],creators:[],categories:[]}});
    return route.fulfill({status:404,json:{detail:'Không có dữ liệu thử'}});
  });
  let filters:unknown;
  const snapshot=()=>({id,filters,asOf:at,expiresAt:at,coverage:'POSTED_TEST',page:1,pageSize:20,count:1,matched:1,totalVnd:'52000',projection:{money:true,amountLabel:'Doanh thu thuần (VND)',notes:[],columns:[],stats:[{label:'Lợi nhuận gộp (VND)',value:'22000'}]},rows:[{id:'r',code:'HD000001',label:'Khách lẻ',at,amountVnd:'52000'}],series:[{day:'2026-12-26',amountVnd:'52000'}],top10:[]});
  await page.route('**/api/v1/reports/snapshots',route=>{
    filters=route.request().postDataJSON();
    return route.fulfill({status:201,json:snapshot()});
  });
  await page.route('**/api/v1/reports/snapshots/*',route=>route.fulfill({json:snapshot()}));
  await page.goto('/reports?report=SALES_GROSS_PROFIT');
  await expect(page.getByRole('rowheader',{name:'HD000001'})).toBeVisible();
  expect(filters).toMatchObject({report:'SALES_GROSS_PROFIT'});
  await pickDateRange(page,'Thời gian','2026-12-26','2026-12-26');
  await reportScreen(page).view('Biểu đồ');
  const chart=page.getByRole('region',{name:'Biểu đồ theo ngày'});
  await expect(chart.getByRole('heading',{name:/^Doanh thu thuần/})).toBeVisible();
  await expect(chart.getByRole('button',{name:/26\/12\/2026.*52\.000/})).toBeVisible();
  await expect(chart.getByText(/22\.000/)).toHaveCount(0);
});
