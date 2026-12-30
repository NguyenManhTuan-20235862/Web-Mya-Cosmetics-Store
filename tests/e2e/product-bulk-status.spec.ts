import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';

test('HH39 changes only selected SKUs and reports unchanged rows',async({page,baseURL})=>{
  const session=process.env.MYA_HH39_E2E_SESSION;
  const origin=new URL(baseURL!).origin;
  test.skip(!session||origin!=='http://localhost:5177','Run against the isolated HH39 test service');
  await page.context().addCookies([{name:'mya_session',value:session!,url:origin}]);
  const tag=randomUUID().slice(0,8).toUpperCase();
  const headers={origin};
  const post=(url:string,data:object)=>page.request.post(url,{headers,data});
  const unit=await post('/api/v1/units',{name:'Chai '+tag});
  const category=await post('/api/v1/catalog-settings/categories',{name:'Nhóm '+tag});
  expect(unit.status()).toBe(201);expect(category.status()).toBe(201);
  const rows=[];
  for(const letter of ['A','B','C']){
    const sku='HH39-'+tag+'-'+letter;
    const r=await post('/api/v1/products',{sku,name:sku,categoryId:(await category.json()).id,baseUnitId:(await unit.json()).id});
    expect(r.status()).toBe(201);
    rows.push(await r.json() as {id:string;sku:string});
  }
  const [a,b,c]=rows;
  const target='/api/v1/product-business-status/sku/'+b!.id;
  const before=await page.request.get(target,{params:{active:false}});
  expect(before.status()).toBe(200);
  expect((await page.request.patch(target,{headers,data:{active:false,confirmed:true,version:(await before.json()).version}})).status()).toBe(200);
  await page.setViewportSize({width:420,height:880});
  await page.goto('/products?q='+tag+'&businessStatus=all');
  const action=page.getByRole('button',{name:'Ngừng kinh doanh các SKU đã chọn',exact:true});
  await expect(action).toHaveCount(0);
  await page.getByRole('checkbox',{name:'Chọn '+a!.sku,exact:true}).check();
  await page.getByRole('checkbox',{name:'Chọn '+b!.sku,exact:true}).check();
  await expect(action).toBeVisible();
  await action.click();
  const dialog=page.getByRole('dialog',{name:'Ngừng kinh doanh các SKU đã chọn',exact:true});
  await expect(dialog.getByText('Sẽ đổi 1 SKU · Bỏ qua 1 SKU đã đúng trạng thái')).toBeVisible();
  await expect(dialog.getByRole('listitem')).toHaveCount(2);
  await expect(dialog.getByText(c!.sku,{exact:true})).toHaveCount(0);
  await dialog.getByRole('button',{name:'Bỏ qua',exact:true}).click();
  const catalog=async()=> (await (await page.request.get('/api/v1/product-catalog',{params:{q:tag,businessStatus:'all'}})).json())
    .items.flatMap((group:{skus:{id:string;active?:boolean}[]})=>group.skus);
  expect((await catalog()).find((row:{id:string})=>row.id===a!.id)?.active).not.toBe(false);
  await action.click();
  await dialog.getByRole('button',{name:'Xác nhận',exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ngừng kinh doanh 1 SKU. Bỏ qua 1 SKU đã đúng trạng thái.'})).toBeVisible();
  expect(await catalog()).toContainEqual(expect.objectContaining({id:a!.id,active:false}));
  expect((await catalog()).find((row:{id:string})=>row.id===c!.id)?.active).not.toBe(false);
  await expect(action).toHaveCount(0);
  expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBe(420);
});
