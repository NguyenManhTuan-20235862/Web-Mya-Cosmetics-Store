import {expect, test, type Page} from '@playwright/test';
import {addItem,discountByPercent,lineMenu,linePrice,pickCustomer} from './pos-cart.js';
import type {components} from '../../packages/api-client/src/generated.js';

async function openCart(page:Page,delivery=false) {
  const reply=(path:string,json:object)=>page.route('**/api/v1/'+path,r=>r.fulfill({json}));
  await reply('session',{enabledModules:['goods','stocktake','sales','reports'],id:'admin',role:'ADMIN',displayName:'Admin',permissions:['product.view'],cashbookWorkspace:true});
  await reply('customers/*/debt',{scope:'POS_AND_DELIVERY',ledgerBalanceVnd:'0',receivableVnd:'0',openingVerified:true,
    invoices:[],unapplied:[],history:[],carrierOutstandingVnd:'0',carrierPendingVnd:'0',deliveryUnverified:false,deliveryInvoices:[]} satisfies components['schemas']['CustomerDebtSummary']);
  await reply('settings/delivery',{defaultDelivery:delivery,version:1});
  await reply('pos/options',{warehouses:[{id:'wh',name:'Kho'},{id:'wh2',name:'Kho 2'}],priceLists:[{id:'list',name:'Giá khác'}],
    banks:[{id:'bank1',name:'Quỹ 1'},{id:'bank2',name:'Quỹ 2'}]});
  await reply('pos/items*',{items:[{productId:'p',unitId:'u',sku:'M1',name:'Son',unitName:'hộp',
    factor:2,onHand:12,unitPriceVnd:'10000'}]});
  await reply('pos/customers*',{items:[{id:'a',code:'KH1',name:'An'},{id:'b',code:'KH2',name:'Ba'}]});
  await page.goto('/orders/pos');
  await addItem(page,'Son',/^M1/);
  const pick=(code:string)=>pickCustomer(page,code);
  await pick('KH1');
  const credit=page.getByLabel(/Ghi phải thu/);
  const confirm=page.getByLabel(/Xác nhận khoản/);
  const submit=page.getByRole('button',{name:'Thanh toán',exact:true});
  async function approve() {
    await credit.check();
    await confirm.check();
    await expect(submit).toBeEnabled();
  }
  return {pick,credit,confirm,submit,approve};
}

test('POS yêu cầu xác nhận lại tiền và nợ khi thay đổi giao dịch',async({page})=>{
  const {pick,credit,confirm,submit,approve}=await openCart(page);
  await page.getByRole('radio',{name:'Kết hợp'}).check();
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
  await page.getByLabel('Bảng giá').selectOption('list');
  await page.getByRole('button',{name:'Xác nhận đổi bảng giá'}).click();
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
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
  await expect(page.getByRole('button',{name:'Bỏ chọn khách'})).toBeDisabled();
  await expect(page.getByLabel('Tiền mặt khách đưa')).toBeDisabled();
  await page.getByRole('button',{name:'Kiểm tra lại giao dịch'}).click();
  await expect(page.getByText(/Đã lưu HD001/)).toBeVisible();
  expect(requests[0]).toMatchObject({customerId:'a',requestId:expect.any(String),allowReceivable:true,confirmed:true,
    lines:[{productId:'p',unitId:'u',quantity:1,expectedFactor:2,expectedUnitPriceVnd:'10000'}]});
  expect(requests).toEqual([requests[0],requests[0]]);
});

test('Giao hàng yêu cầu xác nhận lại sau mỗi lần đổi giỏ hoặc khách',async({page})=>{
  const {pick}=await openCart(page,true);
  const receiver=async()=>{
    await page.getByLabel('Người nhận').fill('An');
    await page.getByLabel('Điện thoại nhận').fill('0900000000');
    await page.getByLabel('Địa chỉ giao').fill('Hà Nội');
  };
  await receiver();
  const consent=page.getByLabel(/Xác nhận lập hóa đơn/);
  const submit=page.getByRole('button',{name:'Lập hóa đơn giao hàng'});
  const add=()=>addItem(page,'Son',/^M1/);
  for(const change of [
    ()=>pick('KH2'),()=>pick('KH1'),()=>page.getByLabel('Số lượng').fill('2'),
    add,()=>page.getByRole('button',{name:'Bỏ dòng M1'}).click(),
    async()=>{await page.getByLabel('Bảng giá').selectOption('list');await page.getByRole('button',{name:'Xác nhận đổi bảng giá'}).click();},async()=>{await page.getByRole('combobox',{name:'Kho',exact:true}).selectOption('wh2');await page.getByRole('alertdialog').getByRole('button',{name:'Đổi kho'}).click();},
  ]) {
    await consent.check();
    await expect(submit).toBeEnabled();
    await change();
    await expect(consent).not.toBeChecked();
    await expect(submit).toBeDisabled();
    if(!await page.getByLabel('Số lượng').count())await add();
    // Đổi khách thì ba ô người nhận theo khách mới; các thay đổi khác giữ nguyên.
    if(!await page.getByLabel('Địa chỉ giao').inputValue())await receiver();
  }
  await expect(page.getByLabel('Người nhận')).toHaveValue('An');
});


