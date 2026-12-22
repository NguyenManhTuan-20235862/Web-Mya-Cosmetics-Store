import {expect,test} from '@playwright/test';

test('Staff without grants cannot open protected direct URLs or trigger protected requests',async({page})=>{
  const calls:string[]=[];
  await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'stage145-staff',role:'STAFF',displayName:'Staff fixture',permissions:[],cashbookWorkspace:true,stocktakeWorkspace:true}}));
  await page.route('**/api/v1/**',r=>{if(r.request().url().endsWith('/session'))return r.fallback();calls.push(new URL(r.request().url()).pathname);return r.fulfill({status:403,json:{code:'FORBIDDEN'}});});
  for(const path of ['/products','/settings/users','/customers','/employees','/cashbook','/reports','/orders/pos','/orders/bookings','/inventory/stocktakes']){
    await page.goto(path);
    await expect(page).toHaveURL(/\/$/u);
  }
  expect(calls.filter(url=>/\/(products|product-catalog|users|customers|employees|cashbook|reports|pos|bookings|stocktakes)(\/|$)/u.test(url))).toEqual([]);
});

test('expired session during protected API request unmounts workspace and removes protected data',async({page})=>{
  let expired=false;
  await page.route('**/api/v1/session',r=>expired?r.fulfill({status:401}):r.fulfill({json:{id:'stage145-staff',role:'STAFF',displayName:'Staff fixture',permissions:['product.view'],cashbookWorkspace:false,stocktakeWorkspace:false}}));
  await page.route('**/api/v1/product-list-columns',r=>r.fulfill({json:{columns:['sku','name','stock','status']}}));
  await page.route('**/api/v1/product-catalog?*',r=>{expired=true;return r.fulfill({status:401,json:{code:'AUTH_REQUIRED'}});});
  await page.goto('/products');
  await expect(page.getByRole('link',{name:'Đăng nhập',exact:true})).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Quản lý'})).toHaveCount(0);
  await expect(page.getByText('Staff fixture')).toHaveCount(0);
});
