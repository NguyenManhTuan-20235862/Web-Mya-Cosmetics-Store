import { expect, test } from '@playwright/test';
const one='10000000-0000-4000-8000-000000000001',two='10000000-0000-4000-8000-000000000002';
const people={creators:[{id:one,name:'Người A',active:true},{id:two,name:'Người B',active:false}],receivers:[{id:one,name:'Người A',active:true},{id:two,name:'Người B',active:false}]};
const screens=[
  {path:'/warehouse/receipts',endpoint:'purchase-receipts/directory',second:'Đã nhập hàng',state:'COMPLETED',receiver:'Người nhập',receipt:true},
  {path:'/warehouse/purchase-returns',endpoint:'purchase-returns',second:'Đã trả hàng',state:'RETURNED',receiver:'Người trả',receipt:false},
  {path:'/inventory/stocktakes',endpoint:'stocktakes',second:'Đã cân bằng kho',state:'BALANCED',receiver:null,receipt:false},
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
    await expect(page.getByRole('heading',{level:1})).toBeVisible();
    if(!await filter.isVisible())await page.getByRole('button',{name:/^Bộ lọc/u}).click();
    const group=async(label:string)=>{
      await filter.getByRole('button',{name:new RegExp('^'+label+' ')}).click();
      return page.getByRole('dialog',{name:label,exact:true});
    };
    // Nhãn trạng thái là ô chọn trực tiếp ở một số màn, là hộp chọn ở màn khác.
    const status=filter.getByRole('group',{name:'Trạng thái',exact:true});
    const draft=status.getByRole('checkbox',{name:'Phiếu tạm',exact:true}),second=status.getByRole('checkbox',{name:screen.second,exact:true});
    for(const box of [draft,second])if(!await box.isChecked())await box.click();
    await expect(draft).toBeChecked();await expect(second).toBeChecked();
    for(const [label,key] of [['Người tạo','creatorId'],...(screen.receiver?[[screen.receiver,'receiverId']]:[])] as [string,string][]){
      const dialog=await group(label);
      await dialog.getByRole('checkbox',{name:'Người A',exact:true}).check();
      await dialog.getByRole('checkbox',{name:'Người B (Ngừng hoạt động)',exact:true}).check();
      await dialog.getByRole('button',{name:'Áp dụng',exact:true}).click();
      await expect.poll(()=>queries.at(-1)?.getAll(key).sort()).toEqual([one,two]);
    }
    await expect.poll(()=>queries.at(-1)?.getAll('status').sort()).toEqual(['DRAFT',screen.state].sort());
    await expect.poll(()=>queries.at(-1)?.getAll('creatorId').sort()).toEqual([one,two]);
    expect(await page.locator('html').evaluate(node=>node.scrollWidth)).toBe(width);
  }
});