test('POS tách hàng, khách, bảng giá, tiền và xác nhận giữa các giỏ; đóng cuối mở giỏ mới',async({page})=>{
  const {approve}=await openCart(page);
  const first=page.getByRole('region',{name:'Giỏ hóa đơn 1'});
  await first.getByRole('radio',{name:'Kết hợp'}).check();
  await first.getByLabel('Tiền mặt khách đưa').fill('500');
  await first.getByLabel('Chuyển khoản đã nhận').fill('1000');
  await first.getByLabel('Tài khoản nhận').selectOption('bank1');
  await approve();
  await page.getByRole('button',{name:'Thêm hóa đơn',exact:true}).click();
  const second=page.getByRole('region',{name:'Giỏ hóa đơn 2'});
  await expect(second).toBeVisible();
  await expect(first).toHaveCount(0);
  await expect(second.getByLabel('Khách hàng (F4)')).toHaveValue('');
  await expect(second.getByLabel('Tiền mặt khách đưa')).toHaveValue('');
  await expect(second.getByRole('radio',{name:'Tiền mặt'})).toBeChecked();
  await expect(second.getByLabel('Chuyển khoản đã nhận')).toHaveCount(0);
  await expect(second.getByLabel('Bảng giá')).toHaveValue('');
  await second.getByLabel('Bảng giá').selectOption('list');
  await addItem(page,'Son',/^M1/);
  await second.getByLabel('Số lượng').fill('2');
  await second.getByLabel('Khách hàng (F4)').fill('KH2');
  await second.getByRole('button',{name:/^KH2/}).click();
  await second.getByLabel('Tiền mặt khách đưa').fill('20000');
  await second.getByLabel(/Xác nhận khoản/).check();
  await expect(second.getByRole('button',{name:'Thanh toán',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Hóa đơn 1',exact:true}).click();
  await expect(first.getByLabel('Số lượng')).toHaveValue('1');
  await expect(first.getByRole('group',{name:'Khách hàng'})).toContainText('AnKH1');
  await expect(first.getByLabel('Bảng giá')).toHaveValue('');
  await expect(first.getByLabel('Tiền mặt khách đưa')).toHaveValue('500');
  await expect(first.getByLabel('Chuyển khoản đã nhận')).toHaveValue('1.000');
  await expect(first.getByLabel('Tài khoản nhận')).toHaveValue('bank1');
  await expect(first.getByLabel(/Xác nhận khoản/)).toBeChecked();
  await first.getByLabel('Tiền mặt khách đưa').press('F3');
  await expect(page.getByLabel('Hàng hóa (F3)')).toBeFocused();
  await page.getByRole('button',{name:'Hóa đơn 2',exact:true}).click();
  await expect(second.getByRole('group',{name:'Khách hàng'})).toContainText('BaKH2');
  await expect(second.getByLabel('Số lượng')).toHaveValue('2');
  await expect(second.getByLabel('Bảng giá')).toHaveValue('list');
  await expect(second.getByLabel('Tiền mặt khách đưa')).toHaveValue('20.000');
  await expect(second.getByRole('radio',{name:'Tiền mặt'})).toBeChecked();
  await expect(second.getByLabel('Chuyển khoản đã nhận')).toHaveCount(0);
  await expect(second.getByLabel(/Xác nhận khoản/)).toBeChecked();
  const ask=page.getByRole('alertdialog');
  await page.getByRole('button',{name:'Đóng hóa đơn 2',exact:true}).click();
  await ask.getByRole('button',{name:'Bỏ qua'}).click();
  await expect(second).toBeVisible();
  await page.getByRole('button',{name:'Đóng hóa đơn 2',exact:true}).click();
  await ask.getByRole('button',{name:'Bỏ nội dung'}).click();
  await expect(first).toBeVisible();
  await page.getByRole('button',{name:'Đóng hóa đơn 1',exact:true}).click();
  await ask.getByRole('button',{name:'Bỏ nội dung'}).click();
  const fresh=page.getByRole('region',{name:'Giỏ hóa đơn 3'});
  await expect(fresh.getByText('Chưa có hàng.')).toBeVisible();
  await expect(fresh.getByLabel('Tiền mặt khách đưa')).toHaveValue('');
});

test('POS không đổi hoặc đóng giỏ trong lúc giữ yêu cầu thanh toán chưa rõ kết quả',async({page})=>{
  await page.route('**/api/v1/pos/checkout',route=>route.fulfill({status:503,json:{detail:'Tạm gián đoạn'}}));
  const {submit}=await openCart(page);
  await page.getByRole('button',{name:'Thêm hóa đơn',exact:true}).click();
  await page.getByRole('button',{name:'Hóa đơn 1',exact:true}).click();
  const first=page.getByRole('region',{name:'Giỏ hóa đơn 1'});
  await first.getByLabel(/Ghi phải thu/).check();
  await first.getByLabel(/Xác nhận khoản/).check();
  await submit.click();
  await expect(page.getByRole('button',{name:'Kiểm tra lại giao dịch'})).toBeVisible();
  for(const name of ['Hóa đơn 2','Đóng hóa đơn 1','Đóng hóa đơn 2','Thêm hóa đơn']) {
    await expect(page.getByRole('button',{name,exact:true})).toBeDisabled();
  }
});

test('POS không tự bán nhanh khi lỗi thiết lập và tải lại đúng chế độ',async({page})=>{
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'admin',role:'ADMIN',displayName:'Admin',permissions:[],cashbookWorkspace:true}}));
  await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[],priceLists:[],banks:[]}}));
  let failed=true;
  await page.route('**/api/v1/settings/delivery',r=>failed
    ?r.fulfill({status:503,json:{detail:'Tạm gián đoạn'}})
    :r.fulfill({json:{defaultDelivery:true,version:1}}));
  await page.goto('/orders/pos');
  await expect(page.getByRole('alert')).toContainText('Không đọc được thiết lập');
  await expect(page.getByRole('group',{name:'Chế độ'})).toHaveCount(0);
  failed=false;
  await page.getByRole('button',{name:'Tải lại thiết lập'}).click();
  await expect(page.getByRole('button',{name:'Bán giao hàng',exact:true})).toHaveAttribute('aria-pressed','true');
});


