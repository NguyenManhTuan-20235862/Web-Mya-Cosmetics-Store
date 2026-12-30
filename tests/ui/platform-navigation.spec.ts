import {expect,test} from '@playwright/test';

test('enabled trial exposes eight business modules by keyboard at desktop and mobile widths; logout clears session',async({page})=>{
  let signedIn=true;let logoutRequests=0;
  await page.route('**/api/v1/session',r=>signedIn?r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'stage144-admin',role:'ADMIN',displayName:'Admin thử',permissions:[],cashbookWorkspace:true,stocktakeWorkspace:true}}):r.fulfill({status:401}));
  await page.route('**/api/v1/**',r=>r.request().url().endsWith('/session')?r.fallback():r.fulfill({status:404,json:{code:'NOT_FOUND'}}));
  await page.route('**/auth/logout',r=>{logoutRequests++;signedIn=false;return r.fulfill({status:204});});
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});await page.goto('/');
    const header=page.getByRole('banner'),nav=header.getByRole('navigation',{name:'Quản lý'});
    const menu=header.getByRole('button',{name:'Menu',exact:true});
    if(width===390)await menu.press('Enter');
    for(const name of ['Tổng quan','Khách hàng','Nhân viên','Sổ quỹ'])
      await expect(nav.getByRole('link',{name,exact:true})).toBeVisible();
    for(const name of ['Hàng hóa','Mua hàng','Báo cáo'])
      await expect(nav.getByRole('button',{name,exact:true})).toBeVisible();
    await expect(header.getByRole('link',{name:'Bán hàng',exact:true})).toHaveAttribute('href','/orders/pos');
    const orders=nav.getByRole('button',{name:'Đơn hàng',exact:true});
    await orders.press('Enter');
    for(const name of ['Đặt hàng','Hóa đơn','Trả hàng','Vận đơn','Quản lý giao hàng'])
      await expect(nav.getByRole('link',{name,exact:true})).toBeVisible();
    await nav.getByRole('link',{name:'Đặt hàng',exact:true}).focus();
    await page.keyboard.press('Escape');await expect(orders).toBeFocused();
    await expect(orders).toHaveAttribute('aria-expanded','false');
    expect(await page.locator('html').evaluate(e=>e.scrollWidth)).toBeLessThanOrEqual(width);
    if(width===390){await page.keyboard.press('Escape');await expect(menu).toBeFocused();await menu.press('Enter');}
  }
  const account=page.getByRole('button',{name:'Tài khoản: Admin thử'});
  await account.press('Enter');
  await expect(page.getByRole('link',{name:'Tài khoản của tôi'})).toBeVisible();
  await page.keyboard.press('Escape');await expect(account).toBeFocused();
  await expect(account).toHaveAttribute('aria-expanded','false');
  await account.press('Enter');
  await page.getByRole('button',{name:'Đăng xuất'}).click();
  await expect(page.getByRole('link',{name:'Đăng nhập'})).toBeVisible();
  expect(logoutRequests).toBe(1);
});
test('disabled workspaces have no navigation links and direct URLs do not open disabled routes',async({page})=>{
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:[],id:'stage144-off',role:'ADMIN',displayName:'Admin thử',permissions:[],cashbookWorkspace:false,stocktakeWorkspace:false}}));
  const calls:string[]=[];
  await page.route('**/api/v1/**',r=>{if(r.request().url().endsWith('/session'))return r.fallback();calls.push(r.request().url());return r.fulfill({status:404});});
  await page.goto('/settings/orders');
  await expect(page.getByRole('heading',{name:'Thiết lập Đơn hàng'})).toBeVisible();
  await expect(page.getByRole('link',{name:/Mở Phiếu đặt/})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Đơn hàng',exact:true})).toHaveCount(0);
  await expect(page.getByRole('banner').getByRole('link',{name:'Bán hàng',exact:true})).toHaveCount(0);
  for(const path of ['/orders/bookings','/orders/pos','/reports','/cashbook','/inventory/stocktakes']){
    await page.goto(path);
    await expect(page).toHaveURL(/\/$/u);
  }
  expect(calls.filter(url=>/\/api\/v1\/(bookings|pos|reports|cashbook|dashboard\/sales)/u.test(url))).toEqual([]);
});
test('a long account name never pushes the header controls over each other',async({page})=>{
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'long-name',role:'ADMIN',displayName:'Nguyễn Thị Quản Trị Cửa Hàng',permissions:[],cashbookWorkspace:true,stocktakeWorkspace:true}}));
  await page.route('**/api/v1/**',r=>r.request().url().endsWith('/session')?r.fallback():r.fulfill({status:404,json:{code:'NOT_FOUND'}}));
  await page.goto('/');
  const header=page.getByRole('banner');
  for(const width of [1024,1280,1440]){
    await page.setViewportSize({width,height:900});
    const last=await header.getByRole('button',{name:'Báo cáo',exact:true}).boundingBox();
    const sale=await header.getByRole('link',{name:'Bán hàng',exact:true}).boundingBox();
    const account=await header.getByRole('button',{name:/^Tài khoản:/u}).boundingBox();
    expect(last!.x+last!.width).toBeLessThanOrEqual(sale!.x);
    expect(account!.x+account!.width).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({width:768,height:900});
  await header.getByRole('button',{name:'Menu',exact:true}).click();
  await header.getByRole('button',{name:'Đơn hàng',exact:true}).click();
  await header.getByRole('button',{name:/^Tài khoản:/u}).click();
  await expect(header.getByRole('button',{name:'Đăng xuất'})).toBeVisible();
});
