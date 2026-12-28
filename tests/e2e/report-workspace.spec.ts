
import {expect,test} from '@playwright/test';

const session=process.env.MYA_RETURN_E2E_SESSION;
test.skip(!session,'Requires an isolated browser database');

test('keeps preview, paging, chart, XLSX and print on the same report snapshot',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.goto('/reports/workspace');
  await expect(page.getByText('Dữ liệu giả lập',{exact:true})).toBeVisible();
  const yesterday=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
  await page.getByLabel('Từ ngày',{exact:true}).fill(yesterday);
  await page.getByLabel('Đến ngày',{exact:true}).fill(yesterday);
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  await expect(page.getByText('24 dòng · Tổng cả kỳ:')).toContainText('215.000');
  await page.getByRole('button',{name:'Sau',exact:true}).click();
  await expect(page.getByText('MAU024',{exact:true})).toBeVisible();
  await expect(page.getByText('MAU001',{exact:true})).toHaveCount(0);
  await page.getByLabel('Tìm trong kết quả').fill('MAU001');
  await page.getByRole('button',{name:'Tìm',exact:true}).click();
  await expect(page.getByText('MAU001',{exact:true})).toBeVisible();
  await expect(page.getByText('24 dòng · Tổng cả kỳ:')).toContainText('215.000');
  await page.getByRole('button',{name:'Xuất tệp, in'}).click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Xuất Excel'}).click()]);
  expect(download.suggestedFilename()).toMatch(/^BaoCaoMau_ChiTiet_\d{8}-\d{4}\.xlsx$/u);
  await page.getByRole('button',{name:'Biểu đồ',exact:true}).click();
  const chart=page.getByRole('region',{name:'Biểu đồ theo ngày'});
  await expect(chart.getByRole('button',{name:/215\.000/u})).toBeVisible();
  await expect(page.getByRole('button',{name:'Xuất Excel'})).toHaveCount(0);
  await page.getByRole('button',{name:'Bảng',exact:true}).click();
  await page.getByLabel('Hướng giấy').selectOption('landscape');
  const [print]=await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/export')&&r.request().method()==='POST'),
    page.getByRole('button',{name:'Chuẩn bị bản in'}).click(),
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
  const built=async(act:()=>Promise<unknown>)=>{
    const [reply]=await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/reports/snapshots')&&r.request().method()==='POST'),act(),
    ]);
    expect(reply.status()).toBe(201);
    return reply.json();
  };
  const content=(mode:string)=>()=>page.getByLabel('Nội dung').selectOption(mode);
  for(const [mode,label,act] of [['DAILY_SALES','Bán hàng',()=>page.goto('/reports')],['DAILY_GOODS','Hàng hóa',content('DAILY_GOODS')],
    ['DAILY_CASH','Thu chi',content('DAILY_CASH')]] as const){
    expect(await built(act)).toMatchObject({coverage:'POSTED_TEST',filters:{report:mode}});
    await expect(page.getByRole('heading',{level:1,name:'Báo cáo cuối ngày'})).toBeVisible();
    await expect(page.getByRole('heading',{name:label+' · Mya Cosmetics'})).toBeVisible();
  }
  await page.getByRole('button',{name:'Xuất tệp, in'}).click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Xuất Excel'}).click()]);
  expect(download.suggestedFilename()).toMatch(/^BaoCaoCuoiNgay_DAILY_CASH_/u);
  const section=(name:string)=>()=>page.getByRole('group',{name:'Loại báo cáo'}).getByRole('button',{name,exact:true}).click();
  for(const [mode,act] of [['SALES_TIME',section('Bán hàng')],['SALES_GROSS_PROFIT',content('SALES_GROSS_PROFIT')],
    ['SALES_RETURNS',content('SALES_RETURNS')],['GOODS_SALES',section('Hàng hóa')]] as const){
    expect(await built(act)).toMatchObject({coverage:'POSTED_TEST',filters:{report:mode}});
    if(mode==='GOODS_SALES'){
      await page.getByLabel('Gộp theo').selectOption('GROUP');
      expect(await built(()=>page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click())).toMatchObject({filters:{report:mode,groupBy:'GROUP'}});
    }
    await expect(page.getByRole('heading',{level:1,name:mode==='GOODS_SALES'?'Báo cáo hàng hóa':'Báo cáo bán hàng'})).toBeVisible();
    await page.getByRole('button',{name:'Top 10',exact:true}).click();
    await expect(page.getByRole('region',{name:'Biểu đồ Top 10'})).toBeVisible();
    await expect(page.getByRole('button',{name:'Biểu đồ',exact:true})).toHaveCount(mode==='GOODS_SALES'?0:1);
  }
  await page.setViewportSize({width:390,height:850});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('keeps long SKU filters inside the daily report on narrow screens',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.goto('/reports');
  await page.getByLabel('Nội dung').selectOption('DAILY_GOODS');
  const sku='A'.repeat(100);
  await page.getByLabel('Mã SKU (không bắt buộc)').fill(sku);
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  const meta=page.locator('.report-meta');
  await expect(meta).toContainText(sku);
  for(const width of [320,390,768]){
    await page.setViewportSize({width,height:850});
    await expect.poll(()=>meta.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
test('171.7: report navigation, zoom, transient failure and export retry preserve the current snapshot',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.goto('/reports/workspace');
  const yesterday=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
  await page.getByLabel('Từ ngày',{exact:true}).fill(yesterday);
  await page.getByLabel('Đến ngày',{exact:true}).fill(yesterday);
  const create=()=>page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  await create();
  const total=page.getByText('24 dòng · Tổng cả kỳ:');
  await expect(total).toContainText('215.000');
  await expect(page.getByRole('button',{name:'Đầu',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Cuối',exact:true}).click();
  await expect(page.getByText('MAU024',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Sau',exact:true})).toBeDisabled();
  for(const invalid of ['0','3']){
    await page.getByLabel('Trang',{exact:true}).fill(invalid);
    await page.getByRole('button',{name:'Đến trang'}).click();
    await expect(page.getByText('MAU024',{exact:true})).toBeVisible();
  }
  await page.getByLabel('Trang',{exact:true}).fill('1');
  await page.getByRole('button',{name:'Đến trang'}).click();
  await expect(page.getByText('MAU001',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Phóng to'}).click();
  await expect(page.getByText('110%',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Thu nhỏ'}).click();
  await expect(page.getByText('100%',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Xuất tệp, in'}).click();
  await expect(page.getByLabel('Hướng giấy')).toHaveValue('portrait');
  await page.getByLabel('Hướng giấy').selectOption('landscape');
  await expect(page.getByLabel('Kết quả báo cáo')).toHaveAttribute('data-orientation','landscape');
  await page.getByRole('button',{name:'Toàn màn hình'}).click();
  await expect.poll(()=>page.evaluate(()=>document.fullscreenElement?.getAttribute('aria-label'))).toBe('Kết quả báo cáo');
  await page.getByRole('button',{name:'Toàn màn hình'}).click();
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
  await create();
  await expect(page.getByRole('alert')).toContainText('Lỗi nguồn thử');
  await expect(total).toHaveCount(0);
  await create();
  await expect(total).toContainText('215.000');
  expect(builds).toBe(2);

  let exports=0,release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/v1/reports/snapshots/*/export',async route=>{
    exports++;
    if(exports===1){await pending;return route.fulfill({status:503,json:{detail:'Lỗi xuất thử'}});}
    return route.continue();
  });
  const exportButton=page.getByRole('button',{name:'Xuất Excel'});
  await exportButton.click();
  try {
    await expect.poll(()=>exports).toBe(1);
    await expect(exportButton).toBeDisabled();
    await expect(page.getByRole('button',{name:'Chuẩn bị bản in'})).toBeDisabled();
  } finally {release();}
  await expect(page.getByRole('alert')).toContainText('Lỗi xuất thử');
  const [download]=await Promise.all([page.waitForEvent('download'),exportButton.click()]);
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/u);
  expect(exports).toBe(2);
  await expect(total).toContainText('215.000');
});

test('171.7: only agreed report modes and filters, empty range, validation and chart share one live snapshot',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.goto('/reports');
  await expect(page.getByRole('heading',{name:'Bán hàng · Mya Cosmetics'})).toBeVisible();
  const sections=page.getByRole('group',{name:'Loại báo cáo'});
  await expect(sections.getByRole('button')).toHaveText(['Cuối ngày','Bán hàng','Hàng hóa','Đặt hàng','Khách hàng','Nhà cung cấp','Nhân viên']);
  const sales=sections.getByRole('button',{name:'Bán hàng',exact:true});
  await sales.click();
  await expect(page.getByRole('heading',{level:1,name:'Báo cáo bán hàng'})).toBeVisible();
  await expect(page.getByLabel('Nội dung').locator('option')).toHaveText(['Thời gian','Lợi nhuận gộp','Trả hàng','Giảm giá hóa đơn','Nhân viên']);
  await expect(page.getByLabel('Bảng giá',{exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Kênh bán',{exact:true})).toHaveCount(0);
  const first=page.getByLabel('Từ ngày',{exact:true}),last=page.getByLabel('Đến ngày',{exact:true});
  await first.fill('2001-01-02');
  await last.fill('2001-01-01');
  let builds=0;
  page.on('request',r=>{if(r.url().endsWith('/reports/snapshots')&&r.method()==='POST')builds++;});
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  expect(await last.evaluate((e:HTMLInputElement)=>e.validity.rangeUnderflow)).toBe(true);
  expect(builds).toBe(0);
  await first.fill('2001-01-01');
  await last.fill('2001-01-01');
  const built=page.waitForResponse(r=>r.url().endsWith('/reports/snapshots')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  const snapshot=await (await built).json();
  expect(snapshot).toMatchObject({count:0,totalVnd:'0',filters:{report:'SALES_TIME',from:'2001-01-01',to:'2001-01-01'}});
  await expect(page.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
  await page.getByRole('button',{name:'Biểu đồ',exact:true}).click();
  await expect(page.getByRole('region',{name:'Biểu đồ theo ngày'})).toContainText('Không có dữ liệu để vẽ.');
  await expect(page.getByRole('button',{name:'Xuất Excel'})).toHaveCount(0);
  await page.getByRole('button',{name:'Bảng',exact:true}).click();
  await expect(page.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
  expect(builds).toBe(1);
  const goods=sections.getByRole('button',{name:'Hàng hóa',exact:true});
  await goods.click();
  await expect(page.getByRole('heading',{level:1,name:'Báo cáo hàng hóa'})).toBeVisible();
  await expect(page.getByLabel('Nội dung').locator('option')).toHaveText(['Bán hàng theo hàng hóa','Lợi nhuận','Giá trị kho','Xuất nhập tồn','Xuất nhập tồn chi tiết']);
  await expect(page.getByLabel('Gộp theo')).toHaveValue('SKU');
  await expect(page.getByRole('button',{name:'Top 10',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Top 10',exact:true}).click();
  await expect(page.getByRole('region',{name:'Biểu đồ Top 10'})).toContainText('Không có dữ liệu để vẽ.');
  await expect(page.getByRole('button',{name:'Xuất Excel'})).toHaveCount(0);
  await expect(first).toHaveValue('2001-01-01');
  await expect(last).toHaveValue('2001-01-01');
  expect(builds).toBe(2);
});
