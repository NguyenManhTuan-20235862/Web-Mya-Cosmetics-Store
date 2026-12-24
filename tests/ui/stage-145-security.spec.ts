import {expect,test} from '@playwright/test';

test('Staff without grants cannot open protected direct URLs or trigger protected requests',async({page})=>{
  const calls:string[]=[];
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'stage145-staff',role:'STAFF',displayName:'Staff fixture',permissions:[],cashbookWorkspace:true,stocktakeWorkspace:true}}));
  await page.route('**/api/v1/**',r=>{if(r.request().url().endsWith('/session'))return r.fallback();calls.push(new URL(r.request().url()).pathname);return r.fulfill({status:403,json:{code:'FORBIDDEN'}});});
  for(const path of ['/products','/settings/users','/customers','/employees','/cashbook','/reports','/orders/pos','/orders/bookings','/inventory/stocktakes']){
    await page.goto(path);
    await expect(page).toHaveURL(/\/$/u);
  }
  expect(calls.filter(url=>/\/(products|product-catalog|users|customers|employees|cashbook|reports|pos|bookings|stocktakes)(\/|$)/u.test(url))).toEqual([]);
});

test('expired session during protected API request unmounts workspace and removes protected data',async({page})=>{
  let expired=false;
  await page.route('**/api/v1/session',r=>expired?r.fulfill({status:401}):r.fulfill({json:{enabledModules:['goods'],id:'stage145-staff',role:'STAFF',displayName:'Staff fixture',permissions:['product.view'],cashbookWorkspace:false,stocktakeWorkspace:false}}));
  await page.route('**/api/v1/product-list-columns',r=>r.fulfill({json:{columns:['sku','name','stock','status']}}));
  await page.route('**/api/v1/product-catalog?*',r=>{expired=true;return r.fulfill({status:401,json:{code:'AUTH_REQUIRED'}});});
  await page.goto('/products');
  await expect(page.getByRole('link',{name:'Đăng nhập',exact:true})).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Quản lý'})).toHaveCount(0);
  await expect(page.getByText('Staff fixture')).toHaveCount(0);
});

test('logout sends browser to the configured IdP after the Store session is revoked',async({page})=>{
  let signedIn=true;
  const destination='https://identity.invalid/realms/test/protocol/openid-connect/logout?client_id=fixture';
  await page.route('**/api/v1/session',r=>signedIn?r.fulfill({json:{enabledModules:['goods'],id:'sec145-admin',role:'ADMIN',displayName:'Fixture',permissions:[],stocktakeWorkspace:false,cashbookWorkspace:false}}):r.fulfill({status:401}));
  await page.route('**/api/v1/**',r=>r.request().url().endsWith('/session')?r.fallback():r.fulfill({status:404}));
  await page.route('**/auth/logout',r=>{signedIn=false;return r.fulfill({status:204,headers:{'x-mya-logout-url':destination}});});
  await page.route(destination,r=>r.fulfill({contentType:'text/html',body:'<h1>IdP logout</h1>'}));
  await page.goto('/');
  await page.getByRole('button',{name:'Tài khoản: Fixture'}).click();
  await page.getByRole('button',{name:'Đăng xuất'}).click();
  await expect(page).toHaveURL(destination);
  await expect(page.getByRole('heading',{name:'IdP logout'})).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link',{name:'Đăng nhập'})).toBeVisible();
});