test('POS discounts are exact, reset consent and travel with the reviewed checkout',async({page})=>{
  let payload:unknown;
  await page.route('**/api/v1/pos/checkout',route=>{payload=route.request().postDataJSON();return route.fulfill({json:{id:'invoice',code:'HD002',amount:'8100',changeVnd:'0'}});});
  const {submit,approve,confirm}=await openCart(page);
  const whole=page.getByLabel('Gi\u1ea3m gi\u00e1 to\u00e0n phi\u1ebfu - gi\u00e1 tr\u1ecb');
  await approve();
  await linePrice(page,'M1',async panel=>{
    await expect(confirm).toBeChecked();
    await panel.getByLabel('Giảm giá dòng M1 - giá trị').fill('1000');
  });
  await expect(confirm).not.toBeChecked();
  await discountByPercent(page);
  await whole.fill('101');
  await expect(submit).toBeDisabled();
  await whole.fill('10');
  await approve();
  await submit.click();
  await expect(page.getByText(/HD002/)).toBeVisible();
  expect(payload).toMatchObject({expectedTotalVnd:'8100',documentDiscount:{kind:'PERCENT',value:'10'},lines:[{discount:{kind:'AMOUNT',value:'1000'}}]});
});


test('Delivery requires confirmed actual payment and freezes exact fund choice with the reviewed cart',async({page})=>{
  await page.route('**/api/v1/cashbook/accounts',route=>route.fulfill({json:{accounts:[{id:'cash1',name:'Quy kho',kind:'CASH',warehouseId:'wh',active:true},{id:'bank1',name:'Ngan hang',kind:'BANK',active:true,isDefault:true}]}}));
  let request:unknown;await page.route('**/api/v1/delivery-invoices',route=>{request=route.request().postDataJSON();return route.fulfill({json:{id:'shipment',code:'VD001',invoiceId:'invoice',invoiceCode:'HD001'}});});
  const {pick}=await openCart(page,true);
  await page.getByLabel('Ng\u01b0\u1eddi nh\u1eadn').fill('An');await page.getByLabel('\u0110i\u1ec7n tho\u1ea1i nh\u1eadn').fill('0900000000');await page.getByLabel('\u0110\u1ecba ch\u1ec9 giao').fill('Ha Noi');
  await page.getByLabel('\u0110\u00e3 nh\u1eadn ti\u1ec1n tr\u01b0\u1edbc khi giao').check();
  await page.getByLabel(/Ti\u1ec1n m\u1eb7t/).fill('1000');await page.getByLabel('Chuy\u1ec3n kho\u1ea3n').fill('2000');
  const actual=page.getByLabel(/X\u00e1c nh\u1eadn \u0111\u00e3 th\u1ef1c nh\u1eadn/),consent=page.getByLabel(/X\u00e1c nh\u1eadn l\u1eadp h\u00f3a \u0111\u01a1n/),submit=page.getByRole('button',{name:'L\u1eadp h\u00f3a \u0111\u01a1n giao h\u00e0ng'});
  await consent.check();await expect(submit).toBeDisabled();await actual.check();await consent.check();await expect(submit).toBeEnabled();
  await pick('KH2');await expect(actual).not.toBeChecked();await expect(submit).toBeDisabled();
  await page.getByLabel('Ng\u01b0\u1eddi nh\u1eadn').fill('An');await page.getByLabel('\u0110i\u1ec7n tho\u1ea1i nh\u1eadn').fill('0900000000');await page.getByLabel('\u0110\u1ecba ch\u1ec9 giao').fill('Ha Noi');
  await actual.check();await consent.check();await submit.click();await expect(page.getByText(/VD001/)).toBeVisible();
  expect(request).toMatchObject({customerId:'b',expectedTotalVnd:'10000',confirmedReceived:true,payments:[{accountId:'cash1',amountVnd:'1000'},{accountId:'bank1',amountVnd:'2000'}]});
});

