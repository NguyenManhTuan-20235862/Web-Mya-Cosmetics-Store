import {expect,test,type Page} from '@playwright/test';

const id=(n:number)=>'17600000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),merged=id(3),productId=id(4),unitId=id(5),customerId=id(6),priceListId=id(7),warehouseId=id(8),receiptId=id(9),fund=id(10);
const sku='BOOK-176';
const customer={id:customerId,code:'KH176',name:'Khách mẫu'};
const createdAt='2026-12-01T03:00:00Z',bookedAt='2026-12-01T03:00:00Z',expectedAt='2026-12-15T02:30:00Z';
const line=(n:number,quantity:number)=>({id:id(n),productId,unitId,sku,name:'Son đặt mẫu',unit:'Thỏi',unitFactor:1,quantity,quantityBase:quantity,unitPriceVnd:'100000',netVnd:String(quantity*100000),onHand:5,baseUnitName:'Thỏi'});
const booking=(bookingId:string,code:string,lines=[line(20,3),line(21,2)],extra:object={})=>({id:bookingId,code,status:'OPEN',version:2,customer,createdAt,bookedAt,expectedAt,priceListName:'Giá đặt mẫu',
  canMerge:true,canFinish:true,canConvert:false,totalVnd:String(lines.reduce((n,l)=>n+Number(l.netVnd),0)),lines,...extra});

async function setup(page:Page,staff=false) {
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false,version:1}}));
  await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[{id:warehouseId,name:'Kho mẫu'}],priceLists:[],banks:[]}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'maker',displayName:'Mẫu',role:staff?'STAFF':'ADMIN',enabledModules:['goods','stocktake','sales','reports'],
    cashbookWorkspace:true,permissions:staff?['product.view','product.saleprice.view','booking.view','booking.create','booking.edit']:[]}}));
}
const list=(items:object[])=>({items,total:items.length,page:1,pageSize:20,cashWarehouses:[{id:warehouseId,name:'Kho mẫu'}]});
const bookingPath=/\/api\/v1\/bookings(?:\?.*)?$/;

