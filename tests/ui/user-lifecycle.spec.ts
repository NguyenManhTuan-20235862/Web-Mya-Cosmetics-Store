import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const owner = {enabledModules:['goods','stocktake'], id: randomUUID(), role: 'ADMIN', displayName: 'Chủ shop', isSelf: true, active: true, employee: null };
const person = { id: randomUUID(), displayName: 'Hồng', active: true, version: 1 };
const staff = {enabledModules:['goods','stocktake'], id: randomUUID(), role: 'STAFF', displayName: person.displayName, isSelf: false, active: true,
  employee: person, username: 'hong01', phone: null, email: null };

async function setup(page: Page) {
  const account = structuredClone(staff);
  await page.route('**/api/v1/session', route => route.fulfill({ json: { ...owner, permissions: [] } }));
  await page.route('**/api/v1/user-list-columns', route => route.fulfill({json:{columns:['displayName','username','phone','role','status']}}));
  await page.route('**/api/v1/users?*', route => route.fulfill({
    json: { items: [owner, account], page: 1, pageSize: 20, total: 2, hasMore: false },
  }));
  await page.route('**/api/v1/users/available-employees', route => route.fulfill({ json: [person] }));
  await page.route('**/api/v1/users/' + owner.id, route => route.fulfill({ json: owner }));
  await page.route('**/api/v1/users/' + account.id, route => {
    if (route.request().method() === 'PATCH') {
      if (route.request().postDataJSON().expectedVersion !== account.employee.version) {
        return route.fulfill({status:409,json:{code:'EMPLOYEE_VERSION_CONFLICT',detail:'Hồ sơ đã thay đổi.'}});
      }
      account.employee.version++;
      account.displayName = route.request().postDataJSON().displayName;
      account.employee.displayName = account.displayName;
    }
    return route.fulfill({ json: account });
  });
  await page.goto('/settings/users');
  return account;
}

test('Staff creation checks confirmation and keeps credentials out of the URL', async ({ page }) => {
  await setup(page);
  let attempts = 0;
  const temporary = randomUUID();
  await page.route('**/api/v1/users', route => {
    const input = route.request().postDataJSON();
    expect(Object.keys(input).sort()).toEqual(['employeeId', 'password', 'username']);
    expect(input.employeeId).toBe(person.id);
    expect(input.password === temporary).toBe(true);
    return ++attempts === 1
      ? route.fulfill({ status: 503, json: { detail: 'Chưa kết nối Keycloak.' } })
      : route.fulfill({ status: 201, json: staff });
  });
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Nhân viên', exact: true }).selectOption(person.id);
  await dialog.getByLabel('Tên đăng nhập').fill('hong01');
  await dialog.getByLabel('Mật khẩu tạm').fill(temporary);
  await dialog.getByLabel('Nhập lại mật khẩu').fill(randomUUID());
  await dialog.getByRole('button', { name: 'Hiện mật khẩu' }).click();
  await expect(dialog.getByLabel('Mật khẩu tạm')).toHaveAttribute('type', 'text');
  const save = dialog.getByRole('button', { name: 'Lưu' });
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText('Hai mật khẩu không khớp.');
  expect(attempts).toBe(0);
  await dialog.getByLabel('Nhập lại mật khẩu').fill(temporary);
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText('Chưa kết nối Keycloak.');
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(attempts).toBe(2);
  expect(page.url().includes(temporary)).toBe(false);
});

