import { expect,test } from '@playwright/test';
import { mockCatalogSettings,catalogCategory } from './catalog-settings-fixture';

const unit={id:'adcae521-e2ef-4bfc-bb5b-1ebd695057af',name:'Chai',skuCount:0};
const a='19bde9c4-3f75-4675-a4c7-ad44c68faeae';
const b='39bde9c4-3f75-4675-a4c7-ad44c68faeae';

test('sub-price popup keeps zero as a draft and excludes blank prices until the product saves',async({page})=>{
  await mockCatalogSettings(page);
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake'],id:'price-test',role:'ADMIN',displayName:'Quản trị thử'}}));
  await page.route('**/api/v1/units',route=>route.fulfill({json:[unit]}));
  await page.route('**/api/v1/product-list-columns',route=>route.fulfill({json:{columns:['sku','name','stock','status']}}));
  await page.route('**/api/v1/product-catalog?*',route=>route.fulfill({json:{items:[],page:1,pageSize:20,totalGroups:0,totalSkus:0}}));
  await page.route('**/api/v1/price-lists?*',route=>route.fulfill({json:[{ id:a,name:'Ưu đãi',active:true,
    startsAt:'2026-01-01T00:00:00Z',endsAt:'2027-01-01T00:00:00Z' },{id:b,name:'Tháng này',active:true,
    startsAt:'2026-01-01T00:00:00Z',endsAt:'2027-01-01T00:00:00Z'}]}));
  const posted:unknown[]=[];
  await page.route('**/api/v1/products',route=>{
    if(route.request().method()!=='POST')return route.fulfill({json:[]});
    posted.push(route.request().postDataJSON());
    if(posted.length===1)return route.fulfill({status:409,json:{detail:'Hãy tải lại bảng giá.'}});
    return route.fulfill({status:201,json:{id:'p',name:'Serum thử',sku:'SP1',onHand:0,baseUnit:unit}});
  });
  await page.goto('/products');
  await page.getByRole('button',{name:'Tạo hàng hóa',exact:true}).click();
  const form=page.getByRole('dialog',{name:'Tạo hàng hóa'});
  await form.getByLabel('Tên hàng',{exact:true}).fill('Serum thử');
  await form.getByRole('combobox',{name:'Nhóm hàng',exact:true}).selectOption(catalogCategory.id);
  await form.getByRole('combobox',{name:'Đơn vị cơ bản',exact:true}).selectOption(unit.id);
  await form.getByRole('button',{name:'Chọn bảng giá',exact:true}).click();
  const popup=page.getByRole('dialog',{name:'Chọn bảng giá'});
  await popup.getByLabel('Giá bảng Ưu đãi',{exact:true}).fill('0');
  await popup.getByRole('button',{name:'Xong',exact:true}).click();
  expect(posted).toHaveLength(0);
  await expect(form.getByText('1 giá riêng đang chờ lưu hàng hóa.')).toBeVisible();
  await form.getByRole('button',{name:'Chọn bảng giá',exact:true}).click();
  await expect(popup.getByLabel('Giá bảng Ưu đãi',{exact:true})).toHaveValue('0');
  await popup.getByLabel('Giá bảng Ưu đãi',{exact:true}).fill('12000');
  await popup.getByRole('button',{name:'Bỏ qua',exact:true}).click();
  expect(posted).toHaveLength(0);
  await form.getByRole('button',{name:'Lưu hàng hóa',exact:true}).click();
  await expect(form.getByRole('alert')).toHaveText('Hãy tải lại bảng giá.');
  expect(posted[0]).toMatchObject({specialPrices:[{priceListId:a,unitId:unit.id,priceVnd:0,expectedPriceVnd:null}]});
  await form.getByRole('button',{name:'Lưu hàng hóa',exact:true}).click();
  await expect(form).toHaveCount(0);
  expect(posted[1]).toEqual(posted[0]);
});
