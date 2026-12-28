import {expect,test,type Page} from '@playwright/test';

const session=process.env.MYA_RETURN_E2E_SESSION;
test.skip(!session,'Requires the isolated sales return fixture');

test.beforeEach(async({context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
});

async function openReturn(page:Page) {
  await page.goto('/');
  const nav=page.getByRole('navigation',{name:'Quản lý'});
  await nav.getByRole('button',{name:'Đơn hàng',exact:true}).click();
  await nav.getByRole('link',{name:'Bán hàng POS',exact:true}).click();
  await page.getByLabel('Hàng hóa (F3)',{exact:true}).fill('RET-E2E');
  await page.getByRole('button',{name:/RET-E2E.*Son thử/}).click();
  await page.getByLabel('Số lượng',{exact:true}).fill('2');
  await page.getByLabel('Tiền mặt khách đưa').fill('60000');
  await page.getByLabel(/Xác nhận khoản tiền đã nhận/).check();
  await page.getByRole('button',{name:'Ghi nhận hóa đơn'}).click();
  const notice=page.getByRole('status').filter({hasText:'Đã lưu HD'});
  await expect(notice).toBeVisible();
  const invoice=(await notice.textContent())?.match(/HD\d+/u)?.[0];
  expect(invoice).toBeTruthy();
  await page.getByRole('link',{name:'Về trang quản lý'}).click();
  await nav.getByRole('button',{name:'Đơn hàng',exact:true}).click();
  await nav.getByRole('link',{name:'Trả hàng bán',exact:true}).click();
  await page.getByRole('button',{name:'Lập phiếu trả'}).click();
  await page.getByLabel('Mã hóa đơn gốc',{exact:true}).fill(invoice!);
  await page.getByRole('button',{name:'Tìm hóa đơn gốc'}).click();
  await page.getByLabel('Hóa đơn nguồn').selectOption({label:invoice!});
}

test('bán tại quầy, nhập lại một đơn vị rồi ghi phiếu chi riêng',async({page,baseURL})=>{
  await openReturn(page);
  await page.getByLabel(/Số lượng trả RET-E2E/).fill('1');
  await page.getByLabel('Lý do nhận trả').fill('Còn nguyên hộp');
  await page.getByLabel('Đã nhận hàng và xác nhận hàng còn bán được').check();
  await page.getByRole('button',{name:'Ghi nhận hàng trả'}).click();
  const posted=page.getByRole('status').filter({hasText:'Đã ghi phiếu TH'});
  await expect(posted).toBeVisible();
  const code=(await posted.textContent())?.match(/TH\d+/u)?.[0];
  expect(code).toBeTruthy();
  await page.getByRole('button',{name:'Quay lại'}).click();
  await page.getByRole('button',{name:code!,exact:true}).click();
  await page.getByRole('button',{name:'Hoàn tiền',exact:true}).click();
  await expect(page.getByText('Chưa có phiếu chi hoàn tiền.')).toBeVisible();
  await page.getByLabel('Phiếu thu nguồn').selectOption({index:1});
  await page.getByLabel('Quỹ thực chi').selectOption({index:1});
  await page.getByLabel('Số tiền đã hoàn (VND)').fill('30000');
  await page.getByLabel('Lý do hoàn').fill('Đã trả tại quầy');
  await page.getByLabel('Đã trả tiền thực tế qua quỹ được chọn').check();
  await page.getByRole('button',{name:'Ghi phiếu chi'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi phiếu chi PC'})).toBeVisible();
  const vouchers=await page.request.get(baseURL+'/api/v1/cashbook/vouchers');
  expect(vouchers.ok()).toBeTruthy();
  const items=(await vouchers.json()).items as {sourceCode:string;sourceKind:string;amountVnd:string}[];
  expect(items.filter(i=>i.sourceCode===code).map(i=>[i.sourceKind,i.amountVnd])).toEqual([['POS_RETURN','-30000']]);

  await page.goto('/');
  const metrics=page.getByRole('region',{name:'Kết quả bán hàng hôm nay'});
  await expect(metrics).toContainText('60.000');
  await expect(metrics).toContainText('1 hóa đơn');
  await expect(metrics).toContainText('sau hoàn còn 30.000');
  const chart=page.getByRole('region',{name:'Doanh thu thuần theo kỳ'});
  await chart.getByRole('combobox',{name:'Kỳ biểu đồ doanh thu'}).selectOption('TODAY');
  for(const name of ['Theo ngày','Theo giờ','Theo thứ']){
    await chart.getByRole('button',{name,exact:true}).press('Enter');
    await expect(chart.getByText('Tổng trong kỳ:')).toContainText('30.000');
  }
  await expect(page.getByRole('region',{name:'Top 10 khách mua nhiều nhất'})).toContainText('Khách lẻ');
  const activity=page.getByRole('region',{name:'Hoạt động bán hàng gần đây'});
  await expect(activity).toContainText('Hoàn tiền trả hàng');
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await activity.getByRole('link',{name:code!,exact:true}).first().click();
  await expect(page.getByRole('button',{name:code!,exact:true})).toBeVisible();
  await page.goto('/reports');
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  await expect(page.locator('.report-meta').getByText('Doanh thu (VND):',{exact:false})).toContainText('30.000');
  await expect(page.getByRole('rowheader',{name:code!})).toBeVisible();
  await page.getByLabel('Nội dung').selectOption('DAILY_GOODS');
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  await expect(page.getByRole('cell',{name:'RET-E2E',exact:true})).toHaveCount(2);
  await page.getByText('Tổng hợp',{exact:true}).click();
  await expect(page.getByText('Lợi nhuận gộp (VND)',{exact:true})).toBeVisible();
});

test('mất phản hồi sau khi ghi hàng và tiền vẫn kiểm tra lại đúng giao dịch',async({page,context,baseURL})=>{
  const missingQueryFn:string[]=[];
  page.on('console',message=>{if(message.text().includes('No queryFn')&&/pending-sales-return|pending-refund/u.test(message.text()))missingQueryFn.push(message.text());});
  await openReturn(page);
  async function loseFirstResponse(url:string) {
    const bodies:unknown[]=[];
    await page.route(url,async route=>{
      bodies.push(route.request().postDataJSON());
      const response=await route.fetch();
      expect(response.status()).toBe(200);
      if(bodies.length===1)await route.fulfill({status:503,json:{detail:'Mất phản hồi'}});
      else await route.fulfill({response});
    });
    return bodies;
  }
  const receipts=await loseFirstResponse('**/api/v1/sales-returns');
  await page.getByLabel(/Số lượng trả RET-E2E/).fill('2');
  await page.getByLabel('Lý do nhận trả').fill('Còn nguyên hộp');
  await page.getByLabel('Đã nhận hàng và xác nhận hàng còn bán được').check();
  await page.getByRole('button',{name:'Ghi nhận hàng trả'}).click();
  const retry=page.getByRole('button',{name:'Kiểm tra lại giao dịch nhận hàng'});
  await expect(retry).toBeEnabled();
  const read=page.waitForResponse('**/api/v1/invoices/*/sales-return-options');
  await context.setOffline(true);
  await context.setOffline(false);
  expect((await (await read).json()).lines[0].quantityRemaining).toBe(0);
  await retry.click();
  const notice=page.getByRole('status').filter({hasText:'Đã ghi phiếu TH'});
  await expect(notice).toBeVisible();
  expect(receipts).toEqual([receipts[0],receipts[0]]);
  const code=(await notice.textContent())!.match(/TH\d+/u)![0];
  const toggle=page.getByRole('button',{name:code,exact:true});
  const money=page.getByRole('button',{name:'Hoàn tiền',exact:true});
  await page.getByRole('button',{name:'Quay lại'}).click();
  await toggle.click();
  await money.click();
  const refunds=await loseFirstResponse('**/api/v1/sales-returns/*/refunds');
  await page.getByLabel('Phiếu thu nguồn').selectOption({index:1});
  await page.getByLabel('Quỹ thực chi').selectOption({index:1});
  await page.getByLabel('Số tiền đã hoàn (VND)').fill('10000');
  await page.getByLabel('Lý do hoàn').fill('Đã trả tại quầy');
  await page.getByLabel('Đã trả tiền thực tế qua quỹ được chọn').check();
  await page.getByRole('button',{name:'Ghi phiếu chi'}).click();
  const retryRefund=page.getByRole('button',{name:'Kiểm tra lại khoản hoàn'});
  await expect(retryRefund).toBeEnabled();
  await page.getByRole('button',{name:'Thông tin',exact:true}).click();
  await money.click();
  await expect(retryRefund).toBeEnabled();
  await toggle.click();
  await toggle.click();
  await money.click();
  await expect(page.getByRole('button',{name:'Ghi phiếu chi'})).toHaveCount(0);
  await retryRefund.click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi phiếu chi PC'})).toBeVisible();
  expect(refunds).toEqual([refunds[0],refunds[0]]);
  expect(missingQueryFn).toEqual([]);
  const result=await page.request.get(baseURL+'/api/v1/cashbook/vouchers');
  const items=(await result.json()).items as {sourceCode:string;amountVnd:string}[];
  expect(items.filter(i=>i.sourceCode===code).map(i=>i.amountVnd)).toEqual(['-10000']);
});