for(const width of [390,768,1440])test('176 booking: separate line identities, row prices/discount/notes, list and expected delivery date '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await setup(page,true);
  let posted:unknown,saved=false;
  await page.route('**/api/v1/product-catalog?*',r=>r.fulfill({json:{items:[{skus:[{id:productId,sku,name:'Son đặt mẫu',onHand:5,baseUnit:{id:unitId,name:'Thỏi'}}]}],totalSkus:1}}));
  await page.route('**/api/v1/bookings/price-lists',r=>r.fulfill({json:{priceLists:[{id:priceListId,name:'Giá đặt mẫu'}]}}));
  await page.route(bookingPath,r=>{
    if(r.request().method()==='POST'){
      posted=r.request().postDataJSON();saved=true;
      return r.fulfill({status:201,json:{id:a,code:'DH-176',status:'DRAFT',version:1}});
    }
    return r.fulfill({json:list(saved?[booking(a,'DH-176',[line(20,3),line(21,2)],{status:'DRAFT',canEdit:true,version:1,canMerge:false,canFinish:false})]:[])});
  });
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'Đặt hàng',exact:true}).click();
  await page.getByLabel('Tìm theo SKU hoặc tên').fill(sku);
  await page.getByRole('button',{name:'Tìm hàng'}).click();
  const add=page.getByRole('button',{name:new RegExp('Thêm '+sku)});
  await add.click();await add.click();
  const first=page.getByLabel('Số lượng '+sku+' (đơn vị cơ bản) dòng 1'),second=page.getByLabel('Số lượng '+sku+' (đơn vị cơ bản) dòng 2');
  await first.fill('3');await second.fill('2');
  await page.getByLabel('Ghi chú dòng 1').fill('Dòng gốc');
  await page.getByLabel('Ghi chú dòng 2').fill('Dòng riêng');
  const firstRow=first.locator('xpath=ancestor::tr'),secondRow=second.locator('xpath=ancestor::tr');
  await secondRow.getByLabel('Giảm giá dòng '+sku+' dòng 2 - giá trị').fill('1000');
  await expect(firstRow.getByLabel('Giảm giá dòng '+sku+' dòng 1 - giá trị')).toHaveValue('0');
  await page.getByLabel('Bảng giá').selectOption(priceListId);
  await page.getByLabel('Dự kiến giao').fill('2026-12-15T09:30');
  const goods=page.getByRole('region',{name:'Bảng hàng trong phiếu đặt'}),size=page.viewportSize()!;
  await page.setViewportSize({width:390,height:844});
  expect(await goods.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.setViewportSize(size);
  await page.getByRole('button',{name:'Lưu phiếu tạm'}).click();
  await expect(page.getByRole('article',{name:'Chi tiết phiếu đặt DH-176'})).toBeVisible();
  expect(posted).toMatchObject({priceListId,expectedAt:'2026-12-15T09:30:00+07:00',lines:[
    {productId,clientLineId:expect.any(String),quantity:3,note:'Dòng gốc'},
    {productId,clientLineId:expect.any(String),quantity:2,note:'Dòng riêng',discount:{kind:'AMOUNT',value:'1000'}}
  ]});
  const lines=(posted as {lines:{clientLineId:string}[]}).lines;
  expect(new Set(lines.map(l=>l.clientLineId)).size).toBe(2);
  await expect(page.getByRole('article')).toContainText('Giá đặt mẫu');
  expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('176 booking: merge with primary and versions, then edit booking date and finish reason',async({page})=>{
  await setup(page);
  let rows=[booking(a,'DH-A',[line(20,3)]),booking(b,'DH-B',[line(21,2)])];
  let mergeBody:unknown,dateBody:unknown,finishBody:unknown;
  await page.route(bookingPath,r=>r.fulfill({json:list(rows)}));
  await page.route('**/api/v1/bookings/merge',r=>{
    mergeBody=r.request().postDataJSON();
    rows=[booking(a,'DH-A',[line(20,3)],{status:'MERGED',canMerge:false,canFinish:false,mergedIntoId:merged}),booking(b,'DH-B',[line(21,2)],{status:'MERGED',canMerge:false,canFinish:false,mergedIntoId:merged}),booking(merged,'DH-GỘP',[line(20,3),line(21,2)],{version:1})];
    return r.fulfill({json:{id:merged,code:'DH-GỘP',status:'OPEN',version:1}});
  });
  await page.route('**/api/v1/bookings/'+merged+'/booked-date',r=>{
    dateBody=r.request().postDataJSON();
    rows=rows.map(x=>x.id===merged?{...x,version:2,bookedAt:'2026-11-29T17:00:00Z'}:x);
    return r.fulfill({json:{id:merged,code:'DH-GỘP',status:'OPEN',version:2}});
  });
  await page.route('**/api/v1/bookings/'+merged+'/finish',r=>{
    finishBody=r.request().postDataJSON();
    rows=rows.map(x=>x.id===merged?{...x,version:3,status:'FINISHED',finishReason:'Khách không lấy nữa',canFinish:false}:x);
    return r.fulfill({json:{id:merged,code:'DH-GỘP',status:'FINISHED',version:3}});
  });
  await page.goto('/orders/bookings');
  const mergeBtn=page.getByRole('button',{name:'Gộp đơn',exact:true});
  await expect(mergeBtn).toBeDisabled();
  await page.getByLabel('Chọn DH-A').check();
  await expect(mergeBtn).toBeDisabled();
  await page.getByLabel('Chọn DH-B').check();
  await mergeBtn.click();
  await expect(page.getByRole('dialog',{name:'Gộp phiếu đặt'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);await expect(mergeBtn).toBeFocused();
  await page.keyboard.press('Enter');
  const mergeForm=page.getByRole('form',{name:'Gộp phiếu đặt'});
  await mergeForm.getByLabel('Phiếu chính').selectOption(b);
  await expect(mergeForm.getByRole('button',{name:'Xác nhận gộp'})).toBeDisabled();
  await mergeForm.getByLabel('Xác nhận gộp 2 phiếu').check();
  await mergeForm.getByRole('button',{name:'Xác nhận gộp'}).click();
  await expect(page.getByText('Đã gộp thành DH-GỘP',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'DH-GỘP',exact:true})).toBeVisible();
  expect(mergeBody).toMatchObject({primaryId:b,confirmed:true,requestId:expect.any(String),sources:[{id:a,expectedVersion:2},{id:b,expectedVersion:2}]});
  await page.getByRole('button',{name:'DH-GỘP',exact:true}).click();
  const card=page.getByRole('article',{name:'Chi tiết phiếu đặt DH-GỘP'});
  const dateBtn=card.getByRole('button',{name:'Sửa ngày đặt'}),date=card.getByLabel('Ngày đặt mới');
  await dateBtn.click();await expect(date).toBeFocused();
  await card.getByRole('button',{name:'Quay lại'}).click();await expect(dateBtn).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(date).toHaveValue('2026-12-01');
  expect(await date.getAttribute('max')).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
  await date.fill('2026-11-30');
  await card.getByLabel('Xác nhận thao tác').check();
  await card.getByRole('button',{name:'Lưu ngày đặt'}).click();
  await expect(card.getByRole('button',{name:'Sửa ngày đặt'})).toBeVisible();
  await expect.poll(()=>dateBody).toMatchObject({expectedVersion:1,bookedDate:'2026-11-30',confirmed:true,requestId:expect.any(String)});
  await expect(card.locator('dl').first().getByText(/30\/11\/(?:20)?26/u)).toBeVisible();
  await card.getByRole('button',{name:'Kết thúc',exact:true}).click();
  const finish=card.getByRole('button',{name:'Lưu kết thúc'});
  await card.getByLabel('Xác nhận thao tác').check();
  await expect(finish).toBeDisabled();
  await card.getByLabel('Lý do kết thúc').fill('Khách không lấy nữa');
  await expect(finish).toBeDisabled(); // editing reason clears consent
  await card.getByLabel('Xác nhận thao tác').check();
  await finish.click();
  await expect(card.getByText('Khách không lấy nữa',{exact:true})).toBeVisible();
  await expect(card.locator('.work-badge').filter({hasText:'Đã kết thúc'})).not.toHaveAttribute('data-tone');
  expect(finishBody).toMatchObject({expectedVersion:2,reason:'Khách không lấy nữa',confirmed:true,requestId:expect.any(String)});
});

test('176 booking: underfill by immutable line ids, surplus deposit waits for refund',async({page})=>{
  await setup(page);
  let sold=false,refunded=false;
  const saleBodies:unknown[]=[],refundBodies:unknown[]=[];
  await page.route(bookingPath,r=>r.fulfill({json:list([booking(a,'DH-THIẾU',[line(20,3),line(21,2)],{version:refunded?4:sold?3:2,canConvert:!sold,canFinish:!sold,canMerge:!sold,status:sold?'COMPLETED':'OPEN',hasDeposit:true,hasPendingDeposit:sold&&!refunded})])}));
  await page.route('**/api/v1/bookings/'+a+'/deposits',r=>{
    const availableVnd=refunded?'0':sold?'100000':'400000';
    return r.fulfill({json:{version:refunded?4:sold?3:2,canPost:!sold,canRefund:sold&&!refunded,availableVnd,receipts:[{id:receiptId,code:'PT176',accountId:fund,accountName:'Quỹ mẫu',amountVnd:'400000',availableVnd}],funds:[{id:fund,name:'Quỹ mẫu'}]}});
  });
  await page.route('**/api/v1/bookings/'+a+'/confirm-local-pos',r=>{
    saleBodies.push(r.request().postDataJSON());sold=true;
    return r.fulfill({json:{id:id(12),code:'HD176',amount:'300000'}});
  });
  await page.route('**/api/v1/bookings/'+a+'/deposits/'+receiptId+'/refund',r=>{
    refundBodies.push(r.request().postDataJSON());refunded=true;
    return r.fulfill({json:{id:id(13),code:'PC176',amountVnd:'100000'}});
  });
  await page.goto('/orders/pos?booking='+a);
  const lines=page.getByRole('group',{name:'Hàng trong phiếu DH-THIẾU'}),form=page.getByRole('complementary',{name:'Xử lý phiếu đặt'});
  const row1=lines.getByRole('listitem',{name:'Dòng 1 · '+sku}).getByLabel('Số lượng lấy'),row2=lines.getByRole('listitem',{name:'Dòng 2 · '+sku}).getByLabel('Số lượng lấy');
  const submit=form.getByRole('button',{name:'Tạo hóa đơn'});
  await expect(submit).toBeEnabled();
  await row1.fill('4'); // hơn số đã đặt thì không nhận
  await expect(row1).toHaveValue('3');
  await row1.fill('2');await row2.fill('1');
  await expect(form.getByText('Còn cọc chưa hoàn: 100.000 ₫')).toBeVisible();
  await expect(submit).toBeDisabled();
  await form.getByLabel('Lý do').fill('Khách lấy ba sản phẩm');
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByRole('heading',{name:'Đã lập HD176 từ DH-THIẾU'})).toBeVisible();
  expect(saleBodies).toMatchObject([{expectedVersion:2,warehouseId,receivedCashVnd:'0',requestId:expect.any(String),finishReason:'Khách lấy ba sản phẩm',lineQuantities:[{bookingLineId:id(20),quantity:2},{bookingLineId:id(21),quantity:1}]}]);
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'DH-THIẾU',exact:true}).click();
  const card=page.getByRole('article',{name:'Chi tiết phiếu đặt DH-THIẾU'});
  await card.getByRole('button',{name:'Đặt cọc',exact:true}).click();
  await expect(card.getByText('Tiền cọc còn lại: 100.000 ₫')).toBeVisible();
  await card.getByLabel('Phiếu thu cọc').selectOption(receiptId);
  await card.getByLabel('Số tiền cọc (₫)').fill('100000');
  await card.getByLabel('Lý do hoặc diễn giải').fill('Hoàn cọc giao thiếu');
  await card.getByLabel('Xác nhận đã hoàn tiền cọc cho khách').check();
  await card.getByRole('button',{name:'Ghi hoàn cọc'}).click();
  await expect.poll(()=>refundBodies.length).toBe(1);
  expect(refundBodies[0]).toMatchObject({amountVnd:'100000',expectedVersion:3,confirmed:true,requestId:expect.any(String)});
});

