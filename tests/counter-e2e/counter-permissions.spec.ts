import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

test('explicit counter grants sell and read own invoice, then revoke an open Staff session',async({page,browser,baseURL})=>{
  const admin=process.env.MYA_COUNTER_ADMIN_SESSION,staff=process.env.MYA_COUNTER_STAFF_SESSION;
  if(!admin||!staff||baseURL!=='http://localhost:5198')throw Error('Use the dedicated counter browser fixture');
  const origin={origin:baseURL};
  await page.context().addCookies([{name:'mya_session',value:admin,url:baseURL}]);
  const staffContext=await browser.newContext({baseURL});
  await staffContext.addCookies([{name:'mya_session',value:staff,url:baseURL}]);
  const staffPage=await staffContext.newPage();
  try {
    const sale={requestId:randomUUID(),warehouseId:process.env.MYA_COUNTER_WAREHOUSE_ID,customerId:process.env.MYA_COUNTER_CUSTOMER_ID,
      confirmed:true,expectedTotalVnd:'30000',cashTenderVnd:'30000',bankVnd:'0',
      lines:[{productId:process.env.MYA_COUNTER_PRODUCT_ID,unitId:process.env.MYA_COUNTER_UNIT_ID,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]};
    const other=await page.request.post('/api/v1/pos/checkout',{headers:origin,data:sale});
    expect(other.status(),await other.text()).toBe(200);
    const otherInvoice=await other.json();
    await staffPage.goto('/orders/pos');
    expect((await staffPage.request.get('/api/v1/pos/options')).status()).toBe(403);
    await expect(staffPage.getByRole('heading',{name:'Bán hàng POS'})).toHaveCount(0);
    await page.goto('/settings/users');
    await page.getByRole('link',{name:'Counter staff',exact:true}).click();
    const open=page.getByRole('button',{name:'Phân quyền',exact:true});
    const dialog=page.getByRole('dialog',{name:'Phân quyền Staff'});
    await open.click();
    for(const label of ['Xem danh mục','Xem giá bán','Xem hồ sơ khách hàng','Xem doanh thu','Xem hóa đơn của mình','Bán tại quầy','Thu tiền tại quầy'])
      await dialog.getByRole('checkbox',{name:label,exact:true}).check();
    await expect(dialog.getByRole('checkbox',{name:'Xem hóa đơn của người khác',exact:true})).not.toBeChecked();
    await dialog.getByRole('button',{name:'Lưu quyền'}).click();
    await expect(page.getByText('Đã cập nhật quyền.',{exact:true})).toBeVisible();
    await staffPage.goto('/orders/pos?mode=delivery');
    await expect(staffPage.getByRole('heading',{name:'Bán hàng POS'})).toBeVisible();
    await expect(staffPage.getByRole('group',{name:'Chế độ'}).getByRole('button',{name:'Bán nhanh'})).toHaveAttribute('aria-pressed','true');
    await expect(staffPage.getByRole('button',{name:'Bán giao hàng'})).toHaveCount(0);
    await staffPage.getByLabel('Hàng hóa (F3)').fill('COUNTER-E2E');
    await staffPage.getByRole('button',{name:/COUNTER-E2E.*Counter product/}).click();
    await expect(staffPage.getByText('Giảm giá toàn phiếu')).toHaveCount(0);
    await staffPage.getByRole('button',{name:'Ghi chú COUNTER-E2E',exact:true}).click();
    await expect(staffPage.getByLabel('Ghi chú dòng COUNTER-E2E')).toBeVisible();
    await expect(staffPage.getByLabel(/Giảm giá dòng COUNTER-E2E/)).toHaveCount(0);
    await staffPage.getByLabel('Khách hàng (F4)').fill('KH-COUNTER');
    await staffPage.getByRole('button',{name:/KH-COUNTER.*Counter customer/}).click();
    await expect(staffPage.getByText('Ghi phải thu cho khách đã chọn')).toHaveCount(0);
    await staffPage.getByLabel('Tiền mặt khách đưa').fill('30000');
    await staffPage.getByLabel('Xác nhận khoản tiền đã nhận').check();
    await staffPage.getByRole('button',{name:'Ghi nhận hóa đơn'}).click();
    const status=staffPage.getByRole('status').filter({hasText:'Đã lưu'});
    await expect(status).toContainText('Đã lưu HD');
    const code=(await status.textContent())?.match(/HD[\w-]+/)?.[0];
    expect(code).toBeTruthy();
    await staffPage.goto('/orders/invoices');
    await staffPage.getByLabel('Mã hóa đơn').fill(code!);
    await staffPage.getByRole('button',{name:code!,exact:true}).click();
    await expect(staffPage.getByRole('region',{name:'Chi tiết hóa đơn'})).toContainText('Counter product');
    await expect(staffPage.getByRole('link',{name:'In K80'})).toHaveCount(0);
    const list=await staffPage.request.get('/api/v1/invoices');
    expect(list.status()).toBe(200);
    const data=await list.json();
    expect(data.total).toBe(1);
    const ownId=data.items[0].id;
    const detail=await staffPage.request.get('/api/v1/invoices/'+ownId);
    expect(detail.status()).toBe(200);
    expect(await detail.json()).toMatchObject({createdBy:process.env.MYA_COUNTER_STAFF_ID,receivableVnd:null,totalVnd:'30000'});
    expect(await detail.text()).not.toMatch(/unitCost|costVnd|profit|15000/);
    expect((await staffPage.request.get('/api/v1/invoices/'+otherInvoice.id)).status()).toBe(404);
    expect((await staffPage.request.get('/api/v1/invoices?createdBy='+process.env.MYA_COUNTER_OWNER_ID)).status()).toBe(200);
    expect((await (await staffPage.request.get('/api/v1/invoices?createdBy='+process.env.MYA_COUNTER_OWNER_ID)).json()).total).toBe(0);
    for(const path of ['/api/v1/cashbook/vouchers','/api/v1/delivery/cod','/api/v1/shipments','/api/v1/sales-returns','/api/v1/products/'+process.env.MYA_COUNTER_PRODUCT_ID+'/stock-balance-cost'])
      expect((await staffPage.request.get(path)).status(),path).toBe(403);
    expect((await staffPage.request.post('/api/v1/pos/checkout',{headers:origin,data:{...sale,requestId:randomUUID(),cashTenderVnd:'0',allowReceivable:true}})).status()).toBe(403);
    await open.click();
    await dialog.getByRole('checkbox',{name:'Xem hóa đơn của mình',exact:true}).uncheck();
    await dialog.getByRole('button',{name:'Lưu quyền'}).click();
    await expect(page.getByText('Đã cập nhật quyền.',{exact:true})).toBeVisible();
    await staffPage.bringToFront();
    expect(await staffPage.evaluate(()=>fetch('/api/v1/invoices').then(r=>r.status))).toBe(403);
    await expect(staffPage.getByRole('heading',{name:'Hóa đơn',exact:true})).toHaveCount(0,{timeout:40_000});
    await expect(staffPage.getByText(code!,{exact:true})).toHaveCount(0);
    expect((await staffPage.request.get('/api/v1/session')).status()).toBe(200);
  }finally{await staffContext.close();}
});
