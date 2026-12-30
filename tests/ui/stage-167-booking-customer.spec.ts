import {expect,test} from '@playwright/test';
const id='16700000-0000-4000-8000-000000000001',productId='16700000-0000-4000-8000-000000000002',customerId='16700000-0000-4000-8000-000000000003';
const lineId='16700000-0000-4000-8000-000000000005',unitId='16700000-0000-4000-8000-000000000006';
const customer={id:customerId,code:'KH167',name:'Khách mới mẫu',active:true,primaryPhone:'0900000167'};
const shipping={id:'16700000-0000-4000-8000-000000000004',purpose:'SHIPPING',active:true,isDefault:true,label:'Nhà mới',recipient:customer.name,phone:customer.primaryPhone,addressLine:'Đường mẫu',province:'Hà Nội',ward:'Phường mẫu'};
for(const width of [390,768,1440])test('AC-BOOK-43: đổi khách trong sửa phiếu giữ giá, địa chỉ và khóa lịch sử ở '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  let row:Record<string,unknown>={id,code:'DH167',status:'OPEN',version:2,canEdit:true,canChangeCustomer:true,customer:null,note:'Ghi chú cũ',totalVnd:'10000',
    lines:[{id:lineId,productId,unitId,sku:'M167',name:'Son mẫu',unit:'thỏi',quantity:1,quantityBase:1,unitFactor:1,unitPriceVnd:'10000',netVnd:'10000'}]};
  const requests:Record<string,unknown>[]=[];
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'maker',displayName:'Staff',role:'STAFF',enabledModules:['goods','stocktake','sales'],cashbookWorkspace:true,
    permissions:['product.view','product.saleprice.view','booking.view','booking.edit','customer.view','customer.sensitive.view','customer.create']}}));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>r.fulfill({json:{items:[row],total:1,page:1,pageSize:20}}));
  await page.route('**/api/v1/bookings/'+id,r=>{
    requests.push(r.request().postDataJSON());
    if(requests.length===1)return r.fulfill({status:503,json:{detail:'Mất kết nối thử'}});
    row={...row,customer:{...customer,shippingAddress:shipping},canChangeCustomer:false,customerChangeReason:'Phiếu đã từng nhận cọc hoặc lập hóa đơn, không thể đổi khách.',version:3};
    return r.fulfill({json:{id,code:'DH167',status:'OPEN',version:3}});
  });
  await page.route('**/api/v1/customers/search',r=>r.fulfill({json:{items:[],total:0,page:1,pageSize:20}}));
  await page.route('**/api/v1/customer-form-policy',r=>r.fulfill({json:{required:[],version:1}}));
  await page.route('**/api/v1/customers',r=>r.fulfill({status:201,json:{...customer,version:1,profileAddressReady:false}}));
  await page.route('**/api/v1/customers/'+customerId+'/addresses',r=>r.fulfill({json:{items:[shipping],version:1}}));
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'DH167',exact:true}).click();
  await page.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();
  const section=page.getByRole('region',{name:'Đổi khách trên phiếu đặt'});
  await section.getByRole('searchbox').fill('Khách mới mẫu');
  await section.getByRole('button',{name:'Tìm khách'}).click();
  await expect(section.getByText('Không có khách đang hoạt động phù hợp.')).toBeVisible();
  await section.getByRole('button',{name:'Thêm khách',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByLabel('Tên khách hàng')).toHaveValue('Khách mới mẫu');
  // Escape should dismiss only the nested creation dialog, not editing the order.
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('form',{name:'Sửa phiếu DH167'})).toBeVisible();
  await section.getByRole('button',{name:'Thêm khách',exact:true}).click();
  await dialog.getByRole('button',{name:'Lưu',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await section.getByLabel('Địa chỉ nhận hàng').selectOption(shipping.id);
  await expect(page.getByLabel('Số lượng sửa M167')).toHaveValue('1');
  await expect(page.getByRole('form',{name:'Sửa phiếu DH167'})).toContainText('10.000');
  await page.getByRole('button',{name:'Lưu thay đổi'}).click();
  await expect(page.getByText('Mất kết nối thử')).toBeVisible();
  await expect(section.getByLabel('Địa chỉ nhận hàng')).toBeDisabled();
  await page.getByRole('button',{name:'Gửi lại cùng nội dung'}).click();
  await expect(page.getByText('Đã lưu DH167')).toBeVisible();
  expect(requests[0]).toEqual({expectedVersion:2,requestId:expect.any(String),note:'Ghi chú cũ',customerId,shippingAddressId:shipping.id,lines:[{productId,lineId,quantity:1}]});
  expect(requests[1]).toEqual(requests[0]);
  await page.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();
  await expect(page.getByText('Phiếu đã từng nhận cọc hoặc lập hóa đơn, không thể đổi khách.')).toBeVisible();
  await expect(section).toHaveCount(0);
  expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('AC-BOOK-43: máy chủ từ chối địa chỉ thì chọn lại được ngay, không phải mở lại phần sửa',async({page})=>{
  const row={id,code:'DH167',status:'OPEN',version:2,canEdit:true,canChangeCustomer:true,customer:null,note:'',totalVnd:'10000',
    lines:[{id:lineId,productId,unitId,sku:'M167',name:'Son mẫu',unit:'thỏi',quantity:1,quantityBase:1,unitFactor:1,unitPriceVnd:'10000',netVnd:'10000'}]};
  const requests:Record<string,unknown>[]=[];
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'maker',displayName:'Staff',role:'STAFF',enabledModules:['goods','stocktake','sales'],cashbookWorkspace:true,
    permissions:['product.view','product.saleprice.view','booking.view','booking.edit','customer.view','customer.sensitive.view']}}));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>r.fulfill({json:{items:[row],total:1,page:1,pageSize:20}}));
  await page.route('**/api/v1/bookings/'+id,r=>{
    requests.push(r.request().postDataJSON());
    if(requests.length===1)return r.fulfill({status:409,json:{code:'BOOKING_ADDRESS_UNAVAILABLE',detail:'Địa chỉ nhận hàng không còn hợp lệ. Hãy chọn lại.'}});
    return r.fulfill({json:{id,code:'DH167',status:'OPEN',version:3}});
  });
  await page.route('**/api/v1/customers/search',r=>r.fulfill({json:{items:[customer],total:1,page:1,pageSize:20}}));
  await page.route('**/api/v1/customers/'+customerId+'/addresses',r=>r.fulfill({json:{items:[shipping],version:1}}));
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'DH167',exact:true}).click();
  await page.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();
  const section=page.getByRole('region',{name:'Đổi khách trên phiếu đặt'});
  await section.getByRole('searchbox').fill('Khách mới');
  await section.getByRole('button',{name:'Tìm khách'}).click();
  await section.getByRole('button',{name:/^Chọn KH167/u}).click();
  await section.getByLabel('Địa chỉ nhận hàng').selectOption(shipping.id);
  await page.getByRole('button',{name:'Lưu thay đổi'}).click();
  await expect(page.getByText('Hãy chọn lại.')).toBeVisible();
  await section.getByLabel('Địa chỉ nhận hàng').selectOption('');
  await page.getByRole('button',{name:'Lưu thay đổi'}).click();
  await expect(page.getByText('Đã lưu DH167')).toBeVisible();
  expect(requests[0]).toMatchObject({customerId,shippingAddressId:shipping.id});
  expect(requests[1]).toMatchObject({customerId});
  expect(requests[1]).not.toHaveProperty('shippingAddressId');
});
