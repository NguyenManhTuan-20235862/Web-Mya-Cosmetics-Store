import { expect,test } from '@playwright/test';
import { pickDatePreset, pickDateRange } from './filter-date.js';
import { readFile } from 'node:fs/promises';
const path='/inventory/stocktakes',one='10000000-0000-4000-8000-000000000001',two='10000000-0000-4000-8000-000000000002';
const time='2026-12-17T11:00:00.000Z';
const row=(id:string,code:string)=>({id,code,status:'DRAFT',note:'',creator:'Admin mẫu',creatorId:one,createdAt:time,updatedAt:time,finalizedAt:null,finalizedBy:null,finalizedByName:null,version:1,cancelReason:null,valueVnd:null,lineCount:0,countedCount:0,differenceCount:0,totalActual:null,netDelta:null,totalIncrease:null,totalDecrease:null,increaseValueVnd:null,decreaseValueVnd:null,canEdit:true,canEditNote:true,canUpdateNote:true,canCopy:true,canBalance:true,canCancel:true});
for(const width of [390,768,1440])test('168.2 stocktake selection, export, navigation, date, star and hidden code at '+width,async({page})=>{
  test.setTimeout(90000); // Multiple list navigations and a real file download on an isolated Vite server.
  await page.setViewportSize({width,height:900});
  const first=row(one,'KK000001'),second=row(two,'KK000002');
  let stars=[one],columns=['code','status'];
  const exports:unknown[]=[];
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake'],id:one,role:'ADMIN',displayName:'Admin mẫu',permissions:[]}}));
  await page.route('**/health/ready',route=>route.fulfill({json:{status:'ok'}}));
  await page.route('**/api/v1/stocktake-list-columns',route=>{
    if(route.request().method()==='PUT')columns=route.request().postDataJSON().columns;
    return route.fulfill({json:{columns}});
  });
  await page.route('**/api/v1/stocktake-favorites',route=>route.fulfill({json:{ids:stars}}));
  await page.route('**/api/v1/stocktakes/*/favorite',route=>{
    const id=route.request().url().split('/').at(-2)!;const starred=route.request().postDataJSON().starred;
    stars=starred?[...new Set([...stars,id])]:stars.filter(value=>value!==id);
    return route.fulfill({json:{id,starred}});
  });
  await page.route('**/api/v1/stocktakes?*',route=>{
    const q=new URL(route.request().url()).searchParams,p=Number(q.get('page')??1);
    const filtered=q.get('starred')==='1';
    const items=filtered?[first,second].filter(row=>stars.includes(row.id)):(p===1?[first]:p===2?[second]:[]);
    const total=filtered?items.length:21;
    return route.fulfill({json:{items,total,page:p,pageSize:20,hasMore:p<2,people:{creators:[]},categories:[]}});
  });
  await page.route('**/api/v1/stocktakes/'+one,route=>route.fulfill({json:{...first,lines:[]}}));
  await page.route('**/api/v1/stocktakes/'+two,route=>route.fulfill({json:{...second,lines:[]}}));
  await page.route('**/api/v1/stocktakes/export',route=>{
    exports.push(route.request().postDataJSON());
    return route.fulfill({body:'Mã phiếu\r\nKK000001\r\nKK000002\r\n',headers:{'content-type':'text/csv','content-disposition':'attachment; filename="KiemKho_test.csv"'}});
  });
  await page.goto(path+'?q=KK');
  await page.getByRole('checkbox',{name:'Chọn KK000001'}).check();
  await page.getByRole('button',{name:'Trang sau'}).click();
  await page.getByRole('checkbox',{name:'Chọn KK000002'}).check();
  await expect(page.getByText('Đã chọn 2 phiếu')).toBeVisible();
  await page.getByRole('button',{name:'Xuất file',exact:true}).click();
  await page.getByLabel('Định dạng').selectOption('csv');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Tải file'}).click()]);
  expect(exports).toEqual([{format:'csv',scope:'selected',ids:[one,two]}]);
  expect(await readFile(await download.path(),'utf8')).toContain('KK000002');
  await page.getByRole('link',{name:'Kiểm kho',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Kiểm kho',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Quay lại'}).click();
  await expect(page.getByRole('link',{name:'KK000002'})).toBeVisible();
  await expect(page).toHaveURL(/q=KK.*page=2/u);
  await page.getByRole('button',{name:'Cấu hình cột'}).click();
  await page.getByRole('checkbox',{name:'Mã kiểm kho',exact:true}).uncheck();
  await expect(page.getByRole('checkbox',{name:'Trạng thái',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Lưu cột'}).click();
  await expect(page.getByRole('columnheader',{name:'Mã kiểm kho'})).toHaveCount(0);
  await page.getByRole('link',{name:'Mở phiếu KK000002'}).click();
  await expect(page.getByRole('region',{name:'Chi tiết phiếu kiểm kho'})).toContainText('KK000002');
  const starButton=page.getByRole('button',{name:'Chỉ phiếu đánh dấu'});
  if(await starButton.isVisible())await starButton.click();
  else{
    const sidebar=page.locator('aside.work-filter');
    if(!await sidebar.isVisible())await page.getByRole('button',{name:/^Bộ lọc/u}).click();
    await sidebar.getByRole('checkbox',{name:'Chỉ phiếu đánh dấu'}).click();
  }
  await expect(page.getByRole('link',{name:'Mở phiếu KK000001'})).toBeVisible();
  await page.getByRole('button',{name:'Bỏ đánh dấu KK000001'}).click();
  await expect(page.getByText('Không có phiếu phù hợp bộ lọc.')).toBeVisible();
  await page.goto(path+'?page=99');
  await expect(page).toHaveURL(/page=2/u);
  const filter=page.locator('aside.work-filter');
  if(!await filter.isVisible())await page.getByRole('button',{name:/^Bộ lọc/u}).click();
  for(const [period,label] of [['today','Hôm nay'],['yesterday','Hôm qua'],['thisWeek','Tuần này'],['month','Tháng này'],['previous','Tháng trước']] as const){
    await pickDatePreset(page,'Ngày tạo',label);
    await expect.poll(()=>new URL(page.url()).searchParams.get('period')).toBe(period);
    expect(new URL(page.url()).searchParams.get('from')).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(new URL(page.url()).searchParams.get('to')).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
  }
  await pickDateRange(page,'Ngày tạo','2026-12-01','2026-12-17');
  await expect(page).toHaveURL(/from=2026-12-01/u);
  expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBe(width);
});
