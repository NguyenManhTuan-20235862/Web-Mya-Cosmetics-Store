import { expect, test } from '@playwright/test';
const one='10000000-0000-4000-8000-000000000001',two='10000000-0000-4000-8000-000000000002';
const people={creators:[{id:one,name:'Người A',active:true},{id:two,name:'Người B',active:false}],receivers:[{id:one,name:'Người A',active:true},{id:two,name:'Người B',active:false}]};
const screens=[
  {path:'/warehouse/receipts',endpoint:'purchase-receipts/directory',second:'Đã nhập kho',state:'COMPLETED',receiver:'Người nhập',receipt:true},
  {path:'/warehouse/purchase-returns',endpoint:'purchase-returns',second:'Đã trả hàng',state:'RETURNED',receiver:'Người trả',receipt:false},
  {path:'/inventory/stocktakes',endpoint:'stocktakes',second:'Đã cân bằng',state:'BALANCED',receiver:null,receipt:false},
] as const;
for(const width of [390,768,1440])test('168.1 multi-status/person controls serialize repeated query parameters at '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.route('**/health/ready',route=>route.fulfill({json:{status:'ok'}}));
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake'],id:one,role:'ADMIN',displayName:'Admin mẫu',permissions:[]}}));
  await page.route('**/api/v1/*list-columns',route=>route.fulfill({json:{columns:['code','status']}}));
  await page.route('**/api/v1/stocktake-favorites',route=>route.fulfill({json:{ids:[]}}));
  for(const screen of screens){
    const queries:URLSearchParams[]=[];
    await page.route('**/api/v1/'+screen.endpoint+'?*',route=>{
      queries.push(new URL(route.request().url()).searchParams);
      return route.fulfill({json:{items:[],total:0,page:1,pageSize:20,hasMore:false,completedTotalMinor:'0',people,categories:[]}});
    });
    await page.goto(screen.path);
    const filter=page.locator('aside.work-filter');
    await expect(page.getByRole('button',{name:/^Bộ lọc/u})).toBeVisible();
    if(!await filter.isVisible())await page.getByRole('button',{name:/^Bộ lọc/u}).click();
    const status=filter.locator('details').filter({has:page.locator('summary').filter({hasText:/^Trạng thái/u})});
    await status.locator('summary').click();
    const draft=status.getByRole('checkbox',{name:'Phiếu tạm',exact:true}),second=status.getByRole('checkbox',{name:screen.second,exact:true});
    if(screen.receipt){
      await expect(draft).toBeChecked();await expect(second).toBeChecked();
    }else{
      await expect(draft).not.toBeChecked();await expect(second).not.toBeChecked();
      await draft.click();await expect(draft).toBeChecked();await second.click();await expect(second).toBeChecked();
    }
    const creators=filter.locator('details').filter({has:page.locator('summary').filter({hasText:/^Người tạo/u})});
    await creators.locator('summary').click();
    await creators.getByRole('checkbox',{name:'Người A',exact:true}).click();
      await expect.poll(()=>queries.at(-1)?.getAll('creatorId')).toContain(one);
      await expect(creators.getByRole('checkbox',{name:'Người A',exact:true})).toBeChecked();
    await creators.getByRole('checkbox',{name:'Người B (Ngừng hoạt động)',exact:true}).click();
      await expect.poll(()=>queries.at(-1)?.getAll('creatorId')).toContain(two);
      await expect(creators.getByRole('checkbox',{name:'Người B (Ngừng hoạt động)',exact:true})).toBeChecked();
    if(screen.receiver){
      const receivers=filter.locator('details').filter({has:page.locator('summary').filter({hasText:new RegExp('^'+screen.receiver,'u')})});
      await receivers.locator('summary').click();
      await receivers.getByRole('checkbox',{name:'Người A',exact:true}).click();
      await expect.poll(()=>queries.at(-1)?.getAll('receiverId')).toContain(one);
      await expect(receivers.getByRole('checkbox',{name:'Người A',exact:true})).toBeChecked();
      await receivers.getByRole('checkbox',{name:'Người B (Ngừng hoạt động)',exact:true}).click();
      await expect.poll(()=>queries.at(-1)?.getAll('receiverId')).toContain(two);
      await expect(receivers.getByRole('checkbox',{name:'Người B (Ngừng hoạt động)',exact:true})).toBeChecked();
      await expect.poll(()=>queries.at(-1)?.getAll('receiverId').sort()).toEqual([one,two]);
    }
    await expect.poll(()=>queries.at(-1)?.getAll('status').sort()).toEqual(['DRAFT',screen.state].sort());
    await expect.poll(()=>queries.at(-1)?.getAll('creatorId').sort()).toEqual([one,two]);
    await status.getByRole('button',{name:'Bỏ chọn trạng thái'}).click();
    await expect.poll(()=>queries.at(-1)?.getAll('status')).toEqual([]);
    expect(await page.locator('html').evaluate(node=>node.scrollWidth)).toBe(width);
  }
});
