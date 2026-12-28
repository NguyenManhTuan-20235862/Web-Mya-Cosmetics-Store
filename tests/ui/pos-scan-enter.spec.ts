import {expect,test,type Page} from '@playwright/test';

const base={productId:'p1',unitId:'base',sku:'M1',name:'Son mẫu',unitName:'thỏi',factor:1,onHand:20,unitPriceVnd:'10000',primaryImageId:null,bookedQuantity:null};
const box={...base,unitId:'box',unitName:'hộp',factor:2,unitPriceVnd:'18000'};
const longer={...base,productId:'p10',sku:'M10',name:'Kem mẫu'};
const powder={...base,productId:'p2',sku:'M2',name:'Phấn mẫu'};
const unpriced={...base,productId:'p3',sku:'M3',name:'Nước hoa mẫu',unitPriceVnd:null};
const barcode='8930000000017';
const results:Record<string,unknown[]>={M1:[longer,box,base],m1:[longer,box,base],M2:[powder],M3:[unpriced],[barcode]:[powder],mẫu:[longer,base,powder]};

async function open(page:Page,hold?:{code:string;gate:Promise<void>}) {
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','sales'],id:'admin',displayName:'Admin',role:'ADMIN',permissions:['product.view'],cashbookWorkspace:true}}));
  await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false,version:1}}));
  await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[{id:'wh',name:'Kho mẫu'},{id:'wh2',name:'Kho mẫu 2'}],priceLists:[],banks:[]}}));
  await page.route('**/api/v1/pos/items*',async r=>{
    const q=new URL(r.request().url()).searchParams.get('q')??'';
    if(q==='LOI')return r.fulfill({status:500,json:{detail:'Máy chủ đang bận.'}});
    if(hold?.code===q)await hold.gate;
    const items=results[q]??[];
    await r.fulfill({json:{items,total:items.length,page:1,pageSize:100}});
  });
  await page.goto('/orders/pos');
  const search=page.getByLabel('Hàng hóa (F3)');
  await search.click();
  return {search,lines:page.locator('.pos-line'),scan:async(code:string)=>{await page.keyboard.type(code);await page.keyboard.press('Enter');}};
}

for(const width of [390,1440])test('quét liên tiếp rồi Enter thêm đúng hàng, không nối mã '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  const {search,lines,scan}=await open(page);
  await scan('M1');await scan(barcode);await scan('m1');
  await expect(lines).toHaveCount(2);
  const lipstick=lines.filter({hasText:'M1'});
  await expect(lipstick).toContainText('thỏi');
  await expect(lipstick.getByLabel('Số lượng')).toHaveValue('2');
  await expect(lines.filter({hasText:'M2'}).getByLabel('Số lượng')).toHaveValue('1');
  await expect(search).toBeFocused();
  await expect(page.getByRole('region',{name:'Hàng có thể chọn'})).toHaveCount(0);
  // Sang ô khác rồi quay lại bằng F3 thì mã mới vẫn thay mã cũ.
  await page.getByLabel('Khách hàng (F4)').focus();
  await page.keyboard.press('F3');
  await scan('M2');
  await expect(lines.filter({hasText:'M2'}).getByLabel('Số lượng')).toHaveValue('2');
  expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('Enter không tự đoán khi có nhiều hàng, thiếu giá, không thấy hoặc lỗi',async({page})=>{
  const {lines,scan}=await open(page);
  const alert=page.locator('.pos-find + [role=alert]');
  await scan('mẫu');
  await expect(page.getByRole('region',{name:'Hàng có thể chọn'}).getByRole('listitem')).toHaveCount(3);
  await scan('M3');await expect(alert).toHaveText('M3 chưa có giá bán.');
  await scan('KHONGCO');await expect(alert).toHaveText('Không tìm thấy hàng có mã KHONGCO.');
  await scan('LOI');await expect(alert).toHaveText('Chưa thêm được LOI. Máy chủ đang bận.');
  await expect(lines).toHaveCount(0);
  await scan('M2');
  await expect(lines).toHaveCount(1);
  await expect(alert).toHaveCount(0);
});

test('đổi kho khi đang tra mã thì không thêm hàng của kho cũ',async({page})=>{
  let release=()=>{};
  const gate=new Promise<void>(resolve=>{release=resolve;});
  const {lines,scan}=await open(page,{code:'M2',gate});
  await scan('M2');
  await page.getByRole('combobox',{name:/^Kho/}).selectOption('wh2');
  release();
  await expect(page.locator('.pos-find + [role=alert]')).toHaveText('Chưa thêm M2 vì hóa đơn vừa thay đổi. Hãy quét lại.');
  await expect(lines).toHaveCount(0);
});
