import {expect,test,type Page} from '@playwright/test';
import {addItem,lineMenu,linePrice} from './pos-cart.js';
import {mockCatalogSettings,catalogCategory} from './catalog-settings-fixture';

const product={productId:'p',unitId:'u',sku:'STAGE-176',name:'Son mẫu',unitName:'thỏi',factor:1,onHand:5,unitPriceVnd:'68000',unitCostVnd:'65000.000000',primaryImageId:null,bookedQuantity:null};
const sku=product.sku,off='Giảm giá dòng '+sku+' - giá trị';
async function open(page:Page,staff=false) {
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','sales'],id:'user',displayName:'Mẫu',role:staff?'STAFF':'ADMIN',permissions:staff?['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.create','invoice.payment.collect']:[],cashbookWorkspace:true}}));
  await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false,version:1}}));
  await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[{id:'wh',name:'Kho mẫu'}],priceLists:[{id:'list',name:'Giá mới'}],banks:[]}}));
  await page.route('**/api/v1/pos/items*',r=>{
    const params=new URL(r.request().url()).searchParams,list=params.has('priceListId');
    const selected=params.get('q')==='box'?{...product,unitId:'box',unitName:'hộp',factor:2}:product;
    return r.fulfill({json:{items:[{...selected,unitPriceVnd:list?'70000':product.unitPriceVnd,...(staff&&{unitCostVnd:undefined})}],total:1,page:1,pageSize:100}});
  });
  await page.goto('/orders/pos');
  await addItem(page,'STAGE-176',/^STAGE-176/);
  return page.locator('.pos-line');
}
for(const width of [390,768,1440])test('176: independent lines, Admin override, quote switch and combined stock '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  const requests:unknown[]=[];
  const rows=await open(page);
  await page.route('**/api/v1/pos/checkout',r=>{requests.push(r.request().postDataJSON());return r.fulfill({json:{id:'invoice',code:'HD176',amount:'330000',changeVnd:'0'}});});
  const first=rows.nth(0),second=rows.nth(1);
  await first.getByLabel('Số lượng').fill('3');
  await lineMenu(first,sku,'Ghi chú');
  await first.getByLabel('Ghi chú dòng STAGE-176').fill('Dòng gốc');
  await first.getByRole('button',{name:'Thêm dòng riêng STAGE-176'}).click();
  await expect(rows).toHaveCount(2);
  await second.getByLabel('Số lượng').fill('2');
  await linePrice(second,sku,panel=>panel.getByLabel('Đơn giá bán '+sku).fill('60000'));
  await second.getByLabel('Ghi chú dòng STAGE-176').fill('Dòng giá riêng');
  await expect(second.getByText('Giá bán thấp hơn giá vốn.')).toBeVisible();
  await expect(page.locator('.pos-due')).toContainText('324.000');
  await linePrice(second,sku,panel=>panel.getByLabel(off).fill('1000'));
  await expect(page.locator('.pos-due')).toContainText('323.000');
  await linePrice(first,sku,panel=>expect(panel.getByLabel(off)).toHaveValue('0'));
  await linePrice(second,sku,panel=>panel.getByLabel(off).fill('0'));
  await second.getByLabel('Số lượng').fill('3');
  await expect(first.getByText('Số lượng bán vượt tồn kho.')).toBeVisible();
  await page.getByLabel('Tiền mặt khách đưa').fill('500000');
  await page.getByLabel('Xác nhận khoản tiền đã nhận').check();
  await expect(page.getByRole('button',{name:'Thanh toán',exact:true})).toBeDisabled();
  await second.getByLabel('Số lượng').fill('2');
  await page.getByLabel('Bảng giá').selectOption('list');
  const dialog=page.getByRole('dialog',{name:'So sánh bảng giá'});
  await expect(dialog.getByText(/Giữ giá đã sửa; giá bảng mới/)).toContainText('70.000');
  await dialog.getByRole('button',{name:'Xác nhận đổi bảng giá'}).click();
  await linePrice(second,sku,panel=>expect(panel.getByLabel('Đơn giá bán '+sku)).toHaveValue('60.000'));
  await expect(second.getByLabel('Ghi chú dòng STAGE-176')).toHaveValue('Dòng giá riêng');
  await expect(first.getByLabel('Ghi chú dòng STAGE-176')).toHaveValue('Dòng gốc');
  await expect(page.locator('.pos-due')).toContainText('330.000');
  await page.getByLabel('Tiền mặt khách đưa').fill('330000');
  await page.getByLabel('Xác nhận khoản tiền đã nhận').check();
  expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.getByRole('button',{name:'Thanh toán',exact:true}).click();
  await expect(page.getByText(/Đã lưu HD176/)).toBeVisible();
  expect(requests).toMatchObject([{expectedTotalVnd:'330000',lines:[
    {clientLineId:expect.any(String),quantity:3,expectedUnitPriceVnd:'70000',note:'Dòng gốc'},
    {clientLineId:expect.any(String),quantity:2,expectedUnitPriceVnd:'70000',overrideUnitPriceVnd:'60000',note:'Dòng giá riêng'}]}]);
  const posted=requests[0] as {lines:{clientLineId:string}[]};
  expect(new Set(posted.lines.map(l=>l.clientLineId)).size).toBe(2);
});

