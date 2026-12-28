import {expect,test,type Page} from '@playwright/test';
const id=(n:number)=>'17400000-0000-4000-8000-'+String(n).padStart(12,'0');
const invoice={id:id(1),code:'HD174',sourceKind:'POS'};
const product={productId:id(2),unitId:id(3),sku:'EX174',name:'Hàng đổi mẫu',unitName:'Hộp',factor:1,onHand:20,unitPriceVnd:'100000',primaryImageId:null,bookedQuantity:null};
const options={warehouses:[{id:id(4),name:'Kho mẫu'}],banks:[{id:id(5),name:'Bank mẫu'}],priceLists:[],pickupAddressConfigured:false};
const line={invoiceLineId:id(6),sku:'OLD174',name:'Hàng trả mẫu',unitName:'Hộp',quantitySold:5,quantityRemaining:5,unitPriceVnd:'100000',netVnd:'500000'};
async function fixture(page:Page,admin:boolean){
  const session={id:id(7),displayName:'Fixture',role:admin?'ADMIN':'STAFF',enabledModules:['goods','stocktake','sales','reports'],cashbookWorkspace:admin,permissions:['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view','sales_return.view','sales_return.create']};
  const mocked:Record<string,unknown>={session,sellers:[],'sales-returns':{items:[],total:0,page:1,pageSize:20,totals:{returnValueVnd:'0',paidRefundVnd:'0'}},
    'sales-returns/filter-options':{creators:[]},'sales-list-preferences/RETURN':{columns:['code','invoiceCode'],availableColumns:['code','invoiceCode'],defaultColumns:['code','invoiceCode']},
    invoices:{items:[invoice],total:1,page:1,pageSize:20},'sales-returns/exchange-options':{...options,funds:admin?[{id:id(8),kind:'CASH',name:'Tiền mặt mẫu'}]:[]},
    'sales-returns/exchange-items':{items:[product],total:1,page:1,pageSize:20},'sales-returns/exchange-source':{warehouseId:id(4),invoiceCode:invoice.code,lines:[line]}};
  await page.route('**/api/v1/**',r=>{const p=new URL(r.request().url()).pathname.replace('/api/v1/','');return Object.hasOwn(mocked,p)?r.fulfill({json:mocked[p]}):r.fulfill({status:404,json:{detail:'Fixture no data'}});});
}
for(const width of [390,768,1440]){
  test('174.3 Staff F7 '+width+'px: pending Admin, exact quote and safe retry',async({page})=>{
    await page.setViewportSize({width,height:900});await fixture(page,false);
    await page.route('**/api/v1/sales-returns/exchange-preview',r=>{
      expect(r.request().postDataJSON()).toMatchObject({expectedValueVnd:'300000',expectedNewTotalVnd:'200000',lines:[{invoiceLineId:line.invoiceLineId,quantity:3,sellable:true}]});
      return r.fulfill({json:{returnValueVnd:'300000',debtOffsetVnd:'0',creditVnd:'200000',additionalVnd:'0',refundDueVnd:'100000'}});
    });
    const submissions:unknown[]=[];
    await page.route('**/api/v1/sales-returns/exchange',r=>{
      submissions.push(r.request().postDataJSON());
      if(submissions.length===1)return r.fulfill({status:503,json:{detail:'Fixture receipt not confirmed'}});
      return r.fulfill({json:{exchangeId:id(9),returnId:id(10),returnCode:'TH174',invoiceId:id(11),invoiceCode:'HD175',returnValueVnd:'300000',debtOffsetVnd:'0',creditVnd:'200000',additionalVnd:'0',refundDueVnd:'100000',refundVoucherId:null,refundVoucherCode:null}});
    });
    await page.goto('/orders/sales-returns');await expect(page.getByRole('button',{name:'Đổi hàng (F7)'})).toBeVisible();await page.keyboard.press('F7');
    await expect(page.getByLabel('Mã hóa đơn đổi')).toBeFocused();
    await page.getByRole('button',{name:'Quay lại'}).click();
    await expect(page.getByRole('button',{name:'Đổi hàng (F7)'})).toBeFocused();
    await expect(page.getByRole('button',{name:'Trả nhanh',exact:true})).toHaveCount(0);await page.keyboard.press('F7');
    await page.getByLabel('Mã hóa đơn đổi').fill('HD174');await page.getByRole('button',{name:'Tìm hóa đơn đổi'}).click();
    // Mã khớp đúng một hóa đơn thì được chọn sẵn.
    await expect(page.getByLabel('Chọn hóa đơn đổi')).toHaveValue(invoice.id);
    await page.getByLabel('SL đổi trả OLD174').fill('3');await page.getByLabel('Tìm hàng đổi').fill('EX174');
    await page.getByRole('button',{name:/Hàng đổi mẫu.*EX174/}).click();await page.getByLabel('Số lượng đổi EX174').fill('2');
    await page.getByRole('button',{name:'Tính chênh lệch'}).click();
    await expect(page.getByText('Trừ vào hóa đơn mới',{exact:true}).locator('..')).toContainText('200.000');
    await expect(page.getByText('Hoàn lại khách',{exact:true}).locator('..')).toContainText('100.000');
    await expect(page.getByText('Chờ Admin hoàn tiền.',{exact:true})).toBeVisible();
    await expect(page.getByLabel('Quỹ hoàn tiền')).toHaveCount(0);
    await page.getByLabel('Lý do đổi hàng').fill('Đổi mẫu');await page.getByLabel('Đã nhận hàng, chưa hoàn tiền cho khách').check();
    await page.getByRole('button',{name:'Ghi nhận đổi hàng'}).click();
    await expect(page.getByRole('button',{name:'Kiểm tra lại giao dịch đổi'})).toBeVisible();
    // Về danh sách vẫn thấy giao dịch chưa rõ kết quả.
    await page.getByRole('button',{name:'Quay lại'}).click();
    await expect(page.getByRole('region',{name:'Danh sách phiếu trả'})).toBeVisible();
    await expect(page.getByRole('button',{name:'Kiểm tra lại giao dịch đổi'})).toBeVisible();await page.keyboard.press('F7');
    await page.getByRole('button',{name:'Kiểm tra lại giao dịch đổi'}).click();
    await expect(page.getByText('Đã ghi phiếu trả TH174',{exact:false})).toBeVisible();
    expect(submissions).toHaveLength(2);expect(submissions[0]).toEqual(submissions[1]);
    expect(submissions[0]).toMatchObject({expectedCreditVnd:'200000',cashTenderVnd:'0',bankVnd:'0'});
    expect(submissions[0]).not.toHaveProperty('refundAccountId');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  });
}
test('176.1 F7 shows the sold price of each line when one SKU was sold at two prices',async({page})=>{
  await fixture(page,true);
  const cheap={...line,invoiceLineId:id(14),quantitySold:1,quantityRemaining:1,unitPriceVnd:'90000',netVnd:'90000'};
  await page.route('**/api/v1/sales-returns/exchange-source?*',r=>r.fulfill({json:{warehouseId:id(4),invoiceCode:invoice.code,lines:[line,cheap]}}));
  await page.goto('/orders/sales-returns');await page.getByRole('button',{name:'Đổi hàng (F7)'}).click();
  await page.getByLabel('Mã hóa đơn đổi').fill('HD174');await page.getByRole('button',{name:'Tìm hóa đơn đổi'}).click();
  const rows=page.getByRole('region',{name:'Hàng trả khi đổi'}).locator('tbody tr');
  await expect(rows.nth(0).locator('[data-label="Đơn giá"]')).toHaveText('100.000 ₫');
  await expect(rows.nth(1).locator('[data-label="Đơn giá"]')).toHaveText('90.000 ₫');
  await rows.nth(1).getByLabel('SL đổi trả OLD174 dòng 2').fill('1');
  await expect(page.getByText('Giá trị hàng trả',{exact:true}).filter({visible:true}).locator('..')).toContainText('90.000');
});
test('174.5 Admin quick return explicit price and reason; damaged checkbox does not submit a sale',async({page})=>{
  await fixture(page,true);
  let request:unknown;
  await page.route('**/api/v1/sales-returns/quick',r=>{request=r.request().postDataJSON();return r.fulfill({json:{id:id(12),code:'THQR174',returnValueVnd:'20000',voucherId:id(13)}});});
  await page.goto('/orders/sales-returns');await page.getByRole('button',{name:'Trả nhanh',exact:true}).click();
  await page.getByLabel('Tìm hàng trả nhanh').fill('EX174');await page.getByRole('button',{name:/Hàng đổi mẫu.*EX174/}).click();
  await page.getByLabel('Quỹ trả nhanh').selectOption(id(8));await page.getByLabel('Lý do trả nhanh').fill('Hỏng mẫu');
  await page.getByLabel('Hàng còn bán được EX174').uncheck();await page.getByLabel('Đã nhận hàng và hoàn đúng số tiền trên').check();
  await expect(page.getByRole('button',{name:'Ghi nhận trả nhanh'})).toBeDisabled();
  await page.getByLabel('Giá hoàn EX174').fill('20000');await expect(page.getByLabel('Giá hoàn EX174')).toHaveValue('20.000');await page.getByLabel('Đã nhận hàng và hoàn đúng số tiền trên').check();
  await page.getByRole('button',{name:'Ghi nhận trả nhanh'}).click();
  await expect(page.getByText('Đã ghi phiếu trả nhanh THQR174.')).toBeVisible();
  expect(request).toMatchObject({expectedValueVnd:'20000',reason:'Hỏng mẫu',lines:[{productId:product.productId,sellable:false,unitRefundVnd:'20000'}]});
  expect(request).not.toHaveProperty('invoiceId');
});

