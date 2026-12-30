import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';

async function authenticate(page:Page,username:string,password:string) {
  await page.goto('/auth/login',{timeout:12000,waitUntil:'domcontentloaded'});
  try {await page.locator('#username').fill(username,{timeout:10000});}
  catch {throw Error('Fixture login did not show username at '+new URL(page.url()).pathname+' ('+await page.title()+')');}
  await page.locator('#password').fill(password,{timeout:10000});
  await page.locator('#kc-login').click({timeout:10000});
}

test('Employee UI uses real Keycloak credentials, locks/unlocks accounts and changes live Staff permissions',async({page,baseURL,browser})=>{
  test.setTimeout(150_000);
  const session=process.env.MYA_EMPLOYEE_E2E_SESSION;
  test.skip(!session||baseURL!=='http://localhost:5197','Disposable employee fixture required');
  await page.context().addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.setViewportSize({width:768,height:900});
  await page.goto('/employees');
  await expect(page.getByRole('heading',{name:'Nhân viên',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  const tag=randomUUID().slice(0,8);
  const name='Đỗ Hội '+tag;
  const username='employee-'+tag;
  await page.getByRole('button',{name:'Nhân viên',exact:true}).click();
  await page.getByLabel('Họ tên',{exact:true}).fill(name);
  await page.getByLabel('Điện thoại',{exact:true}).fill('0900550122');
  await page.getByRole('button',{name:'Lưu',exact:true}).click();
  const find=page.getByRole('search').getByRole('searchbox').first();
  await find.fill('do hoi '+tag);
  await find.press('Enter');
  await expect(page.getByText('NV000001',{exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:new RegExp('Xem hồ sơ '+name)}).click();
  const profile=page.getByRole('region',{name:'Hồ sơ '+name,exact:true});
  await expect(profile.getByRole('heading',{name,exact:true})).toBeVisible();
  await profile.getByRole('tab',{name:'Tài khoản đăng nhập'}).click();
  await profile.getByRole('button',{name:'Cấp tài khoản'}).click();
  const pass=randomUUID();
  await page.getByLabel('Tên đăng nhập',{exact:true}).fill(username,{timeout:10000});
  await page.getByLabel('Mật khẩu tạm',{exact:true}).fill(pass);
  await page.getByLabel('Nhập lại mật khẩu',{exact:true}).fill(pass);
  await page.getByRole('dialog').getByRole('button',{name:'Xác nhận',exact:true}).click();
  await expect(profile.getByText(username,{exact:true})).toBeVisible();
  const staff=await browser.newContext({baseURL});
  const login=await staff.newPage();
  try{
    await authenticate(login,username,pass);
    await expect(login.locator('#password-new')).toBeVisible();
    expect((await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(false);
    // Keycloak itself must reject a short password, not just the Store reset form.
    const weak='x'.repeat(14);
    await login.locator('#password-new').fill(weak);
    await login.locator('#password-confirm').fill(weak);
    await Promise.all([
      login.waitForNavigation({waitUntil:'domcontentloaded'}),
      login.locator('form').filter({has:login.locator('#password-new')}).locator('button[type="submit"],input[type="submit"]').first().click({timeout:10000}),
    ]);
    await expect(login.locator('#password-new')).toBeVisible();
    expect((await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(false);
    const next=randomUUID();
    await login.locator('#password-new').fill(next);
    await login.locator('#password-confirm').fill(next);
    await login.locator('form').filter({has:login.locator('#password-new')}).locator('button[type="submit"],input[type="submit"]').first().click({timeout:10000});
    try{await expect.poll(async()=>(await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(true);}
    catch {throw Error('Store session not issued at '+new URL(login.url()).pathname+' ('+await login.title()+'): '+(await login.locator('h1').allTextContents()).join(' '));}
    expect((await staff.request.get(baseURL+'/api/v1/employees')).status()).toBe(403);
    const self=await staff.request.get(baseURL+'/auth/account',{maxRedirects:0});
    expect(self.status()).toBe(302);
    expect(self.headers().location).toMatch(/^http:\/\/127\.0\.0\.1:58022\/realms\/fixture-employee-.*\/account\/$/u);

    // The real Keycloak confirmation must terminate the SSO session, not merely
    // hide the Store workspace. Store's cookie is revoked before navigation.
    await login.getByRole('button',{name:/^Tài khoản:/u}).click();
    await Promise.all([
      login.waitForURL(url=>url.pathname.endsWith('/protocol/openid-connect/logout')),
      login.getByRole('button',{name:'Đăng xuất',exact:true}).click(),
    ]);
    expect((await staff.request.get(baseURL+'/api/v1/session')).status()).toBe(401);
    const confirmLogout=login.locator('form[action*="/logout-confirm"]').locator('button[type="submit"],input[type="submit"]').first();
    await expect(confirmLogout).toBeVisible();
    await confirmLogout.click();
    await expect(login).toHaveURL(baseURL+'/');
    // Check the IdP without Store's prompt=login safeguard, in this disposable realm only.
    const fresh=await staff.request.get(baseURL+'/auth/login',{maxRedirects:0});
    expect(fresh.status()).toBe(302);
    const authorize=new URL(fresh.headers().location!);
    expect(authorize.searchParams.get('prompt')).toBe('login');
    authorize.searchParams.delete('prompt');
    await login.goto(authorize.href,{waitUntil:'domcontentloaded'});
    await expect(login.locator('#username')).toBeVisible();
    expect((await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(false);
    await login.locator('#username').fill(username);
    await login.locator('#password').fill(next);
    await login.locator('#kc-login').click();
    await expect.poll(async()=>(await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(true);

    await profile.getByRole('button',{name:'Đặt lại mật khẩu'}).click();
    const reset=randomUUID();
    await page.getByLabel('Mật khẩu tạm',{exact:true}).fill(reset);
    await page.getByLabel('Nhập lại mật khẩu',{exact:true}).fill(reset);
    await page.getByRole('dialog').getByRole('button',{name:'Xác nhận',exact:true}).click();
    await expect(profile.getByText('Đã đặt lại mật khẩu và thu hồi phiên.',{exact:true})).toBeVisible();
    expect((await staff.request.get(baseURL+'/api/v1/employees')).status()).toBe(401);
    await staff.clearCookies();
    await authenticate(login,username,reset);
    await expect(login.locator('#password-new')).toBeVisible();
    await login.locator('#password-new').fill(randomUUID());
    const generated=await login.locator('#password-new').inputValue();
    await login.locator('#password-confirm').fill(generated);
    await login.locator('form').filter({has:login.locator('#password-new')}).locator('button[type="submit"],input[type="submit"]').first().click({timeout:10000});
    try{await expect.poll(async()=>(await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(true);}
    catch {throw Error('Store session not issued at '+new URL(login.url()).pathname+' ('+await login.title()+'): '+(await login.locator('h1').allTextContents()).join(' '));}

    await profile.getByRole('tab',{name:'Thông tin'}).click();
    await profile.getByRole('button',{name:'Ngừng hoạt động',exact:true}).click();
    await page.getByRole('alertdialog').getByRole('button',{name:'Ngừng hoạt động',exact:true}).click();
    await expect(page.getByText('Không có nhân viên phù hợp.',{exact:true})).toBeVisible();
    expect((await staff.request.get(baseURL+'/api/v1/employees')).status()).toBe(401);
    await staff.clearCookies();
    await authenticate(login,username,generated);
    await expect(login.locator('#password')).toBeVisible();
    expect((await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(false);
    const filters=page.getByRole('complementary',{name:'Bộ lọc nhân viên'});
    if(!await filters.isVisible())await page.getByRole('button',{name:'Bộ lọc',exact:true}).click();
    await filters.getByRole('button',{name:'Ngừng hoạt động',exact:true}).click();
    await page.getByRole('button',{name:new RegExp('Xem hồ sơ '+name)}).click();
    await profile.getByRole('button',{name:'Kích hoạt lại',exact:true}).click();
    await page.getByRole('alertdialog').getByRole('button',{name:'Kích hoạt lại',exact:true}).click();
    await expect(page.getByText('Không có nhân viên phù hợp.',{exact:true})).toBeVisible();
    await filters.getByRole('button',{name:'Đang hoạt động',exact:true}).click();
    await page.getByRole('button',{name:new RegExp('Xem hồ sơ '+name)}).click();
    await profile.getByRole('tab',{name:'Tài khoản đăng nhập'}).click();
    await expect(profile.getByText('Đang khóa',{exact:true})).toBeVisible();

    // Activating the employee profile alone must not unlock the account.
    // Unlock explicitly through the account UI, then authenticate at the real IdP.
    await page.goto('/settings/users?status=all');
    await page.getByRole('link',{name,exact:true}).click();
    const detail=page.getByRole('dialog',{name:'Chi tiết tài khoản'});
    await detail.getByRole('button',{name:'Kích hoạt lại',exact:true}).click();
    await page.getByRole('dialog',{name:'Kích hoạt lại',exact:true}).getByRole('button',{name:'Xác nhận',exact:true}).click();
    await expect(detail.getByRole('button',{name:'Ngừng hoạt động',exact:true})).toBeVisible();
    await staff.clearCookies();
    await authenticate(login,username,generated);
    await expect.poll(async()=>(await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(true);
    const sessionBefore=(await staff.cookies(baseURL)).find(cookie=>cookie.name==='mya_session')!.value;
    expect((await staff.request.get(baseURL+'/api/v1/product-catalog')).status()).toBe(403);
    const resource=baseURL+'/api/v1/reports/snapshots';
    const day=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
    const reportInput={report:'DAILY_CASH',from:day,to:day};
    const snapshot=()=>staff.request.post(resource,{headers:{origin:baseURL!},data:reportInput});
    expect((await snapshot()).status()).toBe(403);

    const permissions=page.getByRole('dialog',{name:'Phân quyền Staff'});
    const openPermissions=detail.getByRole('button',{name:'Phân quyền',exact:true});
    const daily=permissions.getByRole('group',{name:'Báo cáo cuối ngày'});
    await openPermissions.click();
    await permissions.getByRole('checkbox',{name:'Xem danh mục',exact:true}).check();
    // Grant rules in dependency order; removing view later must remove dependent rights.
    const dailyLabels=['Xem chứng từ do mình tạo','Xem chứng từ của người khác','Xem số tiền và khoản phải thu',
      'Xem phiếu thu chi','Xuất báo cáo được phép xem','In báo cáo được phép xem'];
    await expect(daily.getByRole('checkbox')).toHaveCount(dailyLabels.length);
    for(const label of dailyLabels)await daily.getByRole('checkbox',{name:label,exact:true}).check();
    await permissions.getByRole('button',{name:'Lưu quyền'}).click();
    await expect(detail.getByText('Đã cập nhật quyền.',{exact:true})).toBeVisible();
    expect((await staff.request.get(baseURL+'/api/v1/product-catalog')).status()).toBe(200);
    const cash=await snapshot();
    expect(cash.status()).toBe(201);
    const cashId=(await cash.json()).id as string;
    expect((await staff.request.get(resource+'/'+cashId)).status()).toBe(200);

    // Keep the same browser session during the authorization change.
    await openPermissions.click();
    await expect(daily.getByRole('checkbox',{name:'Xem chứng từ do mình tạo',exact:true})).toBeChecked();
    await daily.getByRole('checkbox',{name:'Xem chứng từ do mình tạo',exact:true}).uncheck();
    for(const label of dailyLabels){
      await expect(daily.getByRole('checkbox',{name:new RegExp('^'+label)})).not.toBeChecked();
    }
    await permissions.getByRole('checkbox',{name:'Xem danh mục',exact:true}).uncheck();
    await permissions.getByRole('button',{name:'Lưu quyền'}).click();
    await expect(detail.getByText('Đã cập nhật quyền.',{exact:true})).toBeVisible();
    expect((await staff.request.get(baseURL+'/api/v1/product-catalog')).status()).toBe(403);
    expect((await staff.request.get(resource+'/'+cashId)).status()).toBe(403);
    expect((await snapshot()).status()).toBe(403);
    expect((await staff.request.get(baseURL+'/api/v1/session')).status()).toBe(200);
    expect((await staff.cookies(baseURL)).find(cookie=>cookie.name==='mya_session')?.value===sessionBefore).toBe(true);
  }finally{await staff.close().catch(()=>undefined);}
});
