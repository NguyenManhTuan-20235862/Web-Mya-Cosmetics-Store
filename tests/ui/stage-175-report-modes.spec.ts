import {expect,test} from '@playwright/test';
import {dateBoxes} from './filter-date.js';
import {reportScreen} from './report-panel.js';
const id=(n:number)=>'17500000-0000-4000-8000-'+String(n).padStart(12,'0');
const modes=['SALES_DISCOUNTS','SALES_EMPLOYEES','GOODS_PROFIT','GOODS_STOCK_VALUE','GOODS_STOCK_MOVEMENT','GOODS_STOCK_DETAIL'] as const;
const at='2026-12-28T09:00:00Z';
for(const width of [390,768,1440]){
test('175 Admin mode filters, snapshot and responsive navigation '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 const seen:Record<string,unknown>[]=[];
 const category=id(2),seller=id(3);
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:id(1),displayName:'Admin mẫu',role:'ADMIN',permissions:[],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options*',r=>r.fulfill({json:{customers:[],sellers:[{id:seller,label:'NV mẫu'}],creators:[],categories:[{id:category,label:'Nhóm mẫu'}],truncated:false}}));
 const snapshot=()=>{
  const filters=seen.at(-1)!,report=String(filters.report),stock=report.startsWith('GOODS_STOCK_'),money=!stock||report==='GOODS_STOCK_VALUE';
  const row={id:id(9),code:'SKU-175',label:'Mẫu 175',at,amountVnd:money?(stock?'1000.123456':'1000'):null,values:['Chai'],...(stock?{source:{kind:'product',id:id(10)}}:{})};
  return {id:id(100+seen.length),filters,asOf:at,expiresAt:at,coverage:'POSTED_TEST',storeName:'Mya',page:1,pageSize:20,count:1,matched:1,totalVnd:row.amountVnd,series:[],rows:[row],top10:[],projection:{money,columns:[{label:'ĐVT cơ sở',money:false}],notes:[],stats:[{label:'SL Chai',value:'2'}]}};
 };
 await page.route('**/api/v1/reports/snapshots',r=>{seen.push(r.request().postDataJSON());return r.fulfill({status:201,json:snapshot()});});
 await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:snapshot()}));
 for(const mode of modes){
  await page.goto('/reports?report='+mode);
  await expect.poll(()=>seen.at(-1)?.report).toBe(mode);
  const {panel,sheet,lines,send}=reportScreen(page);
  await expect(lines.filter({hasText:'SKU-175'})).toBeVisible();
  if(!await panel.isVisible())await page.getByRole('button',{name:'Bộ lọc',exact:true}).click();
  await expect(panel.getByLabel('Mối quan tâm')).toHaveValue(mode);
  await expect(dateBoxes(page,'Thời gian').first()).toContainText('Hôm nay');
  if(mode==='SALES_EMPLOYEES'){
   await expect(panel.getByRole('button',{name:/^Nhân viên /})).toBeVisible();
   await expect(panel.getByRole('combobox',{name:'Phương thức bán hàng',exact:true})).toHaveCount(0);
  }else if(mode==='GOODS_PROFIT'){
   await send(()=>panel.getByRole('checkbox',{name:'Gộp theo nhóm hàng'}).check());
   expect(await send(()=>panel.getByRole('searchbox',{name:'Hàng hóa'}).fill('SKU-175'))).toMatchObject({report:mode,groupBy:'GROUP',sku:'SKU-175'});
  }else if(mode.startsWith('GOODS_STOCK_')){
   await expect(panel.locator('.report-merge')).toHaveCount(0);
   await expect(panel.getByRole('button',{name:/^Nhân viên /})).toHaveCount(0);
   if(mode==='GOODS_STOCK_VALUE')await expect(sheet.getByText('1.000,123456 ₫',{exact:true}).first()).toBeVisible();
   if(mode==='GOODS_STOCK_DETAIL')await expect(panel.getByRole('button',{name:'Biểu đồ',exact:true})).toHaveCount(0);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
 }
});
}
test('175 all six admin deep links fall back to daily for Staff even with money and export grants',async({page})=>{
 const sent:string[]=[];
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:id(1),displayName:'Staff mẫu',role:'STAFF',permissions:['report.daily.view','report.daily.money','report.daily.export','report.daily.print'],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options*',r=>r.fulfill({json:{customers:[],sellers:[],creators:[],categories:[],truncated:false}}));
 const snapshot=(filters:unknown)=>({id:id(19),filters,asOf:at,expiresAt:at,coverage:'POSTED_TEST',storeName:'Mya',page:1,pageSize:20,count:0,matched:0,totalVnd:'0',rows:[],series:[]});
 await page.route('**/api/v1/reports/snapshots',r=>{const f=r.request().postDataJSON();sent.push(f.report);return r.fulfill({status:201,json:snapshot(f)});});
 await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:snapshot({report:'DAILY_SALES',from:'2026-12-28',to:'2026-12-28'})}));
 for(const mode of modes){
  await page.goto('/reports?report='+mode);
  await expect(page.getByRole('heading',{name:'Báo cáo cuối ngày',level:1})).toBeVisible();
  await expect(page.getByRole('group',{name:'Loại báo cáo'})).toHaveCount(0);
  await expect(page.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
 }
 expect(sent).toEqual(Array(6).fill('DAILY_SALES'));
});