test('Người bán về mặc định sau mỗi hóa đơn tại quầy và giao hàng',async({page})=>{
  await page.route('**/api/v1/sellers',r=>r.fulfill({json:[{id:'11111111-1111-4111-8111-111111111111',name:'Lan',code:'NV1',active:true,isMe:false}]}));
  await page.route('**/api/v1/cashbook/accounts',r=>r.fulfill({json:{accounts:[]}}));
  const sales:Record<string,unknown>[]=[],deliveries:Record<string,unknown>[]=[];
  await page.route('**/api/v1/pos/checkout',r=>{sales.push(r.request().postDataJSON());return r.fulfill({json:{id:'i'+sales.length,code:'HD00'+sales.length,changeVnd:'0'}});});
  await page.route('**/api/v1/delivery-invoices',r=>{deliveries.push(r.request().postDataJSON());return r.fulfill({json:{id:'s',code:'VD001',invoiceId:'i',invoiceCode:'HD009'}});});
  const {pick,submit,approve}=await openCart(page);
  const seller=page.getByRole('combobox',{name:'Người bán',exact:true});
  await seller.selectOption({label:'Lan · NV1'});
  await approve();await submit.click();
  await expect(page.getByText(/HD001/)).toBeVisible();
  await expect(seller).toHaveValue('');
  await addItem(page,'M1',/^M1/);await pick('KH1');
  await approve();await submit.click();
  await expect(page.getByText(/HD002/)).toBeVisible();
  expect(sales[0]).toMatchObject({sellerId:'11111111-1111-4111-8111-111111111111'});
  expect(sales[1]).not.toHaveProperty('sellerId');
  await page.getByRole('button',{name:'Bán giao hàng',exact:true}).click();
  await seller.selectOption({label:'Lan · NV1'});
  await addItem(page,'M1',/^M1/);await pick('KH1');
  await page.getByLabel('Người nhận').fill('An');await page.getByLabel('Điện thoại nhận').fill('0900000000');await page.getByLabel('Địa chỉ giao').fill('Hà Nội');
  await page.getByLabel(/Xác nhận lập hóa đơn/).check();
  await page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  await expect(page.getByText(/VD001/)).toBeVisible();
  expect(deliveries[0]).toMatchObject({sellerId:'11111111-1111-4111-8111-111111111111'});
  await expect(seller).toHaveValue('');
});

