import {expect,test} from '@playwright/test';
const id='10000000-0000-4000-8000-000000000001',parent='10000000-0000-4000-8000-000000000002',child='10000000-0000-4000-8000-000000000003';
const item={id,sku:'ST168-01',name:'Hàng thử',active:true,unitId:id,unit:'Cái',onHand:10,version:1};
const item2={...item,id:child,sku:'ST168-02',name:'Hàng chưa có vốn',onHand:0,version:0};
for(const width of [390,768,1440])test('168.3 group lookup, recent counts, provisional valuation and staff redaction at '+width,async({page})=>{
  test.setTimeout(90000); // Two authenticated UI sessions, multiple search/count operations.
  await page.setViewportSize({width,height:900});
  let admin=true;
  const searches:URLSearchParams[]=[];
  await page.route('**/health/ready',route=>route.fulfill({json:{status:'ok'}}));
  await page.route('**/api/v1/stocktake-list-columns',route=>route.fulfill({json:{columns:['code','status']}}));
  await page.route('**/api/v1/stocktake-favorites',route=>route.fulfill({json:{ids:[]}}));
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake'],id:admin?id:child,role:admin?'ADMIN':'STAFF',displayName:'Mẫu',permissions:admin?[]:['stocktake.view','stocktake.create']}}));
  await page.route('**/api/v1/stocktakes?*',route=>route.fulfill({json:{items:[],total:0,page:1,pageSize:10,hasMore:false,people:{creators:[]},categories:[{id:parent,name:'Nhóm gốc',parentId:null},{id:child,name:'Nhóm con',parentId:parent}]}}));
  await page.route('**/api/v1/stocktake-products?*',route=>{
    searches.push(new URL(route.request().url()).searchParams);
    return route.fulfill({json:admin?[{...item,unitCost:'100000.250000',salePriceVnd:'150000'},{...item2,unitCost:null,salePriceVnd:'250000'}]:[item,item2]});
  });
  for(const role of ['ADMIN','STAFF']){
    admin=role==='ADMIN';
    await page.goto('/inventory/stocktakes?new=1');
    const group=page.getByLabel('Nhóm hàng tìm SKU',{exact:true});
    await expect(group).toBeEnabled();
    await group.selectOption(parent);
    await page.getByRole('button',{name:'Tìm SKU',exact:true}).click();
    await expect.poll(()=>searches.at(-1)?.get('categoryId')).toBe(parent);
    const results=page.getByRole('list',{name:'Kết quả tìm SKU'});
    await expect(results.getByRole('button',{name:/ST168-01/u})).toBeVisible();
    if(admin)await expect(results.getByText(/Giá bán: 150.000/u)).toBeVisible();
    else await expect(results.getByText(/Giá bán:/u)).toHaveCount(0);
    await results.getByRole('button',{name:/ST168-01/u}).click();
    await page.getByRole('spinbutton',{name:'Thực tế ST168-01'}).fill('12');
    const recent=page.locator('details').filter({has:page.locator('summary').filter({hasText:'Kiểm gần đây'})});
    await expect(recent.getByText(/ST168-01.*12/u)).toBeVisible();
    await recent.locator('summary').click();await expect(recent.getByText(/ST168-01.*12/u)).toBeHidden();
    await recent.locator('summary').click();await expect(recent.getByText(/ST168-01.*12/u)).toBeVisible();
    if(admin)await expect(page.locator('dl.work-totals div').filter({has:page.getByText('Giá trị lệch tạm tính',{exact:true})}).locator('dd')).toContainText('200.001');
    else await expect(page.getByText('Giá trị lệch tạm tính',{exact:true})).toHaveCount(0);
    await page.getByRole('button',{name:'Tìm SKU',exact:true}).click();
    await results.getByRole('button',{name:/ST168-02/u}).click();
    await page.getByRole('spinbutton',{name:'Thực tế ST168-02'}).fill('1');
    if(admin){
      await expect(page.getByText(/Chưa có giá vốn/u)).toBeVisible();
      await expect(page.locator('dl.work-totals div').filter({has:page.getByText('Giá trị lệch tạm tính',{exact:true})}).locator('dd')).toHaveText('—');
    }else await expect(page.getByText(/Chưa có giá vốn/u)).toHaveCount(0);
    expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBe(width);
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('link',{name:'Quay lại'}).click();
  }
});

test('168 review: large groups load further pages and moved stock is not reported as missing cost',async({page})=>{
  const row=(n:number)=>({...item,id:'20000000-0000-4000-8000-'+String(n).padStart(12,'0'),sku:'ST168-P'+String(n).padStart(2,'0')});
  await page.route('**/health/ready',route=>route.fulfill({json:{status:'ok'}}));
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake'],id,role:'ADMIN',displayName:'Mẫu',permissions:[]}}));
  await page.route('**/api/v1/stocktake-list-columns',route=>route.fulfill({json:{columns:['code','status']}}));
  await page.route('**/api/v1/stocktake-favorites',route=>route.fulfill({json:{ids:[]}}));
  await page.route('**/api/v1/stocktakes?*',route=>route.fulfill({json:{items:[],total:0,page:1,pageSize:10,hasMore:false,people:{creators:[]},categories:[{id:parent,name:'Nhóm lớn',parentId:null}]}}));
  await page.route('**/api/v1/stocktake-products?*',route=>{
    const first=new URL(route.request().url()).searchParams.get('page')==='1';
    return route.fulfill({json:Array.from({length:first?30:15},(_,i)=>row(i+(first?0:30)))});
  });
  await page.goto('/inventory/stocktakes?new=1');
  await page.getByLabel('Nhóm hàng tìm SKU',{exact:true}).selectOption(parent);
  await page.getByRole('button',{name:'Tìm SKU',exact:true}).click();
  const results=page.getByRole('list',{name:'Kết quả tìm SKU'});
  await expect(results.getByRole('listitem')).toHaveCount(30);
  await page.getByRole('button',{name:/^Xem thêm/u}).click();
  await expect(results.getByRole('listitem')).toHaveCount(45);
  await expect(page.getByRole('button',{name:/^Xem thêm/u})).toHaveCount(0);

  const line={...item,productId:id,currentSku:null,actual:12,difference:2,unitCost:null};
  await page.route('**/api/v1/stocktakes/'+id,route=>route.fulfill({json:{id,code:'KK000168',status:'DRAFT',note:'',creator:'Mẫu',creatorId:id,createdAt:'2026-12-25T03:00:00.000Z',version:1,
    lines:[{...line,basisChanged:true},{...line,id:child,productId:child,sku:'ST168-02',basisChanged:false}],estimateValueVnd:null}}));
  await page.goto('/inventory/stocktakes?draft='+id);
  const moved=page.getByRole('row').filter({has:page.getByRole('rowheader',{name:'ST168-01',exact:true})});
  await expect(moved).toContainText('cần đối chiếu lại');await expect(moved).not.toContainText('Chưa có giá vốn');
  await expect(page.getByRole('row').filter({has:page.getByRole('rowheader',{name:'ST168-02',exact:true})})).toContainText('Chưa có giá vốn');
});
