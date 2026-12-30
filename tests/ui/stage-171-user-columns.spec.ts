import { expect, test } from '@playwright/test';

const id='a0000000-0000-4000-8000-000000000001';
const defaults=['displayName','username','phone','role','status'];
const row={id,displayName:'Chủ shop mẫu',role:'ADMIN',isSelf:true,active:true,username:'trial-admin',phone:null,
  email:'trial@example.invalid',birthDate:'1998-08-25',address:'Địa chỉ mẫu',region:null,ward:null,notes:'Ghi chú mẫu',employee:null};

for(const width of [390,768,1440])test(`171.6 BE-30: choose and persist account columns, prevent empty and preserve detail access at ${width}`,async({page})=>{
  await page.setViewportSize({width,height:920});
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods'],id,role:'ADMIN',displayName:row.displayName,permissions:[]}}));
  await page.route('**/api/v1/users?*',r=>r.fulfill({json:{items:[row],total:1,page:1,pageSize:20,hasMore:false}}));
  await page.route('**/api/v1/users/'+id,r=>r.fulfill({json:row}));
  let stored=[...defaults],writes=0;
  await page.route('**/api/v1/user-list-columns',r=>{
    if(r.request().method()==='PUT'){
      const payload=r.request().postDataJSON().columns as string[]|null;
      expect(payload===null||payload.length>0).toBe(true);
      stored=payload??[...defaults];writes++;
    }
    return r.fulfill({json:{columns:stored}});
  });
  await page.goto('/settings/users');
  const table=page.locator('.user-table');
  await expect(table.getByRole('link',{name:row.displayName})).toBeVisible();
  await page.getByRole('button',{name:'Cấu hình cột'}).click();
  const dialog=page.getByRole('dialog',{name:'Cấu hình cột tài khoản'});
  for(const label of ['Tên hiển thị','Tên đăng nhập','Điện thoại','Vai trò'])await dialog.getByRole('checkbox',{name:label,exact:true}).uncheck();
  // Cột cuối cùng bị khóa nên không thể bỏ hết.
  const last=dialog.getByRole('checkbox',{name:'Trạng thái',exact:true});
  await expect(last).toBeDisabled();
  for(const label of ['Email','Sinh nhật','Địa chỉ','Khu vực','Phường/Xã','Ghi chú'])await dialog.getByRole('checkbox',{name:label,exact:true}).check();
  await last.uncheck();
  await dialog.getByRole('button',{name:'Lưu cột'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(table.getByRole('link',{name:'Chi tiết tài khoản '+row.displayName})).toHaveText(row.email);
  await expect(table.getByText('25/08/1998')).toBeVisible();
  await expect(table.getByText('Địa chỉ mẫu')).toBeVisible();
  await expect(table.getByText('Ghi chú mẫu')).toBeVisible();
  await expect(table.getByText('—',{exact:true})).toHaveCount(2);
  await expect(table.getByText('Tôi',{exact:true})).toBeVisible();
  await page.reload();
  await expect(table.getByRole('link',{name:'Chi tiết tài khoản '+row.displayName})).toHaveText(row.email);
  await table.getByRole('link',{name:'Chi tiết tài khoản '+row.displayName}).click();
  await expect(page.getByRole('dialog',{name:'Chi tiết tài khoản'})).toBeVisible();
  await page.getByRole('button',{name:'Đóng chi tiết'}).click();
  await page.getByRole('button',{name:'Cấu hình cột'}).click();
  await dialog.getByRole('button',{name:'Khôi phục mặc định'}).click();
  await expect(table.getByRole('link',{name:row.displayName})).toBeVisible();
  expect(writes).toBe(2);
  expect(await page.locator('html').evaluate(element=>element.scrollWidth)).toBe(width);
});
