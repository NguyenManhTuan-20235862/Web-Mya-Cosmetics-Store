import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';

test('HH38 confirms one SKU or the group, rejects a stale preview and permits receiving',async({page,baseURL})=>{
 const session=process.env.MYA_HH38_E2E_SESSION;
 const origin=new URL(baseURL!).origin;
 test.skip(!session||origin!=='http://localhost:5177','Run against the isolated HH38 test service');
 await page.context().addCookies([{name:'mya_session',value:session!,url:origin}]);
 const tag=randomUUID().slice(0,8).toUpperCase();
 const headers={origin};
 const post=(url:string,data:object)=>page.request.post(url,{headers,data});
 const unit=await post('/api/v1/units',{name:'Chai '+tag});
 const category=await post('/api/v1/catalog-settings/categories',{name:'Nhóm '+tag});
 const attr=await post('/api/v1/product-attributes',{name:'Màu '+tag});
 expect(unit.status()).toBe(201);expect(category.status()).toBe(201);expect(attr.status()).toBe(201);
 const groupName='Son '+tag;
 const [red,pink]=['DO','HONG'].map(suffix=>'HH38-'+tag+'-'+suffix);
 const g=await post('/api/v1/product-groups',{name:groupName,categoryId:(await category.json()).id,
  attributes:[{attributeId:(await attr.json()).id,values:['Đỏ','Hồng']}],
  variants:[{sku:red,values:['Đỏ'],baseUnitId:(await unit.json()).id,salePriceVnd:10000},
    {sku:pink,values:['Hồng'],baseUnitId:(await unit.json()).id,salePriceVnd:20000}],
 });
 expect(g.status()).toBe(201);
 const endpoint='/api/v1/product-catalog?q='+tag;
 const live=(await (await page.request.get(endpoint)).json()).items[0];
 const first=live.skus.find((row:{sku:string})=>row.sku===red);
 const second=live.skus.find((row:{sku:string})=>row.sku===pink);
 await page.goto('/products?q='+tag);
 await page.getByRole('button',{name:groupName+' — Đỏ',exact:true}).click();
 const details=page.getByRole('region',{name:'Chi tiết '+red,exact:true});
 await details.getByRole('button',{name:'Thao tác khác',exact:true}).click();
 await details.getByRole('button',{name:'Ngừng kinh doanh',exact:true}).click();
 const one=page.getByRole('dialog',{name:'Ngừng kinh doanh?'});
 await expect(one.getByRole('listitem')).toHaveCount(1);
 await one.getByRole('button',{name:'Bỏ qua',exact:true}).click();
 expect((await (await page.request.get(endpoint)).json()).totalSkus).toBe(2);

 const groupMenu=page.getByRole('button',{name:'Thao tác khác với nhóm '+groupName,exact:true});
 await groupMenu.click();
 await page.getByRole('button',{name:'Ngừng kinh doanh cả nhóm',exact:true}).click();
 const whole=page.getByRole('dialog',{name:'Ngừng kinh doanh cả nhóm?'});
 await expect(whole.getByRole('listitem')).toHaveCount(2);
 const renamed=await page.request.patch('/api/v1/products/'+second.id,{headers,data:{name:'Son Hồng '+tag}});
 expect(renamed.status()).toBe(200);
 await whole.getByRole('button',{name:'Xác nhận',exact:true}).click();
 await expect(whole.getByRole('alert')).toContainText('đã thay đổi');
 expect((await (await page.request.get(endpoint)).json()).totalSkus).toBe(2);
 await whole.getByRole('button',{name:'Tải lại danh sách',exact:true}).click();
 await expect(whole.getByText('Son Hồng '+tag,{exact:false})).toBeVisible();
 await whole.getByRole('button',{name:'Xác nhận',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'Đã ngừng kinh doanh 2 SKU.'})).toBeVisible();
 await expect(page.getByText('Không tìm thấy hàng phù hợp.',{exact:true})).toBeVisible();

 await page.goto('/warehouse/receipts/legacy');
 await page.getByRole('textbox',{name:'Nhà cung cấp'}).fill('NCC thử HH38');
 await page.getByLabel('Hàng hóa 1').selectOption(first.id);
 await expect(page.getByRole('status').filter({hasText:'SKU đã ngừng kinh doanh nhưng vẫn được nhập hàng.'})).toBeVisible();
 const drafted=page.waitForResponse(r=>r.url().endsWith('/api/v1/purchase-receipts')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Lưu tạm',exact:true}).click();
 expect((await drafted).status()).toBe(201);
 await page.goto('/products?q='+tag+'&businessStatus=inactive');
 await groupMenu.click();
 await page.getByRole('button',{name:'Kinh doanh trở lại cả nhóm',exact:true}).click();
 const again=page.getByRole('dialog',{name:'Kinh doanh trở lại cả nhóm?'});
 await expect(again.getByRole('listitem')).toHaveCount(2);
 await again.getByRole('button',{name:'Xác nhận',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'Đã mở bán lại 2 SKU.'})).toBeVisible();
 expect((await (await page.request.get(endpoint)).json()).totalSkus).toBe(2);
});
