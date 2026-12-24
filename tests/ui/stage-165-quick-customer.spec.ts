import { expect, test, type Page } from '@playwright/test';

const customer = { id:'48fbab44-cc1c-48f5-91f4-91a66fde2dc0', code:'KH165', name:'Khách mẫu nhanh', active:true, primaryPhone:'0900000001' };
const rights = ['product.view','product.saleprice.view','customer.view','customer.sensitive.view','invoice.view','invoice.create','invoice.payment.collect','finance.revenue.view','booking.view','booking.create'];
async function setup(page:Page,allow:boolean) {
  const reply=(path:string,json:object)=>page.route('**/api/v1/'+path,r=>r.fulfill({json}));
  await reply('session',{enabledModules:['goods','stocktake','sales','reports'],id:'staff165',role:'STAFF',displayName:'Staff mẫu',permissions:allow?[...rights,'customer.create']:rights});
  await reply('pos/options',{warehouses:[{id:'wh',name:'Kho'}],priceLists:[],banks:[]});
  await reply('pos/items*',{items:[{productId:'p',unitId:'u',sku:'M1',name:'Son mẫu',unitName:'hộp',factor:1,onHand:12,unitPriceVnd:'10000'}]});
  await reply('pos/customers*',{items:[]});
  await reply('customer-form-policy',{required:['email'],version:1});
  await reply('bookings',{items:[],total:0});
  await reply('product-catalog?*',{items:[{skus:[{id:'p',sku:'M1',name:'Son mẫu'}]}],totalSkus:1});
  await reply('customers/*/addresses',{items:[]});
}
test('POS nhanh giữ giỏ và requestId khi mất phản hồi, không cần form thứ hai',async({page})=>{
  await setup(page,true);
  const requests:Record<string,unknown>[]=[];
  await page.route('**/api/v1/customers',route=>{
    requests.push(route.request().postDataJSON());
    return requests.length===1?route.abort():route.fulfill({status:201,json:customer});
  });
  await page.goto('/orders/pos');
  await page.getByLabel('Hàng hóa (F3)').fill('Son');
  await page.getByRole('button',{name:/^M1/}).click();
  await page.getByLabel('Số lượng').fill('2');
  const response=page.waitForResponse(r=>r.url().includes('/api/v1/pos/customers?')&&r.ok());
  await page.getByLabel('Khách hàng (F4)').fill(customer.name);
  await response;
  await page.getByRole('button',{name:'Thêm khách',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByLabel('Tên khách hàng')).toHaveValue(customer.name);
  await expect(dialog.getByLabel('Email')).toBeVisible();
  await expect(dialog.getByLabel('Điện thoại phụ')).toHaveCount(0);
  await dialog.getByLabel('Điện thoại chính').fill(customer.primaryPhone);
  await dialog.getByLabel('Email').fill('trial@example.invalid');
  await dialog.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await expect(dialog.getByRole('alert')).toContainText('Mất kết nối');
  await dialog.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await expect(dialog).toHaveCount(0);
  expect(requests).toEqual([requests[0],requests[0]]);
  await expect(page.getByText(/KH165 · Khách mẫu nhanh/)).toBeVisible();
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
  await expect(page.getByRole('button',{name:'Hóa đơn 1',exact:true})).toHaveAttribute('aria-pressed','true');
});
test('phiếu đặt mobile chọn khách có sẵn khi trùng số, giữ ghi chú',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await setup(page,true);
  let searches=0,writes=0;
  await page.route('**/api/v1/customers/search',route=>route.fulfill({json:{items:++searches===1?[]:[customer],total:searches===1?0:1,page:1,pageSize:20}}));
  await page.route('**/api/v1/customers',route=>{writes++;return route.fulfill({status:409,json:{code:'CUSTOMER_PHONE_SHARED'}});});
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'Lập phiếu đặt'}).click();
  await page.getByRole('textbox',{name:'Ghi chú',exact:true}).fill('Ghi chú mẫu');
  await page.getByRole('searchbox').fill(customer.primaryPhone);
  await page.getByRole('button',{name:'Tìm khách'}).click();
  await expect(page.getByText('Không có khách đang hoạt động phù hợp.')).toBeVisible();
  await page.getByRole('button',{name:'Thêm khách',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByLabel('Điện thoại chính')).toHaveValue(customer.primaryPhone);
  await dialog.getByLabel('Tên khách hàng').fill('Khách đề xuất');
  await dialog.getByLabel('Email').fill('trial@example.invalid');
  await dialog.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await expect(dialog.getByRole('alert')).toContainText('Số điện thoại đã được dùng');
  await dialog.getByRole('button',{name:/KH165/}).click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toBe(1);
  await expect(page.getByText(/KH165 · Khách mẫu nhanh/)).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Ghi chú',exact:true})).toHaveValue('Ghi chú mẫu');
  expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
test('Staff chưa có customer.create không thấy nút nhanh tại POS hoặc phiếu đặt',async({page})=>{
  await setup(page,false);
  await page.goto('/orders/pos');
  await expect(page.getByLabel('Khách hàng (F4)')).toBeVisible();
  await expect(page.getByRole('button',{name:'Thêm khách',exact:true})).toHaveCount(0);
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'Lập phiếu đặt'}).click();
  await expect(page.getByRole('button',{name:'Tìm khách'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Thêm khách',exact:true})).toHaveCount(0);
});