test('174.3 F7 retains already selected source and return quantity/reason instead of asking again',async({page})=>{
  await fixture(page,true);
  await page.route('**/api/v1/invoices/'+invoice.id+'/sales-return-options',r=>r.fulfill({json:{invoiceId:invoice.id,invoiceCode:invoice.code,lines:[{...line,unitPriceVnd:'100000',factor:1}]}}));
  await page.goto('/orders/sales-returns');
  await page.getByRole('button',{name:'Lập phiếu trả'}).click();
  await page.getByLabel('Mã hóa đơn gốc').fill(invoice.code);await page.getByRole('button',{name:'Tìm hóa đơn gốc'}).click();
  await expect(page.getByLabel('Hóa đơn nguồn')).toHaveValue(invoice.id);
  await page.getByLabel('Số lượng trả OLD174 Hộp').fill('2');
  await page.getByLabel('Lý do nhận trả').fill('Đổi từ phiếu đang lập');
  await page.keyboard.press('F7');
  await expect(page.getByLabel('Chọn hóa đơn đổi')).toHaveValue(invoice.id);
  await expect(page.getByLabel('SL đổi trả OLD174')).toHaveValue('2');
  await expect(page.getByText('Giá trị hàng trả',{exact:true}).filter({visible:true}).locator('..')).toContainText('200.000');
});