test('176 booking: Staff cannot edit booked date',async({page})=>{
  await setup(page,true);
  await page.route(bookingPath,r=>r.fulfill({json:list([booking(a,'DH-STAFF',[line(20,3)],{canMerge:false,canFinish:false})])}));
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'DH-STAFF',exact:true}).click();
  await expect(page.getByRole('article',{name:'Chi tiết phiếu đặt DH-STAFF'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Sửa ngày đặt'})).toHaveCount(0);
});

test('176 booking: delivery inherits expected date and sends actual immutable line quantities',async({page})=>{
  await setup(page);
  await page.route(bookingPath,r=>r.fulfill({json:list([booking(a,'DH-GIAO',[line(20,3),line(21,2)],{canConvertDelivery:true,canFinish:true,hasDeposit:true,availableDepositVnd:'400000'})])}));
  await page.route('**/api/v1/bookings/'+a+'/deposits',r=>r.fulfill({json:{version:2,canPost:true,availableVnd:'400000',receipts:[{id:receiptId,code:'PT176',accountId:fund,accountName:'Quỹ mẫu',amountVnd:'400000',availableVnd:'400000'}],funds:[{id:fund,name:'Quỹ mẫu'}]}}));
  let submitted:unknown;
  await page.route('**/api/v1/delivery-invoices',r=>{submitted=r.request().postDataJSON();return r.fulfill({json:{id:id(12),code:'VD176',invoiceId:id(13),invoiceCode:'HD176'}});});
  await page.goto('/orders/pos?booking='+a);
  const lines=page.getByRole('group',{name:'Hàng trong phiếu DH-GIAO'}),panel=page.getByRole('complementary',{name:'Xử lý phiếu đặt'});
  await lines.getByRole('listitem',{name:'Dòng 1 · '+sku}).getByLabel('Số lượng lấy').fill('2');
  await lines.getByRole('listitem',{name:'Dòng 2 · '+sku}).getByLabel('Số lượng lấy').fill('1');
  await expect(panel.getByText('Còn cọc chưa hoàn: 100.000 ₫')).toBeVisible();
  const form=panel.getByRole('region',{name:'Hóa đơn giao hàng'});
  await expect(form.getByLabel('Dự kiến giao')).toHaveValue('2026-12-15T09:30');
  await form.getByLabel('Người nhận',{exact:true}).fill('Người nhận mẫu');
  await form.getByLabel('Điện thoại nhận').fill('0900000001');
  await form.getByLabel('Địa chỉ giao').fill('Địa chỉ mẫu');
  const send=form.getByRole('button',{name:'Lập hóa đơn giao hàng',exact:true});
  await form.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  await expect(send).toBeDisabled(); // reason required
  await panel.getByLabel('Lý do').fill('Khách nhận ba sản phẩm');
  await form.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  await send.click();
  await expect.poll(()=>submitted).toMatchObject({bookingId:a,expectedBookingVersion:2,warehouseId,customerId,expectedAt:'2026-12-15T09:30:00+07:00',expectedTotalVnd:'300000',finishReason:'Khách nhận ba sản phẩm',lines:[{bookingLineId:id(20),quantity:2},{bookingLineId:id(21),quantity:1}]});
});