test('176: Staff can separate notes without price override or quick product create',async({page})=>{
  const rows=await open(page,true);
  await expect(page.getByRole('button',{name:'Thêm hàng mới'})).toHaveCount(0);
  await rows.first().getByRole('button',{name:'Thêm dòng riêng STAGE-176'}).click();
  await expect(rows).toHaveCount(2);
  await rows.nth(1).getByLabel('Ghi chú dòng STAGE-176').fill('Ghi chú riêng');
  await expect(page.getByRole('button',{name:'Đơn giá, giảm giá '+sku})).toHaveCount(0);
  await expect(page.getByText('Giá bán thấp hơn giá vốn.')).toHaveCount(0);
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['sales'],id:'admin',displayName:'Admin',role:'ADMIN',permissions:[],cashbookWorkspace:true}}));
  await page.reload();
  await expect(page.getByLabel('Hàng hóa (F3)')).toBeVisible();
  await expect(page.getByRole('button',{name:'Thêm hàng mới'})).toHaveCount(0);
});

test('176: aggregates different unit factors and same SKU across distinct rows',async({page})=>{
  const rows=await open(page);
  await rows.first().getByLabel('Số lượng').fill('3');
  await addItem(page,'box',/^STAGE-176.*hộp/);
  await expect(rows).toHaveCount(2);
  await expect(page.getByText('Số lượng bán vượt tồn kho.')).toHaveCount(0);
  const box=rows.filter({hasText:'hộp'});
  await box.getByLabel('Số lượng').fill('2');
  await expect(page.getByText('Số lượng bán vượt tồn kho.')).toHaveCount(2);
});

test('176: quick-create requires price, adds new zero-stock SKU without losing cart',async({page})=>{
  await page.setViewportSize({width:390,height:900});
  const rows=await open(page);
  const unit={id:'adcae521-e2ef-4bfc-bb5b-1ebd695057af',name:'Chai',skuCount:0};
  const created={...product,productId:'new',unitId:unit.id,sku:'NEW-176',name:'Hàng mới 176',onHand:0,unitPriceVnd:'10000'};
  await mockCatalogSettings(page);
  await page.route('**/api/v1/units',r=>r.fulfill({json:[unit]}));
  await page.route('**/api/v1/price-lists?*',r=>r.fulfill({json:[]}));
  let body:unknown;
  await page.route('**/api/v1/products',r=>{
    body=r.request().postDataJSON();
    return r.fulfill({status:201,json:{id:created.productId,sku:created.sku,name:created.name,baseUnit:unit,onHand:0}});
  });
  let received=false;
  await page.route('**/api/v1/pos/items*',r=>{
    const params=new URL(r.request().url()).searchParams;
    if(!params.has('productId'))return r.fallback();
    const selected=params.getAll('productId').join(',').includes('p')?[product,{...created,onHand:received?1:0}]:[{...created,onHand:received?1:0}];
    return r.fulfill({json:{items:selected,total:selected.length,page:1,pageSize:100}});
  });
  await page.getByRole('button',{name:'Thêm hàng mới'}).click();
  const dialog=page.getByRole('dialog',{name:'Tạo hàng hóa'});
  await dialog.getByLabel('Tên hàng',{exact:true}).fill('Hàng mới 176');
  await dialog.getByRole('combobox',{name:'Nhóm hàng',exact:true}).selectOption(catalogCategory.id);
  await dialog.getByRole('combobox',{name:'Đơn vị cơ bản',exact:true}).selectOption(unit.id);
  await expect(dialog.getByRole('button',{name:'Lưu hàng hóa'})).toBeDisabled();
  await dialog.getByLabel('Giá bán cơ bản (₫)').fill('10000');
  await dialog.getByRole('button',{name:'Lưu hàng hóa'}).click();
  expect(body).toMatchObject({name:'Hàng mới 176',categoryId:catalogCategory.id,baseUnitId:unit.id,salePriceVnd:10000});
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({hasText:'NEW-176'})).toContainText('Tồn 0');
  await expect(rows.filter({hasText:'STAGE-176'})).toContainText('Tồn 5');
  await page.getByLabel('Tiền mặt khách đưa').fill('78000');
  await page.getByLabel('Xác nhận khoản tiền đã nhận').check();
  await expect(page.getByRole('button',{name:'Thanh toán',exact:true})).toBeDisabled();
  received=true;
  await page.getByRole('button',{name:'Cập nhật tồn kho'}).click();
  await expect(rows.filter({hasText:'NEW-176'})).toContainText('Tồn 1');
  await expect(page.getByRole('button',{name:'Thanh toán',exact:true})).toBeEnabled();
});
