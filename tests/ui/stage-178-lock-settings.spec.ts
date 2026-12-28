import {expect,test} from '@playwright/test';
for(const width of [390,1440])test('178.2 Admin saved lock state survives failed save and Staff cannot open settings '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 let role='ADMIN',failed=false,requests=0;let settings={enabled:false,lockDate:null as string|null,version:1};
 await page.route('**/api/v1/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/v1/session')return route.fulfill({json:{id:'fixture-178',role,displayName:'Admin fixture',permissions:[],enabledModules:['goods','sales','reports'],cashbookWorkspace:true,stocktakeWorkspace:true}});
  if(path==='/api/v1/settings/period-lock'){
   if(route.request().method()==='GET')return route.fulfill({json:settings});
   requests++;if(failed)return route.fulfill({status:409,json:{detail:'Thiết lập đã thay đổi.'}});
   const body=route.request().postDataJSON();settings={enabled:body.enabled,lockDate:body.lockDate,version:settings.version+1};return route.fulfill({json:settings});
  }
  return route.fulfill({status:404,json:{code:'NOT_FOUND'}});
 });
 await page.goto('/settings/security');await expect(page.getByRole('heading',{name:'Khóa sổ và bảo mật'})).toBeVisible();
 const enabled=page.getByLabel('Bật khóa sổ'),date=page.getByLabel('Ngày khóa'),save=page.getByRole('button',{name:'Lưu khóa sổ'});
 await expect(enabled).not.toBeChecked();await enabled.check();await date.fill('2026-12-01');await save.click();
 const ask=page.getByRole('dialog',{name:'Khóa chứng từ trước ngày 01/12/2026?'});await expect(ask).toBeVisible();
 await page.keyboard.press('Escape');await expect(ask).toHaveCount(0);await expect(save).toBeFocused();expect(requests).toBe(0);
 await save.click();await ask.getByRole('button',{name:'Khóa sổ'}).click();
 await expect.poll(()=>settings.enabled).toBe(true);await expect(page.getByText('Cấu hình đã lưu: Khóa chứng từ trước ngày 01/12/2026')).toBeVisible();
 failed=true;await date.fill('2026-12-02');await save.click();await page.getByRole('dialog').getByRole('button',{name:'Khóa sổ'}).click();
 await expect(page.getByRole('alert').filter({hasText:'Thiết lập đã thay đổi.'})).toBeVisible();await expect(date).toHaveValue('2026-12-01');expect(requests).toBe(2);
 await enabled.uncheck();await page.getByLabel('Lý do').fill('Sửa chứng từ cũ');await save.click();
 const off=page.getByRole('dialog',{name:'Tắt khóa sổ?'});await expect(off).toContainText('có thể làm thay đổi số liệu đã chốt');
 await off.getByRole('button',{name:'Quay lại'}).click();expect(requests).toBe(2);
 role='STAFF';await page.reload();await expect(page).toHaveURL(/\/$/);await expect(page.getByRole('heading',{name:'Khóa sổ và bảo mật'})).toHaveCount(0);
});