test('F3 và F4 chọn đúng ô của giỏ đang mở, kể cả khi con trỏ chưa nằm trong giỏ',async({page})=>{
  await openCart(page);
  const cart=(n:number)=>page.getByRole('region',{name:'Giỏ hóa đơn '+n,exact:true});
  for(const n of [1,2]){
    if(n===2)await page.getByRole('button',{name:'Thêm hóa đơn'}).click();
    await expect(cart(n)).toBeVisible();
    await expect(page.getByLabel('Hàng hóa (F3)')).toBeEnabled();
    for(const [key,label] of [['F3','Hàng hóa (F3)'],['F4','Khách hàng (F4)']] as const){
      await page.evaluate(()=>(document.activeElement as HTMLElement|null)?.blur());
      await page.keyboard.press(key);
      // Giỏ đã chọn khách thì F4 tới nút bỏ chọn, vì ô tìm khách đang ẩn.
      const target=key==='F3'?page.getByLabel(label):n===1?cart(n).getByRole('button',{name:'Bỏ chọn khách'}):cart(n).getByLabel(label);
      await expect(target).toBeFocused();
    }
  }
});

test('169.2 compares paginated exact units, rejects missing price, cancels safely and renews consent at three widths',async({page})=>{
  let missing=true;const strictPages:number[]=[];
  const original={productId:'p',unitId:'u',sku:'M1',name:'Son',unitName:'hộp',factor:2,onHand:12,unitPriceVnd:'10000',bookedQuantity:'3',primaryImageId:null};
  await openCart(page);
  await page.route('**/api/v1/sellers',route=>route.fulfill({json:[{id:'seller1',name:'Người bán mẫu',active:true}]}));
  // Refresh the initial seller query after adding the fixture route.
  await page.reload();
  await addItem(page,'Son',/^M1/);
  await page.getByLabel('Khách hàng (F4)').fill('KH1');await page.getByRole('button',{name:/^KH1/}).click();
  await page.getByLabel('Người bán',{exact:true}).selectOption('seller1');
  await page.route('**/api/v1/pos/items*',route=>{
    const query=new URL(route.request().url()).searchParams,number=Number(query.get('page')??'1');
    if(query.get('requireListPrice')==='1'&&query.has('productId')){
      strictPages.push(number);
      // All first-page units differ from the chosen unit. Only page 2 matches.
      return route.fulfill({json:{page:number,pageSize:100,total:101,items:number===1?
        Array.from({length:100},(_,i)=>({...original,unitId:'other'+i,unitPriceVnd:'3000'})):
        [{...original,unitPriceVnd:missing?null:'4000'}]}});
    }
    return route.fulfill({json:{items:[{...original,unitPriceVnd:query.get('priceListId')?'4000':'10000'}],total:1,page:number,pageSize:30}});
  });
  await page.getByLabel('Số lượng').fill('2');
  await lineMenu(page,'M1','Ghi chú');
  await page.getByLabel('Ghi chú dòng M1').fill('Giữ dòng này');
  await linePrice(page,'M1',panel=>panel.getByLabel('Giảm giá dòng M1 - giá trị').fill('15000'));
  await discountByPercent(page);
  await page.getByLabel('Giảm giá toàn phiếu - giá trị').fill('10');
  await page.getByLabel('Tiền mặt khách đưa').fill('10000');
  await page.getByLabel(/Xác nhận khoản/).check();
  await expect(page.locator('.pos-due')).toContainText('4.500');
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    await page.getByLabel('Bảng giá').selectOption('list');
    const dialog=page.getByRole('dialog',{name:'So sánh bảng giá'});
    await expect(dialog.getByRole('alert')).toContainText('Chưa có giá tại bảng giá mới');
    await expect(dialog.getByRole('button',{name:'Xác nhận đổi bảng giá'})).toBeDisabled();
    await dialog.getByRole('button',{name:'Bỏ qua',exact:true}).click();
    await expect(page.getByLabel('Bảng giá')).toHaveValue('');
    await expect(page.getByLabel('Số lượng')).toHaveValue('2');
    await expect(page.locator('.pos-due')).toContainText('4.500');
  }
  missing=false;
  await page.getByLabel('Bảng giá').selectOption('list');
  const dialog=page.getByRole('dialog',{name:'So sánh bảng giá'});
  await expect(dialog.getByText('Bỏ giảm giá theo số tiền vì vượt thành tiền mới.')).toBeVisible();
  await expect(dialog.getByText('7.200',{exact:false})).toBeVisible();
  expect(strictPages).toContain(2);
  await dialog.getByRole('button',{name:'Xác nhận đổi bảng giá'}).click();
  await expect(page.getByLabel('Bảng giá')).toHaveValue('list');
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
  await expect(page.getByLabel('Ghi chú dòng M1')).toHaveValue('Giữ dòng này');
  await linePrice(page,'M1',panel=>expect(panel.getByLabel('Giảm giá dòng M1 - giá trị')).toHaveValue('0'));
  await expect(page.getByLabel('Giảm giá toàn phiếu - giá trị')).toHaveValue('10');
  await expect(page.getByLabel('Người bán',{exact:true})).toHaveValue('seller1');
  await expect(page.getByRole('group',{name:'Khách hàng'})).toContainText('AnKH1');
  await expect(page.getByLabel('Tiền mặt khách đưa')).toHaveValue('10.000');
  await expect(page.getByLabel(/Xác nhận khoản/)).not.toBeChecked();
  await expect(page.locator('.pos-due')).toContainText('7.200');
  const writes:unknown[]=[];
  await page.route('**/api/v1/pos/checkout',route=>{writes.push(route.request().postDataJSON());return route.fulfill({status:409,json:{code:'POS_PRICE_CHANGED',detail:'Giá đã thay đổi'}});});
  await page.getByLabel(/Xác nhận khoản/).check();
  await page.getByRole('button',{name:'Thanh toán',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'Giá đã thay đổi'})).toBeVisible();
  expect(writes[0]).toMatchObject({requireListPrice:true,priceListId:'list',customerId:'a',sellerId:'seller1',expectedTotalVnd:'7200',
    lines:[{quantity:2,expectedUnitPriceVnd:'4000',note:'Giữ dòng này'}],documentDiscount:{kind:'PERCENT',value:'10'}});
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
  await expect(page.getByLabel('Ghi chú dòng M1')).toHaveValue('Giữ dòng này');
});

