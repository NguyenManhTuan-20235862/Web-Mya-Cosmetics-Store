import { expect, test } from '@playwright/test';

const male = { id:'17000000-0000-4000-8000-000000000001',code:'KH1701',name:'Khách Nam mẫu',active:true,createdAt:'2026-12-19T08:00:00Z' };
const unknown = { ...male,id:'17000000-0000-4000-8000-000000000002',code:'KH1702',name:'Khách chưa khai' };

for (const width of [390,768,1440]) test('CUS-AC008/010 filter all and male, province/ward and reset at '+width, async ({page})=>{
  await page.setViewportSize({width,height:900});
  await page.route('**/api/v1/**',route=>route.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',route=>route.fulfill({json:{id:'customer170',role:'ADMIN',permissions:[],displayName:'Admin mẫu',enabledModules:['goods','stocktake']}}));
  const filters: Record<string,unknown>[]=[];
  await page.route('**/api/v1/customers/search',route=>{
    const body=route.request().postDataJSON();filters.push(body);
    const items=body.gender==='MALE'?[male]:body.wardCode==='00008'?[unknown]:[male,unknown];
    return route.fulfill({json:{page:body.page,pageSize:body.pageSize,total:items.length,items,creators:[]}});
  });
  await page.route('**/api/v1/customer-administrative-areas*',route=>{
    const province=new URL(route.request().url()).searchParams.get('provinceCode');
    const items=province==='01'?[{code:'00004',name:'Phường Ba Đình'},{code:'00008',name:'Phường Ngọc Hà'}]:
      province==='79'?[{code:'25747',name:'Phường Thủ Dầu Một'}]:[{code:'01',name:'Thành phố Hà Nội'},{code:'79',name:'Thành phố Hồ Chí Minh'}];
    return route.fulfill({json:{catalogVersion:'fixture',items}});
  });
  await page.goto('/customers');
  const panel=page.getByRole('complementary',{name:'Bộ lọc khách hàng'});
  if(width!==1440)await page.getByRole('button',{name:/^Bộ lọc/u}).click();
  const gender=(name:string)=>panel.getByRole('group',{name:'Giới tính'}).getByRole('button',{name,exact:true}),province=panel.getByLabel('Tỉnh/Thành phố');
  await expect(gender('Tất cả')).toHaveAttribute('aria-pressed','true');
  await expect(page.getByText(unknown.name,{exact:true})).toBeVisible();
  await gender('Nam').click();
  await expect.poll(()=>filters.at(-1)?.gender).toBe('MALE');
  await expect(page.getByText(unknown.name,{exact:true})).toHaveCount(0);
  await expect(page.getByRole('navigation',{name:'Phân trang khách hàng'})).toContainText('trong 1 khách hàng');
  await gender('Tất cả').click();await province.selectOption('01');
  await panel.getByLabel('Phường/Xã').selectOption('00008');
  await expect.poll(()=>filters.at(-1)).toMatchObject({provinceCode:'01',wardCode:'00008',page:1});
  await expect(page.getByText(unknown.name,{exact:true})).toBeVisible();
  expect(filters.at(-1)).not.toHaveProperty('gender');
  // Province change clears old ward; never ship mismatched codes.
  await province.selectOption('79');await expect(panel.getByLabel('Phường/Xã')).toHaveValue('');
  await expect.poll(()=>filters.at(-1)?.provinceCode).toBe('79');expect(filters.at(-1)).not.toHaveProperty('wardCode');
  await panel.getByRole('button',{name:'Xóa bộ lọc'}).click();
  await expect.poll(()=>filters.at(-1)?.provinceCode).toBeUndefined();
  await expect(gender('Tất cả')).toHaveAttribute('aria-pressed','true');await expect(province).toHaveValue('');
  await expect(page.getByText(unknown.name,{exact:true})).toBeVisible();
  expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(width);
});

test('CUS-AC008/010 hides sensitive filters and area lookup without grants', async ({page})=>{
  await page.route('**/api/v1/session',async route=>{
    await new Promise(resolve=>setTimeout(resolve,400));
    return route.fulfill({json:{id:'customer170-basic',role:'STAFF',permissions:['customer.view'],displayName:'Staff mẫu',enabledModules:['goods','stocktake']}});
  });
  await page.route('**/api/v1/customers/search',route=>route.fulfill({json:{page:1,pageSize:20,total:1,items:[male],creators:[]}}));
  let areas=0;
  await page.route('**/api/v1/customer-administrative-areas*',route=>{areas++;return route.fulfill({status:403,json:{}});});
  await page.goto('/customers');
  const panel=page.getByRole('complementary',{name:'Bộ lọc khách hàng'});
  // Wait for the page itself: checking the panel while the session loads would close it on desktop.
  const toggle=page.getByRole('button',{name:/^(Ẩn|Hiện) bộ lọc$/u});
  await expect(toggle).toBeVisible();
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await expect(panel.getByRole('group',{name:'Trạng thái'})).toBeVisible();
  await expect(panel.getByRole('group',{name:'Giới tính'})).toHaveCount(0);
  await expect(panel.getByLabel('Tỉnh/Thành phố')).toHaveCount(0);
  expect(areas).toBe(0);
});

test('FR-AC-CUS-05 failed required-field toggle remains unchanged then successful retry persists',async({page})=>{
  await page.route('**/api/v1/session',route=>route.fulfill({json:{id:'customer-settings170',role:'ADMIN',permissions:[],displayName:'Admin mẫu',enabledModules:['goods','stocktake']}}));
  let required:string[]=[];let version=1;let attempts=0;
  await page.route('**/api/v1/settings/customers',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{required,version}});
    attempts++;
    expect(route.request().postDataJSON()).toEqual({required:['primaryPhone'],expectedVersion:version});
    if(attempts===1)return route.fulfill({status:503,json:{detail:'Mẫu lỗi lưu'}});
    required=['primaryPhone'];version++;
    return route.fulfill({json:{required,version}});
  });
  await page.goto('/settings/customers');
  const phone=page.getByRole('checkbox',{name:'Điện thoại chính'});
  await expect(phone).not.toBeChecked();
  await phone.click();
  await expect(page.getByRole('alert')).toContainText('Mẫu lỗi lưu');
  await expect(phone).not.toBeChecked();
  await phone.click();
  await expect(page.getByRole('status')).toContainText('Đã lưu thiết lập');
  await expect(phone).toBeChecked();
  await page.reload();await expect(phone).toBeChecked();
  const name=page.getByRole('checkbox',{name:'Tên khách hàng'});
  await expect(name).toBeChecked();await expect(name).toBeDisabled();
  await expect(page.getByText(/Hạn mức công nợ/u)).toHaveCount(0);
});
