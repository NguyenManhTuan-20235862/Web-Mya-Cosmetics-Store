import {expect,test,type Page} from '@playwright/test';
const id='d238489b-8088-4fd7-b7ae-5fb168c71de7',warehouseId='b238489b-8088-4fd7-b7ae-5fb168c71de7',productId='c238489b-8088-4fd7-b7ae-5fb168c71de7',unitId='a238489b-8088-4fd7-b7ae-5fb168c71de7',customerId='e238489b-8088-4fd7-b7ae-5fb168c71de7';
async function setup(page:Page,canDeliver:boolean){
  const calls:string[]=[];
  await page.route('**/api/v1/**',r=>{calls.push(new URL(r.request().url()).pathname);return r.fulfill({status:503,json:{detail:'Fixture endpoint not needed'}});});
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'staff165',displayName:'Staff mẫu',role:'STAFF',
    permissions:['product.view','product.saleprice.view','booking.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.view',...(canDeliver?['invoice.create','shipment.view','shipment.create']:[])]}}));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>r.fulfill({json:{...(canDeliver&&{cashWarehouses:[{id:warehouseId,name:'Kho mẫu'}]}),items:[{id,code:'DH000165',originOrderCode:null,status:'OPEN',version:3,
    customer:{id:customerId,code:'KH165',name:'Khách mẫu'},canConvert:false,canConvertDelivery:canDeliver,hasDeposit:true,...(canDeliver&&{availableDepositVnd:'7000'}),
    lines:[{productId,unitId,sku:'M1',name:'Son mẫu',unit:'Hộp',quantity:1,quantityBase:1,unitPriceVnd:'30000',netVnd:'27000'}]}]}}));
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'DH000165',exact:true}).click();
  await expect(page.getByRole('article',{name:'Chi tiết phiếu đặt DH000165'})).toBeVisible();
  return calls;
}
test('Staff có quyền lập đơn giao từ phiếu đặt, cọc được trừ mà không đọc phiếu thu cọc',async({page})=>{
  const calls=await setup(page,true);
  await page.route('**/api/v1/delivery-invoices',r=>r.fulfill({json:{id,code:'VD000165',invoiceId:unitId,invoiceCode:'HD000165'}}));
  await page.getByRole('link',{name:'Xử lý đơn hàng'}).click();
  const form=page.getByRole('region',{name:'Hóa đơn giao hàng'});
  await form.getByLabel('Người nhận',{exact:true}).fill('Người nhận mẫu');
  await form.getByLabel('Điện thoại nhận').fill('0900000001');
  await form.getByLabel('Địa chỉ giao').fill('Địa chỉ mẫu');
  await expect(form.getByText(/COD dự kiến/)).toContainText('20.000');
  await expect(form.getByLabel('Đã nhận tiền trước khi giao')).toHaveCount(0);
  await form.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  const sent=page.waitForRequest('**/api/v1/delivery-invoices');
  await form.getByRole('button',{name:'Lập hóa đơn giao hàng',exact:true}).click();
  expect((await sent).postDataJSON()).toMatchObject({bookingId:id,expectedBookingVersion:3,customerId,warehouseId,expectedTotalVnd:'27000'});
  expect(calls.filter(path=>path.includes('/deposits')||path.includes('/cashbook'))).toEqual([]);
});
test('Staff thiếu quyền giao hàng không thấy phần lập đơn giao từ phiếu đặt',async({page})=>{
  await setup(page,false);
  await expect(page.getByText('Lập hóa đơn giao hàng từ phiếu đặt',{exact:true})).toHaveCount(0);
});
