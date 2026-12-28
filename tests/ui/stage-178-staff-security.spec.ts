import {expect,test,type Page} from '@playwright/test';
const adminId='a236489b-8088-4fd7-b7ae-5fb168c71de7',staffId='b236489b-8088-4fd7-b7ae-5fb168c71de7';
const staff={id:staffId,role:'STAFF',displayName:'Staff mẫu',active:true,isSelf:false,employee:null,username:'fixture',phone:null,email:null};
async function mockPopup(page:Page,purposes:string[]){
  // Only UI request/confirmation wiring is mocked. Native browser OTP/recovery is
  // separately tested by stage178-native-mfa.mts; this fixture does not fake security proof.
  await page.addInitScript(()=>{
    window.open=(()=>({closed:false,opener:null,location:{href:''},close(){this.closed=true;}})) as unknown as typeof window.open;
  });
  await page.route('**/api/v1/reauth',route=>{
    purposes.push(route.request().postDataJSON().purpose);
    return route.fulfill({json:{challengeToken:'fixture-grant',authorizationUrl:'http://127.0.0.1:58082/fixture'}});
  });
  await page.route('**/api/v1/reauth/status',route=>route.fulfill({json:{state:'VERIFIED'}}));
}
test('178.5 Admin MFA policy preserves syncPending and retries with fresh purpose-bound authorization',async({page})=>{
  let role='ADMIN',policy={required:false,version:1,syncPending:false},requests=0;
  const purposes:string[]=[];
  await page.route('**/api/v1/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/v1/session')return route.fulfill({json:{id:adminId,role,displayName:'Mẫu',permissions:[],enabledModules:['goods','sales','reports'],cashbookWorkspace:true}});
    if(path==='/api/v1/settings/period-lock')return route.fulfill({json:{enabled:false,lockDate:null,version:1}});
    if(path==='/api/v1/security/staff-mfa'){
      if(route.request().method()==='GET')return route.fulfill({json:policy});
      expect(route.request().headers()['x-mya-reauth']).toBe('fixture-grant');
      expect(route.request().postDataJSON()).toEqual({required:true,expectedVersion:policy.version});
      requests++;policy={required:true,version:policy.version+1,syncPending:requests===1};
      return route.fulfill(requests===1?{status:503,json:{detail:'Chưa đồng bộ Keycloak'}}:{json:policy});
    }
    return route.fulfill({status:404,json:{code:'NOT_FOUND'}});
  });
  await mockPopup(page,purposes);
  await page.goto('/settings/security');
  const area=page.getByRole('region',{name:'Xác thực hai lớp cho nhân viên'});
  await expect(area).toContainText('Đang tắt');
  const turnOn=area.getByRole('button',{name:'Bật bắt buộc hai lớp'}),ask=page.getByRole('dialog',{name:'Bật bắt buộc hai lớp?'});
  await turnOn.click();await expect(ask).toContainText('Mọi nhân viên đang đăng nhập sẽ bị đăng xuất');
  await page.keyboard.press('Escape');await expect(ask).toHaveCount(0);await expect(turnOn).toBeFocused();expect(purposes).toEqual([]);
  await turnOn.click();await ask.getByRole('button',{name:'Bật',exact:true}).click();
  await expect(area.getByRole('button',{name:'Thử lại'})).toBeVisible();
  await expect(area).toContainText('nhân viên tạm thời không đăng nhập được');
  await area.getByRole('button',{name:'Thử lại'}).click();
  await expect(area.getByRole('button',{name:'Tắt bắt buộc hai lớp'})).toBeVisible();
  expect(purposes).toEqual(['security:mfa','security:mfa']);expect(requests).toBe(2);
  role='STAFF';await page.reload();await expect(page).toHaveURL(/\/$/);await expect(area).toHaveCount(0);
});
test('178.6 Admin Staff detail sends distinct reset/logout grants and displays native status only on demand',async({page})=>{
  await page.setViewportSize({width:390,height:840});
  const purposes:string[]=[],actions:string[]=[];
  let enrolled=true;
  await page.route('**/api/v1/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/v1/session')return route.fulfill({json:{id:adminId,role:'ADMIN',displayName:'Mẫu',permissions:[],enabledModules:['goods','sales','reports']}});
    if(path==='/api/v1/user-list-columns')return route.fulfill({json:{columns:['displayName','username','role','status']}});
    if(path==='/api/v1/users')return route.fulfill({json:{items:[staff],total:1,page:1,pageSize:20}});
    if(path==='/api/v1/users/'+staffId)return route.fulfill({json:staff});
    if(path==='/api/v1/users/'+staffId+'/security')return route.fulfill({json:{otp:enrolled,recovery:enrolled,syncPending:null}});
    if(path.endsWith('/reset-mfa')||path.endsWith('/logout-everywhere')){
      expect(route.request().headers()['x-mya-reauth']).toBe('fixture-grant');
      actions.push(path.split('/').at(-1)!);if(path.endsWith('/reset-mfa'))enrolled=false;
      return route.fulfill({json:{synced:true}});
    }
    return route.fulfill({status:404,json:{code:'NOT_FOUND'}});
  });
  await mockPopup(page,purposes);
  await page.goto('/settings/users?account='+staffId);
  const dialog=page.getByRole('dialog',{name:'Chi tiết tài khoản'});
  await dialog.getByRole('button',{name:'Hai lớp và đăng xuất từ xa'}).click();
  await expect(dialog).toContainText(/Mã trên điện thoại\s*Đã đăng ký/u);
  const reset=dialog.getByRole('button',{name:'Đặt lại hai lớp'}),askReset=page.getByRole('dialog',{name:'Đặt lại hai lớp?'});
  // Phần mở ra không bị hàng nút bám đáy của hộp che trên điện thoại.
  const foot=await dialog.locator('.dialog-foot').boundingBox(),box=await reset.boundingBox();expect(box!.y+box!.height).toBeLessThanOrEqual(foot!.y);
  await reset.click();await askReset.getByRole('button',{name:'Quay lại'}).click();await expect(reset).toBeFocused();expect(actions).toEqual([]);
  await reset.click();await askReset.getByRole('button',{name:'Đặt lại',exact:true}).click();
  await expect(dialog).toContainText(/Mã trên điện thoại\s*Chưa đăng ký/u);
  await dialog.getByRole('button',{name:'Đăng xuất mọi nơi'}).click();
  await page.getByRole('dialog',{name:'Đăng xuất mọi nơi?'}).getByRole('button',{name:'Đăng xuất',exact:true}).click();
  await expect(dialog).toContainText('Đã đăng xuất nhân viên khỏi mọi thiết bị');
  expect(actions).toEqual(['reset-mfa','logout-everywhere']);
  expect(purposes).toEqual(['security:mfa-reset:'+staffId,'security:logout:'+staffId]);
});
test('178.4 Admin turns the export policy on only after a fresh password proof',async({page})=>{
  const purposes:string[]=[],grants:(string|undefined)[]=[];
  await page.route('**/api/v1/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/v1/session')return route.fulfill({json:{id:adminId,role:'ADMIN',displayName:'Mẫu',permissions:[],enabledModules:['goods','sales','reports']}});
    if(path==='/api/v1/settings/export-security'){
      if(route.request().method()==='GET')return route.fulfill({json:{enabled:false,version:1}});
      grants.push(route.request().headers()['x-mya-reauth']);
      return route.fulfill({json:{enabled:true,version:2}});
    }
    return route.fulfill({status:404,json:{code:'NOT_FOUND'}});
  });
  await mockPopup(page,purposes);
  await page.goto('/settings/security');
  const area=page.getByRole('region',{name:'Nhập lại mật khẩu khi xuất file'}),ask=page.getByRole('dialog',{name:'Bật nhập lại mật khẩu khi xuất file?'});
  await area.getByRole('button',{name:'Bật nhập lại mật khẩu'}).click();expect(purposes).toEqual([]);
  await ask.getByRole('button',{name:'Bật',exact:true}).click();
  await expect(area).toContainText('Đang bật');
  expect(purposes).toEqual(['security:export']);expect(grants).toEqual(['fixture-grant']);
});
