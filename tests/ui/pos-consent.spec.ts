import {expect, test, type Page} from '@playwright/test';

async function openCart(page:Page) {
  const reply=(path:string,json:object)=>page.route('**/api/v1/'+path,r=>r.fulfill({json}));
  await reply('session',{id:'admin',role:'ADMIN',displayName:'Admin',permissions:['product.view'],cashbookWorkspace:true});
  await reply('pos/options',{warehouses:[{id:'wh',name:'Kho'}],priceLists:[{id:'list',name:'Giá khác'}],
    banks:[{id:'bank1',name:'Quỹ 1'},{id:'bank2',name:'Quỹ 2'}]});
  await reply('pos/items*',{items:[{productId:'p',unitId:'u',sku:'M1',name:'Son',unitName:'hộp',
    factor:2,onHand:12,unitPriceVnd:'10000'}]});
  await reply('pos/customers*',{items:[{id:'a',code:'KH1',name:'An'},{id:'b',code:'KH2',name:'Ba'}]});
  await page.goto('/orders/pos');
  await page.getByLabel('Hàng hóa (F3)').fill('Son');
  await page.getByRole('button',{name:/^M1/}).click();
  const pick=async(code:string)=>{
    await page.getByLabel('Khách hàng (F4)').fill(code);
    await page.getByRole('button',{name:new RegExp('^'+code)}).click();
  };
  await pick('KH1');
  const credit=page.getByLabel(/Ghi phải thu/);
  const confirm=page.getByLabel(/Xác nhận khoản/);
  const submit=page.getByRole('button',{name:'Ghi nhận hóa đơn'});
  async function approve() {
    await credit.check();
    await confirm.check();
    await expect(submit).toBeEnabled();
  }
  return {pick,credit,confirm,submit,approve};
}

test('POS yêu cầu xác nhận lại tiền và nợ khi thay đổi giao dịch',async({page})=>{
  const {pick,credit,confirm,submit,approve}=await openCart(page);
  const account=page.getByLabel('Tài khoản nhận');
  await page.getByLabel('Chuyển khoản đã nhận').fill('1000');
  await account.selectOption('bank1');
  for(const change of [
    ()=>pick('KH2'),
    ()=>page.getByLabel('Số lượng').fill('2'),
    ()=>page.getByLabel('Tiền mặt khách đưa').fill('500'),
    ()=>page.getByLabel('Chuyển khoản đã nhận').fill('2000'),
    ()=>account.selectOption('bank2'),
  ]) {
    await approve();
    await change();
    await expect(submit).toBeDisabled();
    await expect(credit).not.toBeChecked();
    await expect(confirm).not.toBeChecked();
  }
  await approve();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByLabel('Bảng giá').selectOption('list');
  await page.getByRole('button',{name:/^M1/}).click();
  await expect(credit).not.toBeChecked();
  await expect(confirm).not.toBeChecked();
  await expect(submit).toBeDisabled();
});

test('POS giữ hệ số, khách và mã yêu cầu khi chưa biết kết quả',async({page})=>{
  const requests:unknown[]=[];
  await page.route('**/api/v1/pos/checkout',route=>{
    requests.push(route.request().postDataJSON());
    return requests.length===1
      ?route.fulfill({status:503,json:{detail:'Tạm gián đoạn'}})
      :route.fulfill({json:{id:'invoice',code:'HD001',amount:'10000',changeVnd:'0'}});
  });
  const {submit,approve}=await openCart(page);
  await approve();
  await submit.click();
  await expect(page.getByLabel('Số lượng')).toBeDisabled();
  await expect(page.getByLabel('Khách hàng (F4)')).toBeDisabled();
  await expect(page.getByLabel('Tiền mặt khách đưa')).toBeDisabled();
  await page.getByRole('button',{name:'Kiểm tra lại giao dịch'}).click();
  await expect(page.getByText(/Đã lưu HD001/)).toBeVisible();
  expect(requests[0]).toMatchObject({customerId:'a',requestId:expect.any(String),allowReceivable:true,confirmed:true,
    lines:[{productId:'p',unitId:'u',quantity:1,expectedFactor:2,expectedUnitPriceVnd:'10000'}]});
  expect(requests).toEqual([requests[0],requests[0]]);
});
