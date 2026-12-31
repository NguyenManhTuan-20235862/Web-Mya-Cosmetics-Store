import {expect,test,type Page} from '@playwright/test';

const id=(n:number)=>'18000000-0000-4000-8000-'+String(n).padStart(12,'0');
const bookingId=id(1),fund=id(2);
const customer={id:id(3),code:'KH180',name:'Khách mẫu',primaryPhone:null};
const item={productId:id(4),unitId:id(5),sku:'M1',name:'Son mẫu',unitName:'thỏi',factor:1,onHand:20,unitPriceVnd:'100000',primaryImageId:null,bookedQuantity:null};

/** Đặt 1 hàng, khách đưa cọc 40.000; `deposit` quyết định phản hồi của lần ghi cọc thứ mấy. */
async function placeWithDeposit(page:Page,deposit:(attempt:number)=>'lost'|'refused'|'ok') {
  const sent:{requestId:string;amountVnd:string}[]=[];
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','sales'],id:'admin',displayName:'Admin',role:'ADMIN',permissions:['product.view'],cashbookWorkspace:true}}));
  await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false,version:1}}));
  await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[{id:id(6),name:'Kho mẫu'}],priceLists:[],banks:[]}}));
  await page.route('**/api/v1/pos/items*',r=>r.fulfill({json:{items:[item],total:1,page:1,pageSize:100}}));
  await page.route('**/api/v1/pos/customers*',r=>r.fulfill({json:{items:[customer],total:1,page:1,pageSize:20}}));
  await page.route('**/api/v1/customers/search',r=>r.fulfill({json:{items:[customer],total:1,page:1,pageSize:20}}));
  await page.route('**/api/v1/cashbook/accounts',r=>r.fulfill({json:{accounts:[{id:fund,name:'Quỹ mẫu',kind:'CASH',active:true,warehouseId:id(6)}]}}));
  await page.route(/\/api\/v1\/bookings$/,r=>r.fulfill({status:201,json:{id:bookingId,code:'DH000180',status:'DRAFT',version:1}}));
  await page.route('**/api/v1/bookings/'+bookingId+'/open',r=>r.fulfill({json:{id:bookingId,code:'DH000180',status:'OPEN',version:2}}));
  await page.route('**/api/v1/bookings/'+bookingId+'/deposits',r=>{
    if(r.request().method()==='GET')return r.fulfill({json:{version:2,canPost:true,availableVnd:'0',receipts:[],funds:[{id:fund,name:'Quỹ mẫu'}]}});
    sent.push(r.request().postDataJSON());
    const result=deposit(sent.length);
    if(result==='lost')return r.abort('connectionreset');
    if(result==='refused')return r.fulfill({status:409,json:{detail:'Phiếu đã thay đổi.'}});
    return r.fulfill({status:201,json:{id:id(7),code:'PT000180',amountVnd:'40000'}});
  });
  await page.goto('/orders/pos?mode=booking');
  await page.getByLabel('Hàng hóa (F3)').fill('M1');
  await page.keyboard.press('Enter');
  await expect(page.locator('.pos-line')).toHaveCount(1);
  await page.getByRole('textbox',{name:'Khách hàng (F4)'}).fill('Khách');
  await page.getByRole('button',{name:/Khách mẫu/}).first().click();
  await page.getByLabel('Khách thanh toán').fill('40000');
  await page.getByLabel(/Xác nhận đã nhận 40\.000/).check();
  await page.getByRole('button',{name:/^Đặt hàng \(F9\)/}).click();
  return sent;
}

test('mất phản hồi khi ghi cọc: Để làm sau phải nhắc kiểm tra cọc trước khi thu lại',async({page})=>{
  await placeWithDeposit(page,()=>'lost');
  await expect(page.getByRole('alert').filter({hasText:'DH000180'})).toContainText('Đã đặt hàng DH000180 nhưng chưa rõ tiền cọc đã ghi hay chưa');
  await page.getByRole('button',{name:'Để làm sau'}).click();
  const notice=page.getByRole('status').filter({hasText:'DH000180'});
  await expect(notice).toContainText('Chưa rõ tiền cọc 40.000 ₫ đã ghi hay chưa');
  await expect(notice).toContainText('xem tab Đặt cọc trước khi thu lại');
});

test('gửi lại sau khi mất phản hồi giữ nguyên lệnh ghi cọc',async({page})=>{
  const sent=await placeWithDeposit(page,n=>n===1?'lost':'ok');
  await page.getByRole('button',{name:'Gửi lại'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã nhận cọc 40.000 ₫'})).toBeVisible();
  expect(sent).toHaveLength(2);
  expect(sent[1]).toEqual(sent[0]);
});

test('máy chủ từ chối cọc: Để làm sau nói rõ chưa ghi cọc',async({page})=>{
  await placeWithDeposit(page,()=>'refused');
  await expect(page.getByRole('alert').filter({hasText:'DH000180'})).toContainText('chưa ghi được tiền cọc. Phiếu đã thay đổi.');
  await page.getByRole('button',{name:'Để làm sau'}).click();
  const notice=page.getByRole('status').filter({hasText:'DH000180'});
  await expect(notice).toContainText('Chưa ghi tiền cọc 40.000 ₫');
  await expect(notice).not.toContainText('Chưa rõ');
});
