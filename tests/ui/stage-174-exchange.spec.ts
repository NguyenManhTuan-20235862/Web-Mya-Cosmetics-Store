import {expect,test,type Page} from '@playwright/test';
const id=(n:number)=>'17400000-0000-4000-8000-'+String(n).padStart(12,'0');
const invoice={id:id(1),code:'HD174',sourceKind:'POS',status:'COMPLETED',completedAt:'2026-12-20T08:00:00Z',totalVnd:'500000',customerCode:'KH174',customerName:'Khách mẫu',sellerName:null,shipmentId:null,lines:[]};
const product={productId:id(2),unitId:id(3),sku:'EX174',name:'Hàng đổi mẫu',unitName:'Hộp',factor:1,onHand:20,unitPriceVnd:'100000',primaryImageId:null,bookedQuantity:null};
const options={warehouses:[{id:id(4),name:'Kho mẫu'}],banks:[{id:id(5),name:'Bank mẫu'}],priceLists:[],pickupAddressConfigured:false};
const line={invoiceLineId:id(6),sku:'OLD174',name:'Hàng trả mẫu',unitName:'Hộp',quantitySold:5,quantityRemaining:5,unitPriceVnd:'100000',netVnd:'500000'};
async function fixture(page:Page,admin:boolean){
  const session={id:id(7),displayName:'Fixture',role:admin?'ADMIN':'STAFF',enabledModules:['goods','stocktake','sales','reports'],cashbookWorkspace:admin,permissions:['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view','sales_return.view','sales_return.create']};
  const mocked:Record<string,unknown>={session,sellers:[],'sales-returns':{items:[],total:0,page:1,pageSize:20,totals:{returnValueVnd:'0',paidRefundVnd:'0'}},
    'sales-returns/filter-options':{creators:[]},'sales-list-preferences/RETURN':{columns:['code','invoiceCode'],availableColumns:['code','invoiceCode'],defaultColumns:['code','invoiceCode']},
    invoices:{items:[invoice],total:1,page:1,pageSize:10},['invoices/'+invoice.id]:invoice,'settings/delivery':{defaultDelivery:false,version:1},'pos/options':options,'pos/items':{items:[],total:0,page:1,pageSize:30},
    'sales-returns/exchange-options':{...options,funds:admin?[{id:id(8),kind:'CASH',name:'Tiền mặt mẫu'}]:[]},
    'sales-returns/exchange-items':{items:[product],total:1,page:1,pageSize:20},'sales-returns/exchange-source':{warehouseId:id(4),invoiceCode:invoice.code,lines:[line]}};
  await page.route('**/api/v1/**',r=>{const p=new URL(r.request().url()).pathname.replace('/api/v1/','');return Object.hasOwn(mocked,p)?r.fulfill({json:mocked[p]}):r.fulfill({status:404,json:{detail:'Fixture no data'}});});
}
/** Mở form trả hàng của hóa đơn mẫu từ nút + Trả hàng ở danh sách. */
async function openReturn(page:Page){
  await page.goto('/orders/sales-returns');await page.getByRole('link',{name:'Trả hàng',exact:true}).and(page.locator('.work-create')).click();
  await page.getByRole('dialog',{name:'Chọn hóa đơn trả hàng'}).getByRole('button',{name:'Chọn HD174'}).click();
}
for(const width of [390,768,1440]){
  test('174.3 Staff F7 '+width+'px: pending Admin, exact quote and safe retry',async({page})=>{
    await page.setViewportSize({width,height:900});await fixture(page,false);
    const quotes:unknown[]=[];
    await page.route('**/api/v1/sales-returns/exchange-preview',r=>{
      const body=r.request().postDataJSON();quotes.push(body);const due=BigInt(body.expectedValueVnd)-BigInt(body.expectedNewTotalVnd);
      return r.fulfill({json:{returnValueVnd:body.expectedValueVnd,debtOffsetVnd:'0',creditVnd:body.expectedNewTotalVnd,additionalVnd:'0',refundDueVnd:String(due)}});
    });
    const submissions:unknown[]=[];
    await page.route('**/api/v1/sales-returns/exchange',r=>{
      submissions.push(r.request().postDataJSON());
      if(submissions.length===1)return r.fulfill({status:503,json:{detail:'Fixture receipt not confirmed'}});
      return r.fulfill({json:{exchangeId:id(9),returnId:id(10),returnCode:'TH174',invoiceId:id(11),invoiceCode:'HD175',returnValueVnd:'300000',debtOffsetVnd:'0',creditVnd:'200000',additionalVnd:'0',refundDueVnd:'100000',refundVoucherId:null,refundVoucherCode:null}});
    });
    await page.goto('/orders/sales-returns');const create=page.getByRole('link',{name:'Trả hàng',exact:true}).and(page.locator('.work-create'));
    await create.click();const picker=page.getByRole('dialog',{name:'Chọn hóa đơn trả hàng'});
    // Trả nhanh chỉ dành cho Admin.
    await expect(picker.getByRole('button',{name:'Chọn HD174'})).toBeVisible();await expect(picker.getByRole('button',{name:'Trả nhanh'})).toHaveCount(0);
    await picker.getByRole('button',{name:'Chọn HD174'}).click();
    await page.getByLabel('Số lượng trả OLD174').fill('3');
    await page.keyboard.press('F7');const swap=page.getByRole('searchbox',{name:'Tìm hàng đổi (F7)'});await expect(swap).toBeFocused();await swap.fill('EX174');
    await page.getByRole('region',{name:'Hàng có thể chọn'}).getByRole('button',{name:/EX174.*Hàng đổi mẫu/}).click();await page.getByLabel('Số lượng đổi EX174').fill('2');
    const pay=page.getByRole('complementary',{name:'Tiền trả hàng'});
    await expect(pay.locator('.pos-row').filter({hasText:'Trừ từ hàng trả'})).toContainText('200.000');
    await expect(pay.locator('.pos-due')).toContainText('Cần trả khách');await expect(pay.locator('.pos-due')).toContainText('100.000');
    expect(quotes.at(-1)).toMatchObject({expectedValueVnd:'300000',expectedNewTotalVnd:'200000',lines:[{invoiceLineId:line.invoiceLineId,quantity:3,sellable:true}]});
    await expect(pay.getByText('Phiếu sẽ ở trạng thái Chờ Admin hoàn tiền.')).toBeVisible();
    await expect(pay.getByLabel('Tiền trả khách từ quỹ')).toHaveCount(0);
    const save=pay.getByRole('button',{name:/^Trả hàng/});
    await pay.getByLabel('Lý do trả hàng').fill('Đổi mẫu');await expect(save).toBeDisabled();
    await pay.getByLabel('Đã nhận hàng, chưa trả tiền cho khách').check();await save.click();
    const again=page.getByRole('button',{name:'Kiểm tra lại giao dịch'});await expect(again).toBeVisible();
    // Chưa rõ kết quả thì không sửa được nội dung và không đóng được phiếu.
    await expect(page.getByLabel('Số lượng trả OLD174')).toBeDisabled();
    await expect(page.getByRole('button',{name:'Đóng trả hàng'})).toBeDisabled();
    await again.click();
    await expect(page.getByRole('heading',{name:'Đã ghi phiếu trả TH174 và hóa đơn đổi HD175'})).toBeVisible();
    await expect(page.getByText(/Chờ Admin hoàn tiền 100\.000/)).toBeVisible();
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
  await openReturn(page);
  const rows=page.getByRole('region',{name:'Hàng khách trả'}).getByRole('listitem');
  await expect(rows.nth(0).locator('.pos-line-price')).toHaveText('100.000');
  await expect(rows.nth(1).locator('.pos-line-price')).toHaveText('90.000');
  await rows.nth(1).getByLabel('Số lượng trả OLD174 dòng 2').fill('1');
  await expect(page.locator('.pos-row').filter({hasText:'Tổng tiền hàng trả'})).toContainText('90.000');
});
test('174.5 Admin quick return explicit price and reason; damaged checkbox does not submit a sale',async({page})=>{
  await fixture(page,true);
  let request:unknown;
  await page.route('**/api/v1/sales-returns/quick',r=>{request=r.request().postDataJSON();return r.fulfill({json:{id:id(12),code:'THQR174',returnValueVnd:'20000',voucherId:id(13)}});});
  await page.goto('/orders/sales-returns');await page.getByRole('link',{name:'Trả hàng',exact:true}).and(page.locator('.work-create')).click();
  await page.getByRole('dialog',{name:'Chọn hóa đơn trả hàng'}).getByRole('button',{name:'Trả nhanh'}).click();
  await page.getByRole('searchbox',{name:'Tìm hàng trả (F3)'}).fill('EX174');
  await page.getByRole('region',{name:'Hàng có thể chọn'}).getByRole('button',{name:/EX174.*Hàng đổi mẫu/}).click();
  await page.getByLabel('Tiền trả khách từ quỹ').selectOption(id(8));await page.getByLabel('Lý do trả hàng').fill('Hỏng mẫu');
  await page.getByLabel('Hàng còn bán được EX174').uncheck();
  const save=page.getByRole('button',{name:/^Trả hàng \(F9\)/}),consent=page.getByRole('checkbox',{name:/^Đã nhận hàng và trả khách/});
  // Chưa có giá thì chưa xác nhận được; đổi giá thì phải xác nhận lại.
  await expect(consent).toHaveCount(0);await expect(save).toBeDisabled();
  const price=page.getByLabel('Giá trả lại EX174');await price.fill('10000');await consent.check();await expect(save).toBeEnabled();
  await price.fill('20000');await expect(price).toHaveValue('20.000');await expect(consent).not.toBeChecked();await expect(save).toBeDisabled();
  await consent.check();await save.click();
  await expect(page.getByRole('heading',{name:'Đã ghi phiếu trả nhanh THQR174'})).toBeVisible();
  expect(request).toMatchObject({expectedValueVnd:'20000',reason:'Hỏng mẫu',lines:[{productId:product.productId,sellable:false,unitRefundVnd:'20000'}]});
  expect(request).not.toHaveProperty('invoiceId');
});
test('174.3 F7 keeps the return quantity and reason already entered',async({page})=>{
  await fixture(page,true);await openReturn(page);
  await page.getByLabel('Số lượng trả OLD174').fill('2');
  await page.getByLabel('Lý do trả hàng').fill('Đổi từ phiếu đang lập');
  await page.keyboard.press('F7');
  await page.getByRole('searchbox',{name:'Tìm hàng đổi (F7)'}).fill('EX174');await page.getByRole('region',{name:'Hàng có thể chọn'}).getByRole('button',{name:/EX174/}).click();
  await expect(page.getByLabel('Số lượng đổi EX174')).toHaveValue('1');
  await expect(page.getByLabel('Số lượng trả OLD174')).toHaveValue('2');await expect(page.getByLabel('Lý do trả hàng')).toHaveValue('Đổi từ phiếu đang lập');
  await expect(page.locator('.pos-row').filter({hasText:'Tổng tiền hàng trả'})).toContainText('200.000');
});