test('owner is protected, staff can be edited, reset, deactivated and restored', async ({ page }) => {
  const account = await setup(page);
  await page.route('**/api/v1/users/' + staff.id + '/status', route => {
    account.active = route.request().postDataJSON().active;
    return route.fulfill({ json: account });
  });
  let reset = false;
  await page.route('**/api/v1/users/' + staff.id + '/reset-password', route => {
    reset = true;
    return route.fulfill({ json: account });
  });
  await page.getByRole('link', { name: owner.displayName }).click();
  const details = page.getByRole('dialog', { name: 'Chi tiết tài khoản' });
  await expect(details.getByText(owner.displayName, { exact: false })).toBeVisible();
  await expect(details.getByRole('button', { name: /Ngừng|Đặt lại|Sửa/ })).toHaveCount(0);
  await details.getByRole('button', { name: 'Đóng chi tiết' }).click();
  await page.getByRole('link', { name: staff.displayName, exact: true }).click();
  await details.getByRole('button', { name: 'Sửa thông tin' }).click();
  await page.getByLabel('Tên hiển thị', { exact: true }).fill('Hồng Mai');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(details.getByText('Hồng Mai', { exact: true })).toHaveCount(2);
  await details.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await expect(page.getByLabel('Mật khẩu tạm')).toHaveValue('');
  const temporary = randomUUID();
  await page.getByLabel('Mật khẩu tạm').fill(temporary);
  await page.getByLabel('Nhập lại mật khẩu').fill(temporary);
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByLabel('Mật khẩu tạm')).toHaveCount(0);
  expect(reset).toBe(true);
  for (const name of ['Ngừng hoạt động', 'Kích hoạt lại']) {
    await details.getByRole('button', { name }).click();
    await page.getByRole('button', { name: 'Xác nhận' }).click();
    await expect(details.getByRole('button', { name })).toHaveCount(0);
  }
  await expect(details.getByRole('button', { name: 'Ngừng hoạt động' })).toBeVisible();
});

test('Sửa tài khoản giữ phiên bản lúc mở khi hồ sơ được cập nhật ở màn khác',async({page,context})=>{
  const account=await setup(page);
  await page.getByRole('link',{name:staff.displayName,exact:true}).click();
  await page.getByRole('button',{name:'Sửa thông tin'}).click();
  const name=page.getByLabel('Tên hiển thị',{exact:true});
  await name.fill('Tên trong form cũ');
  account.employee.version++;
  account.employee.displayName=account.displayName='Tên vừa cập nhật';
  const refreshed=page.waitForResponse('**/api/v1/users/'+staff.id);
  await context.setOffline(true);
  await context.setOffline(false);
  await refreshed;
  await page.getByRole('button',{name:'Lưu'}).click();
  await expect(page.getByRole('alert')).toHaveText('Hồ sơ đã thay đổi.');
  expect(account.displayName).toBe('Tên vừa cập nhật');
  await page.getByRole('button',{name:'Bỏ qua'}).click();
  await page.getByRole('button',{name:'Sửa thông tin'}).click();
  await expect(name).toHaveValue('Tên vừa cập nhật');
});

test('Thử lại khóa đăng nhập không gửi lệnh ngừng hồ sơ nhân viên',async({page})=>{
  const row={...person,code:'NV000001',status:'ACTIVE',account:{enabledModules:['goods','stocktake'],
    id:staff.id,active:false,disablePending:true,role:'STAFF',username:staff.username,resetPending:false,
  }};
  await page.route('**/api/v1/session',r=>r.fulfill({json:{...owner,permissions:[]}}));
  await page.route('**/api/v1/employee-list-columns',r=>r.fulfill({json:{columns:['displayName','status']}}));
  await page.route('**/api/v1/employees?*',r=>r.fulfill({json:{items:[row],total:1,page:1,pageSize:20,hasMore:false}}));
  await page.route('**/api/v1/employees/'+person.id,r=>r.fulfill({json:row}));
  const writes:string[]=[];
  page.on('request',request=>{if(request.method()==='POST')writes.push(new URL(request.url()).pathname);});
  await page.route('**/api/v1/users/'+staff.id+'/status',r=>{
    expect(r.request().postDataJSON()).toEqual({active:false,retryDisableOnly:true});
    row.account.disablePending=false;
    return r.fulfill({json:{...staff,active:false}});
  });
  await page.goto('/employees');
  await page.getByRole('button',{name:/Xem hồ sơ Hồng/}).click();
  await page.getByRole('button',{name:'Thử lại đồng bộ khóa đăng nhập'}).click();
  await expect(page.getByRole('button',{name:'Ngừng hoạt động',exact:true})).toBeVisible();
  expect(writes).toEqual(['/api/v1/users/'+staff.id+'/status']);
});
