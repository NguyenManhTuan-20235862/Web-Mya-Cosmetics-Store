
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