test('169.3 keeps invoice notes per cart and across modes; live stock preview does not subtract bookings',async({page})=>{
  const writes:unknown[]=[],deliveries:unknown[]=[];
  await page.route('**/api/v1/pos/checkout',r=>{writes.push(r.request().postDataJSON());return r.fulfill({json:{id:'i',code:'HD169',changeVnd:'0'}});});
  await page.route('**/api/v1/delivery-invoices',r=>{deliveries.push(r.request().postDataJSON());return r.fulfill({json:{id:'s',code:'VD169',invoiceId:'di',invoiceCode:'HD170'}});});
  await page.route('**/api/v1/sellers',r=>r.fulfill({json:[]}));
  await page.route('**/api/v1/cashbook/accounts',r=>r.fulfill({json:{accounts:[]}}));
  await page.route('**/api/v1/catalog-settings/categories',r=>r.fulfill({json:[]}));
  await openCart(page);
  let booked:string|null='3';
  await page.route('**/api/v1/pos/items*',r=>r.fulfill({json:{total:1,items:[{productId:'p',unitId:'u',sku:'M1',name:'Son',unitName:'hộp',factor:2,onHand:9,bookedQuantity:booked,unitPriceVnd:'10000'}]}}));
  const note=page.getByRole('textbox',{name:'Ghi chú hóa đơn'});
  await note.fill('Ghi chú một');
  await page.getByLabel('Số lượng').fill('2');
  const lineNote=page.getByLabel('Ghi chú dòng M1');
  await lineMenu(page,'M1','Ghi chú');await lineNote.fill('Ghi chú dòng giữ nguyên');
  await linePrice(page,'M1',panel=>panel.getByLabel('Giảm giá dòng M1 - giá trị').fill('1000'));
  await discountByPercent(page);await page.getByLabel('Giảm giá toàn phiếu - giá trị').fill('10');
  for(const mode of ['Bán thường','Bán nhanh']){
    await page.getByRole('button',{name:mode,exact:true}).click();
    await expect(note).toHaveValue('Ghi chú một');await expect(page.getByLabel('Số lượng')).toHaveValue('2');
    if(!await lineNote.isVisible())await lineMenu(page,'M1','Ghi chú');
    await expect(lineNote).toHaveValue('Ghi chú dòng giữ nguyên');await linePrice(page,'M1',panel=>expect(panel.getByLabel('Giảm giá dòng M1 - giá trị')).toHaveValue('1.000'));
    await expect(page.getByLabel('Giảm giá toàn phiếu - giá trị')).toHaveValue('10');await expect(page.getByRole('group',{name:'Khách hàng'})).toContainText('AnKH1');
  }
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    await lineMenu(page,'M1','Xem tồn');
    const dialog=page.getByRole('dialog',{name:'Tồn kho'});
    await expect(dialog.locator('dl div').filter({hasText:'Tồn hiện tại'})).toContainText('9');
    await expect(dialog.locator('dl div').filter({hasText:'Có thể bán'})).toContainText('9');
    await expect(dialog.locator('dl div').filter({hasText:'Khách đặt'})).toContainText(booked??'Chưa có dữ liệu');
    await dialog.getByRole('button',{name:'Đóng'}).click();
    booked=null;
  }
  await page.getByRole('button',{name:'Thêm hóa đơn'}).click();
  await expect(note).toHaveValue('');await note.fill('Ghi chú hai');
  await page.getByRole('button',{name:'Hóa đơn 1',exact:true}).click();
  await expect(note).toHaveValue('Ghi chú một');
  await page.getByRole('checkbox',{name:/Ghi phải thu/}).check();await page.getByRole('checkbox',{name:/Xác nhận khoản/}).check();
  await page.getByRole('button',{name:'Thanh toán',exact:true}).click();
  await expect(page.getByText(/HD169/)).toBeVisible();expect(writes[0]).toMatchObject({note:'Ghi chú một',customerId:'a',documentDiscount:{kind:'PERCENT',value:'10'},lines:[{quantity:2,note:'Ghi chú dòng giữ nguyên',discount:{kind:'AMOUNT',value:'1000'}}]});
  await expect(note).toHaveValue('');
  await page.getByRole('button',{name:'Hóa đơn 2',exact:true}).click();
  await expect(note).toHaveValue('Ghi chú hai');
  await page.getByRole('button',{name:'Bán giao hàng',exact:true}).click();
  await addItem(page,'M1',/^M1/);
  await pickCustomer(page,'KH1');
  await page.getByLabel('Người nhận').fill('An');await page.getByLabel('Điện thoại nhận').fill('0900000000');await page.getByLabel('Địa chỉ giao').fill('Hà Nội');
  await page.getByLabel(/Xác nhận lập hóa đơn/).check();
  await page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  await expect(page.getByText(/VD169/)).toBeVisible();expect(deliveries[0]).toMatchObject({note:'Ghi chú hai',customerId:'a'});
  await expect(note).toHaveValue('');
});

