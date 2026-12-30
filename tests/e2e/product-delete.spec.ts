import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';

test('HH37 blocks a SKU from a draft and deletes only a typed, eligible SKU',async({page,baseURL})=>{
  const session=process.env.MYA_HH37_E2E_SESSION;
  const origin=new URL(baseURL!).origin;
  test.skip(!session||origin!=='http://localhost:5177','Run against the isolated HH37 test service');
  await page.context().addCookies([{name:'mya_session',value:session!,url:origin}]);
  const tag='HH37-'+randomUUID().slice(0,8).toUpperCase();
  const headers={origin};
  const post=(path:string,data:object)=>page.request.post(path,{headers,data});
  const unit=await post('/api/v1/units',{name:'Chai '+tag});
  const category=await post('/api/v1/catalog-settings/categories',{name:'Nhóm '+tag});
  expect(unit.status()).toBe(201);expect(category.status()).toBe(201);
  const common={categoryId:(await category.json()).id,baseUnitId:(await unit.json()).id};
  const used=await post('/api/v1/products',{...common,sku:tag+'-D',name:'SKU có nháp '+tag});
  const clean=await post('/api/v1/products',{...common,sku:tag+'-A',name:'SKU tạo nhầm '+tag});
  expect(used.status()).toBe(201);expect(clean.status()).toBe(201);
  const saved=await post('/api/v1/purchase-receipts',{supplier:'NCC '+tag,lines:[{
    productId:(await used.json()).id,quantity:1,unitPriceMinor:'100',
  }]});
  expect(saved.status()).toBe(201);
  await page.setViewportSize({width:420,height:880});
  await page.goto('/products?q='+tag);
  await page.getByRole('button',{name:'SKU có nháp '+tag,exact:true}).click();
  const protectedDetail=page.getByRole('region',{name:'Chi tiết '+tag+'-D',exact:true});
  await expect(protectedDetail.getByRole('button',{name:'Xóa SKU',exact:true})).toBeDisabled();
  await expect(protectedDetail.getByText('SKU đã có trên chứng từ, kể cả phiếu nháp hoặc đã hủy.')).toBeVisible();

  await page.getByRole('button',{name:'SKU tạo nhầm '+tag,exact:true}).click();
  const eligible=page.getByRole('region',{name:'Chi tiết '+tag+'-A',exact:true});
  const button=eligible.getByRole('button',{name:'Xóa SKU',exact:true});
  await button.click();
  const dialog=page.getByRole('dialog',{name:'Xóa vĩnh viễn SKU?',exact:true});
  const confirm=dialog.getByRole('button',{name:'Xóa vĩnh viễn',exact:true});
  await dialog.getByRole('textbox',{name:'Nhập lại mã SKU',exact:true}).fill(tag+'-D');
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('button',{name:'Bỏ qua',exact:true}).click();
  await expect(page.getByRole('button',{name:'SKU tạo nhầm '+tag,exact:true})).toBeVisible();
  await button.click();
  await dialog.getByRole('textbox',{name:'Nhập lại mã SKU',exact:true}).fill(tag+'-A');
  const request=page.waitForResponse(r=>r.request().method()==='DELETE'&&r.url().includes('/api/v1/products/'));
  await confirm.click();
  expect((await request).status()).toBe(204);
  await expect(page.getByRole('status').filter({hasText:'Đã xóa SKU '+tag+'-A.'})).toBeVisible();
  await expect(page.getByRole('button',{name:'SKU tạo nhầm '+tag,exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'SKU có nháp '+tag,exact:true})).toBeVisible();
  expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBe(420);
});
