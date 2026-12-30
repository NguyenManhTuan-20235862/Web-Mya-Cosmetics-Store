import {expect,test,type Page} from '@playwright/test';
import {openDateRange,pickDateRange} from '../ui/filter-date.js';
import {reportScreen} from '../ui/report-panel.js';

const session=process.env.MYA_RETURN_E2E_SESSION;
test.skip(!session,'Requires an isolated browser database');

const day=(iso:string)=>iso.split('-').reverse().join('/');
const exportAs=(page:Page,name:string)=>async()=>{
  const {result}=reportScreen(page);
  await result.getByRole('button',{name:'Xuất file',exact:true}).click();
  await result.getByRole('button',{name,exact:true}).click();
};

test('keeps preview, paging, chart, XLSX and print on the same report snapshot',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  const {result,sheet,lines,total,panel,view,built}=reportScreen(page);
  await built(()=>page.goto('/reports/workspace'));
  await expect(page.getByText('Dữ liệu giả lập',{exact:true})).toBeVisible();
  const yesterday=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
  await built(()=>pickDateRange(page,'Thời gian',yesterday,yesterday));
  await expect(sheet).toContainText('Ngày '+day(yesterday));
  await expect(total).toContainText('24 dòng');
  await expect(total).toContainText('215.000');
  await result.getByRole('button',{name:'Trang sau',exact:true}).click();
  await expect(lines.filter({hasText:'MAU024'})).toBeVisible();
  await expect(lines.filter({hasText:'MAU001'})).toHaveCount(0);
  await result.getByRole('button',{name:'Tìm trong báo cáo',exact:true}).click();
  await result.getByRole('searchbox',{name:'Nội dung cần tìm'}).fill('MAU001');
  await result.getByRole('button',{name:'Tìm',exact:true}).click();
  await expect(lines).toHaveText(['MAU001']);
  await expect(total).toContainText('24 dòng');
  await expect(total).toContainText('215.000');
  const [download]=await Promise.all([page.waitForEvent('download'),exportAs(page,'Xuất Excel')()]);
  expect(download.suggestedFilename()).toMatch(/^BaoCaoMau_ChiTiet_\d{8}-\d{4}\.xlsx$/u);
  await view('Biểu đồ');
  const chart=page.getByRole('region',{name:'Biểu đồ theo ngày'});
  await expect(chart.getByRole('button',{name:/215\.000/u})).toBeVisible();
  await expect(page.getByRole('button',{name:'Xuất file'})).toHaveCount(0);
  await view('Báo cáo');
  await panel.getByLabel('Hướng giấy').selectOption('landscape');
  const [print]=await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/export')&&r.request().method()==='POST'),
    result.getByRole('button',{name:'In báo cáo',exact:true}).click(),
  ]);
  expect(print.status()).toBe(200);
  expect(print.headers()['content-disposition']).toMatch(/^inline;/u);
  expect((await print.body()).subarray(0,4).toString()).toBe('%PDF');
  await expect(page.getByRole('link',{name:'Mở PDF để in'})).toBeVisible();
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:850});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('opens daily posted reports and exports the selected mode',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  // Mở màn, đổi mục hoặc đổi nội dung đều tự lập báo cáo; chờ phản hồi quanh chính thao tác đó.
  const {sheet,panel,view,section,built}=reportScreen(page);
  const content=(mode:string)=>()=>panel.getByLabel('Mối quan tâm').selectOption(mode);
  for(const [mode,label,act] of [['DAILY_SALES','bán hàng',()=>page.goto('/reports')],['DAILY_GOODS','hàng hóa',content('DAILY_GOODS')],
    ['DAILY_CASH','thu chi',content('DAILY_CASH')]] as const){
    expect((await built(act)).data).toMatchObject({coverage:'POSTED_TEST',filters:{report:mode}});
    await expect(page.getByRole('heading',{level:1,name:'Báo cáo cuối ngày'})).toBeVisible();
    await expect(sheet.getByRole('heading',{name:'Báo cáo cuối ngày về '+label})).toBeVisible();
    await expect(sheet.getByText('Cửa hàng: Mya Cosmetics')).toBeVisible();
  }
  const [download]=await Promise.all([page.waitForEvent('download'),exportAs(page,'Xuất Excel')()]);
  expect(download.suggestedFilename()).toMatch(/^BaoCaoCuoiNgay_DAILY_CASH_/u);
  const open=(name:string)=>()=>section(name);
  for(const [mode,act] of [['SALES_TIME',open('Bán hàng')],['SALES_GROSS_PROFIT',content('SALES_GROSS_PROFIT')],
    ['SALES_RETURNS',content('SALES_RETURNS')],['GOODS_SALES',open('Hàng hóa')]] as const){
    expect((await built(act)).data).toMatchObject({coverage:'POSTED_TEST',filters:{report:mode}});
    if(mode==='GOODS_SALES')
      expect((await built(()=>panel.getByRole('checkbox',{name:'Gộp theo nhóm hàng'}).check())).data).toMatchObject({filters:{report:mode,groupBy:'GROUP'}});
    await expect(page.getByRole('heading',{level:1,name:mode==='GOODS_SALES'?'Báo cáo hàng hóa':'Báo cáo bán hàng'})).toBeVisible();
    await view('Biểu đồ');
    await expect(page.getByRole('region',{name:'Biểu đồ Top 10'})).toBeVisible();
    await expect(page.getByRole('region',{name:'Biểu đồ theo ngày'})).toHaveCount(mode==='GOODS_SALES'?0:1);
    await view('Báo cáo');
  }
  await page.setViewportSize({width:390,height:850});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('keeps long SKU filters inside the daily report on narrow screens',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  const {sheet,panel,built}=reportScreen(page);
  await built(()=>page.goto('/reports'));
  await built(()=>panel.getByLabel('Mối quan tâm').selectOption('DAILY_GOODS'));
  const sku='A'.repeat(100);
  await panel.getByLabel('Hàng hóa',{exact:true}).fill(sku);
  const head=sheet.locator('.report-sheet > header');
  await expect(head).toContainText(sku);
  for(const width of [320,390,768]){
    await page.setViewportSize({width,height:850});
    await expect.poll(()=>head.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
test('171.7: report navigation, zoom, transient failure and export retry preserve the current snapshot',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  const {result,lines,total,panel,built,refresh}=reportScreen(page);
  await built(()=>page.goto('/reports/workspace'));
  const yesterday=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
  await built(()=>pickDateRange(page,'Thời gian',yesterday,yesterday));
  await expect(total).toContainText('24 dòng');
  await expect(total).toContainText('215.000');
  const tool=(name:string)=>result.getByRole('button',{name,exact:true}),sheetNo=result.getByLabel('Số trang');
  await expect(tool('Trang trước')).toBeDisabled();
  await tool('Trang sau').click();
  await expect(lines.filter({hasText:'MAU024'})).toBeVisible();
  await expect(tool('Trang sau')).toBeDisabled();
  for(const invalid of ['0','3']){
    await sheetNo.fill(invalid);
    await sheetNo.press('Enter');
    await expect(lines.filter({hasText:'MAU024'})).toBeVisible();
  }
  await sheetNo.fill('1');
  await sheetNo.press('Enter');
  await expect(lines.filter({hasText:'MAU001'})).toBeVisible();
  await tool('Phóng to').click();
  await expect(page.getByText('110%',{exact:true})).toBeVisible();
  await tool('Thu nhỏ').click();
  await expect(page.getByText('100%',{exact:true})).toBeVisible();
  await expect(panel.getByLabel('Hướng giấy')).toHaveValue('portrait');
  await panel.getByLabel('Hướng giấy').selectOption('landscape');
  await expect(result.locator('.report-desk')).toHaveAttribute('data-orientation','landscape');
  await tool('Toàn màn hình').click();
  await expect.poll(()=>page.evaluate(()=>document.fullscreenElement?.getAttribute('aria-label'))).toBe('Kết quả báo cáo');
  await tool('Toàn màn hình').click();
  await expect.poll(()=>page.evaluate(()=>document.fullscreenElement===null)).toBe(true);
  await expect(total).toContainText('215.000');

  // A deliberate transport failure before retry, then the same actual backend.
  let builds=0;
  await page.route('**/api/v1/reports/snapshots',async route=>{
    if(route.request().method()!=='POST')return route.continue();
    builds++;
    if(builds===1)return route.fulfill({status:503,json:{detail:'Lỗi nguồn thử'}});
    return route.continue();
  });
  await refresh();
  await expect(page.getByRole('alert')).toContainText('Lỗi nguồn thử');
  await expect(total).toHaveCount(0);
  await tool('Thử lại').click();
  await expect(total).toContainText('215.000');
  expect(builds).toBe(2);

  let exports=0,release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/v1/reports/snapshots/*/export',async route=>{
    exports++;
    if(exports===1){await pending;return route.fulfill({status:503,json:{detail:'Lỗi xuất thử'}});}
    return route.continue();
  });
  await exportAs(page,'Xuất Excel')();
  try {
    await expect.poll(()=>exports).toBe(1);
    await expect(tool('In báo cáo')).toBeDisabled();
    await tool('Xuất file').click();
    await expect(tool('Xuất Excel')).toBeDisabled();
    await page.keyboard.press('Escape');
  } finally {release();}
  await expect(page.getByRole('alert')).toContainText('Lỗi xuất thử');
  const [download]=await Promise.all([page.waitForEvent('download'),exportAs(page,'Xuất Excel')()]);
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/u);
  expect(exports).toBe(2);
  await expect(total).toContainText('215.000');
});

test('171.7: only agreed report modes and filters, empty range, validation and chart share one live snapshot',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  const {result,sheet,panel,view,section,built}=reportScreen(page);
  await built(()=>page.goto('/reports'));
  await expect(sheet.getByRole('heading',{name:'Báo cáo cuối ngày về bán hàng'})).toBeVisible();
  const menu=page.getByRole('banner').getByRole('navigation',{name:'Quản lý'}),opener=menu.getByRole('button',{name:'Báo cáo',exact:true});
  await opener.click();
  await expect(menu.locator('a[href^="/reports/"]')).toHaveText(['Cuối ngày','Bán hàng','Đặt hàng','Hàng hóa','Khách hàng','Nhà cung cấp','Nhân viên']);
  await opener.press('Escape');
  await built(()=>section('Bán hàng'));
  await expect(page.getByRole('heading',{level:1,name:'Báo cáo bán hàng'})).toBeVisible();
  await expect(panel.getByLabel('Mối quan tâm').locator('option')).toHaveText(['Thời gian','Lợi nhuận gộp','Trả hàng','Giảm giá hóa đơn','Nhân viên']);
  await expect(panel.getByLabel('Bảng giá')).toHaveCount(0);
  await expect(panel.getByLabel('Kênh bán')).toHaveCount(0);
  let builds=0;
  page.on('request',r=>{if(r.url().endsWith('/reports/snapshots')&&r.method()==='POST')builds++;});
  const range=await openDateRange(page,'Thời gian');
  await range.from.fill('2001-01-02');
  await range.to.fill('2001-01-01');
  await expect(range.dialog.getByRole('alert')).toContainText('Chọn khoảng không quá 31 ngày');
  await expect(range.apply).toBeDisabled();
  expect(builds).toBe(0);
  await range.from.fill('2001-01-01');
  const {data}=await built(()=>range.apply.click());
  expect(data).toMatchObject({count:0,totalVnd:'0',filters:{report:'SALES_TIME',from:'2001-01-01',to:'2001-01-01'}});
  await expect(sheet.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
  await view('Biểu đồ');
  await expect(page.getByRole('region',{name:'Biểu đồ theo ngày'})).toContainText('Không có dữ liệu trong kỳ.');
  await expect(result.getByRole('button',{name:'Xuất file'})).toHaveCount(0);
  await view('Báo cáo');
  await expect(sheet.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
  expect(builds).toBe(1);
  await built(()=>section('Hàng hóa'));
  await expect(page.getByRole('heading',{level:1,name:'Báo cáo hàng hóa'})).toBeVisible();
  await expect(panel.getByLabel('Mối quan tâm').locator('option')).toHaveText(['Bán hàng','Lợi nhuận','Giá trị kho','Xuất nhập tồn','Xuất nhập tồn chi tiết']);
  for(const name of ['Gộp hàng hóa cùng loại','Gộp theo nhóm hàng'])await expect(panel.getByRole('checkbox',{name})).not.toBeChecked();
  expect(builds).toBe(2);
  await built(()=>pickDateRange(page,'Thời gian','2001-01-01','2001-01-01'));
  await view('Biểu đồ');
  await expect(page.getByRole('region',{name:'Biểu đồ Top 10'})).toContainText('Không có dữ liệu trong kỳ.');
  await expect(result.getByRole('button',{name:'Xuất file'})).toHaveCount(0);
  expect(builds).toBe(3);
});