test('169.2 bán xong thì giỏ sau lại bán được hàng chỉ có giá chung',async({page})=>{
  await openCart(page);
  await page.route('**/api/v1/pos/checkout',r=>r.fulfill({json:{id:'i',code:'HD169',changeVnd:'0'}}));
  await page.route('**/api/v1/pos/items*',r=>{
    const q=new URL(r.request().url()).searchParams;
    const base={unitId:'u',unitName:'hộp',factor:1,onHand:12,bookedQuantity:null,primaryImageId:null};
    return r.fulfill({json:{total:2,page:1,pageSize:30,items:[{...base,factor:2,productId:'p',sku:'M1',name:'Son',unitPriceVnd:'8000'},
      {...base,productId:'q',sku:'M2',name:'Kem',unitPriceVnd:q.get('requireListPrice')?null:'5000'}]}});
  });
  const search=page.getByLabel('Hàng hóa (F3)'),m2=page.getByRole('button',{name:/^M2/});
  await page.getByLabel('Bảng giá').selectOption('list');
  await page.getByRole('button',{name:'Xác nhận đổi bảng giá'}).click();
  await search.fill('Ke');await expect(m2).toBeDisabled();
  await page.getByLabel('Tiền mặt khách đưa').fill('8000');await page.getByLabel(/Xác nhận khoản/).check();
  await page.getByRole('button',{name:'Thanh toán',exact:true}).click();await expect(page.getByText(/Đã lưu HD169/)).toBeVisible();
  await search.fill('Kem');
  await expect(page.getByLabel('Bảng giá')).toHaveValue('list');await expect(m2).toBeEnabled();
});
