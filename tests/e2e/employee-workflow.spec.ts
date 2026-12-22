import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';

async function authenticate(page:Page,username:string,password:string) {
  await page.goto('/auth/login',{timeout:12000,waitUntil:'domcontentloaded'});
  try {await page.locator('#username').fill(username,{timeout:10000});}
  catch {throw Error('Fixture login did not show username at '+new URL(page.url()).pathname+' ('+await page.title()+')');}
  await page.locator('#password').fill(password,{timeout:10000});
  await page.locator('#kc-login').click({timeout:10000});
}

test('Employee UI uses real profiles and Keycloak temporary credentials, then invalidates sessions on reset and departure',async({page,baseURL,browser})=>{
  const session=process.env.MYA_EMPLOYEE_E2E_SESSION;
  test.skip(!session||baseURL!=='http://localhost:5192','Disposable employee fixture required');
  await page.context().addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.setViewportSize({width:768,height:900});
  await page.goto('/employees');
  await expect(page.getByRole('heading',{name:'Nhân viên',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  const tag=randomUUID().slice(0,8);
  const name='Đỗ Hội '+tag;
  const username='employee-'+tag;
  await page.getByRole('button',{name:'Thêm nhân viên'}).click();
  await page.getByLabel('Họ tên',{exact:true}).fill(name);
  await page.getByLabel('Điện thoại',{exact:true}).fill('0900550122');
  await page.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await page.getByLabel('Tìm nhân viên').fill('do hoi '+tag);
  await page.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
  await expect(page.getByText('NV000001',{exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:new RegExp('Xem hồ sơ '+name)}).click();
  const profile=page.getByRole('region',{name:'Hồ sơ '+name,exact:true});
  await expect(profile.getByRole('heading',{name,exact:true})).toBeVisible();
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

    page.once('dialog',dialog=>void dialog.accept());
    await profile.getByRole('button',{name:'Ngừng hoạt động',exact:true}).click();
    await expect(page.getByText('Không có nhân viên khớp bộ lọc.',{exact:true})).toBeVisible();
    expect((await staff.request.get(baseURL+'/api/v1/employees')).status()).toBe(401);
    await staff.clearCookies();
    await authenticate(login,username,generated);
    await expect(login.locator('#password')).toBeVisible();
    expect((await staff.cookies(baseURL)).some(cookie=>cookie.name==='mya_session')).toBe(false);
    await page.getByRole('combobox',{name:'Trạng thái',exact:true}).selectOption('inactive');
    await page.getByRole('button',{name:new RegExp('Xem hồ sơ '+name)}).click();
    page.once('dialog',dialog=>void dialog.accept());
    await profile.getByRole('button',{name:'Kích hoạt lại',exact:true}).click();
    await expect(page.getByText('Không có nhân viên khớp bộ lọc.',{exact:true})).toBeVisible();
    await page.getByRole('combobox',{name:'Trạng thái',exact:true}).selectOption('active');
    await page.getByRole('button',{name:new RegExp('Xem hồ sơ '+name)}).click();
    await expect(profile.getByText('Đang khóa',{exact:true})).toBeVisible();
  }finally{await staff.close().catch(()=>undefined);}
});
