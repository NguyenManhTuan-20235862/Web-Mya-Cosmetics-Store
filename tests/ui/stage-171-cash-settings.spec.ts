import { expect, test } from '@playwright/test';

for(const width of [390,768,1440]) test(`171.6 FE-33 searchable bank and explicit deactivation at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  const account={id:'bank',name:'Quỹ thử',kind:'BANK',warehouseId:null,active:true,version:1,bankCode:'ACB',bankNumber:'0012345',holder:'Người mẫu',note:'Ghi chú mẫu',isDefault:true};
  let fail=true;const writes:Record<string,unknown>[]=[];
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'admin',displayName:'Admin',role:'ADMIN',permissions:[],cashbookWorkspace:true}}));
  await page.route('**/api/v1/cashbook/accounts',r=>r.fulfill({json:{accounts:[account],warehouses:[],banks:['ACB','BIDV','VCB']}}));
  await page.route('**/api/v1/cashbook/accounts/bank',r=>{
    writes.push(r.request().postDataJSON());
    if(fail)return r.fulfill({status:409,json:{detail:'Quỹ còn số dư theo sổ.'}});
    Object.assign(account,{...r.request().postDataJSON(),version:account.version+1});
    return r.fulfill({json:{id:account.id,version:account.version}});
  });
  await page.goto('/settings/cashbook');
  const list=page.getByRole('region',{name:'Danh sách quỹ'});
  await expect(list.getByRole('row').filter({hasText:'0012345'})).toContainText('Người mẫu');
  await expect(list.getByRole('row').filter({hasText:'0012345'})).toContainText('Ghi chú mẫu');
  await expect(page.getByRole('button',{name:'Tài khoản ngân hàng 1'})).toBeVisible();
  expect(await page.locator('html').evaluate(e=>e.scrollWidth)).toBe(width);
  const edit=page.getByRole('button',{name:'Chỉnh sửa Quỹ thử'});
  await edit.click();
  const editor=page.getByRole('dialog',{name:'Sửa quỹ'});
  const bank=editor.getByRole('combobox',{name:'Ngân hàng',exact:true});
  const search=editor.getByRole('searchbox',{name:'Tìm ngân hàng'});
  for(const text of ['vc','Vietcombank','ngoai thuong']){
    await search.fill(text);
    await expect(bank.locator('option')).toHaveText(['Chọn ngân hàng','ACB – Á Châu','VCB – Vietcombank (Ngoại thương)']);
    await expect(editor.getByText('Không tìm thấy ngân hàng phù hợp.')).toHaveCount(0);
  }
  await search.press('Enter');
  await expect(editor).toBeVisible();await expect(editor.getByRole('button',{name:'Lưu quỹ'})).toBeEnabled();
  await expect(bank).toHaveValue('ACB');
  await editor.getByRole('searchbox',{name:'Tìm ngân hàng'}).fill('missing');
  await expect(editor.getByText('Không tìm thấy ngân hàng phù hợp.')).toBeVisible();
  await expect(bank).toHaveValue('ACB');
  await editor.getByLabel('Ghi chú').fill('Ghi chú còn giữ');
  await editor.getByLabel('Đang hoạt động',{exact:true}).uncheck();
  await editor.getByRole('button',{name:'Lưu quỹ'}).click();
  const confirm=page.getByRole('dialog',{name:'Ngừng hoạt động tài khoản?'});
  await expect(confirm).toBeVisible();expect(writes).toHaveLength(0);
  await page.keyboard.press('Escape');
  await expect(editor).toBeVisible();await expect(confirm).toHaveCount(0);expect(writes).toHaveLength(0);
  await expect(editor.getByRole('button',{name:'Lưu quỹ'})).toBeFocused();
  await expect(editor.getByLabel('Ghi chú')).toHaveValue('Ghi chú còn giữ');
  await editor.getByRole('button',{name:'Lưu quỹ'}).click();
  await confirm.getByRole('button',{name:'Xác nhận ngừng hoạt động'}).click();
  await expect(editor.getByRole('alert')).toHaveText('Quỹ còn số dư theo sổ.');
  expect(writes).toHaveLength(1);
  await expect(editor.getByLabel('Ghi chú')).toHaveValue('Ghi chú còn giữ');
  fail=false;
  await editor.getByRole('button',{name:'Lưu quỹ'}).click();
  await confirm.getByRole('button',{name:'Xác nhận ngừng hoạt động'}).click();
  await expect(list.getByText('Ngừng hoạt động',{exact:true})).toBeVisible();
  expect(writes).toHaveLength(2);
  expect(writes[1]).toMatchObject({active:false,isDefault:false,bankNumber:'0012345',bankCode:'ACB',holder:'Người mẫu',note:'Ghi chú còn giữ',requestId:writes[0]!.requestId});
  await expect(editor).toHaveCount(0);
});
