import {expect,test} from '@playwright/test';
test('Admin audit navigates live list, opens one detail, filters and preserves column preference',async({page})=>{
 const id='a0000000-0000-4000-8000-000000000001';
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake'],id,role:'ADMIN',displayName:'Admin',permissions:[]}}));
 let columns=['actor','feature','time','detail'];
 await page.route('**/api/v1/settings/audit/columns',r=>{if(r.request().method()==='PATCH')columns=r.request().postDataJSON().columns;return r.fulfill({json:{columns}});});
 const calls:string[]=[];
 await page.route('**/api/v1/settings/audit?*',r=>{calls.push(r.request().url());return r.fulfill({json:{items:[{id,actorId:id,actor:'Admin',actorSnapshot:true,feature:'product',action:'product.update',at:'2026-12-22T17:00:00Z',entityId:id,ipAddress:'198.51.100.17',details:{before:{price:'1000'},after:{price:'2000'}}},{id:id.replace(/1$/,'2'),actorId:id,actor:'Staff',actorSnapshot:true,feature:'product',action:'product.create',at:'2026-12-22T16:00:00Z',entityId:id,ipAddress:null,details:{code:'SP001'}}],total:2,page:1,pageSize:20,actors:[{id,name:'Admin',active:true}],actions:[{action:'product.update',feature:'product'}]}});});
 await page.goto('/settings/audit');await expect(page.getByRole('heading',{name:'Lịch sử thao tác'})).toBeVisible();
 await page.getByRole('button',{name:'Admin',exact:true}).click();await expect(page.getByText('1000 → 2000')).toBeVisible();
 await expect(page.getByText('Mã bản ghi: '+id)).toBeVisible();
 await expect(page.getByRole('cell',{name:'Sửa hàng hóa',exact:true})).toBeVisible();await expect(page.getByRole('cell',{name:id,exact:true})).toHaveCount(0);
 await expect(page.getByText(/snapshot/u)).toHaveCount(0);
 await page.getByRole('button',{name:'Staff',exact:true}).click();await expect(page.getByText('1000 → 2000')).toHaveCount(0);
 await page.getByRole('button',{name:'Lọc',exact:true}).click();await page.getByLabel('Tìm kiếm').fill('SP001');await page.getByRole('button',{name:'Áp dụng'}).click();
 await expect.poll(()=>calls.at(-1)).toContain('q=SP001');
 await page.locator('summary').filter({hasText:/^Nhân viên$/u}).click();await page.getByRole('checkbox',{name:'Admin',exact:true}).check();await page.getByRole('button',{name:'Áp dụng'}).click();
 await expect.poll(()=>new URL(calls.at(-1)!).searchParams.getAll('actor')).toEqual([id]);
 await page.getByText('Tùy chỉnh cột',{exact:true}).click();await page.getByRole('checkbox',{name:'Thao tác'}).click();await expect.poll(()=>columns).toContain('action');await expect(page.getByRole('checkbox',{name:'Thao tác'})).toBeChecked();
 await page.getByRole('checkbox',{name:'Địa chỉ IP'}).click();await expect.poll(()=>columns).toContain('ip');
 await expect(page.getByRole('cell',{name:'198.51.100.17',exact:true})).toBeVisible();
 await expect(page.getByRole('cell',{name:'Chưa ghi nhận',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/Xuất/})).toHaveCount(0);
});
test('Staff cannot navigate the audit screen',async({page})=>{
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake'],id:'staff',role:'STAFF',displayName:'Staff',permissions:['product.view']}}));
 await page.goto('/settings/audit');await expect(page.getByRole('heading',{name:'Lịch sử thao tác'})).toHaveCount(0);
});
