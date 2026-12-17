import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { testPng } from '../product-image-fixture.js';

test('HH12 displays the first saved SKU photo in the live catalog',async({page,baseURL})=>{
  const session=process.env.MYA_HH12_E2E_SESSION;
  const origin=new URL(baseURL!).origin;
  test.skip(!session || origin!=='http://localhost:5177','Run against the isolated HH12 test service');
  await page.context().addCookies([{name:'mya_session',value:session!,url:origin}]);
  const tag=randomUUID().slice(0,8);
  const requests=page.request;
  const headers={origin};
  const unit=await requests.post('/api/v1/units',{headers,data:{name:'Chai ảnh '+tag}});
  const cat=await requests.post('/api/v1/catalog-settings/categories',{headers,data:{name:'Nhóm ảnh '+tag}});
  expect(unit.status()).toBe(201);
  expect(cat.status()).toBe(201);
  const ids:string[]=[];
  for(let i=0;i<2;i++){
    const response=await requests.post('/api/v1/product-image-uploads',{
      headers:{origin,'content-type':'application/octet-stream'},data:testPng(i),
    });
    expect(response.status()).toBe(201);
    ids.push((await response.json()).id);
  }
  const sample={categoryId:(await cat.json()).id,baseUnitId:(await unit.json()).id};
  const title='Son có ảnh '+tag;
  const created=await requests.post('/api/v1/products',{headers,data:{...sample,name:title,imageIds:ids}});
  const blank=await requests.post('/api/v1/products',{headers,data:{...sample,name:'Son không ảnh '+tag}});
  expect(created.status()).toBe(201);
  expect(blank.status()).toBe(201);
  await page.goto('/products?q='+tag);
  await expect(page.getByRole('button',{name:title,exact:true})).toBeVisible();
  await expect(page.getByRole('columnheader',{name:'Hình ảnh',exact:true})).toHaveCount(0);
  const open=page.getByRole('button',{name:'Hiển thị cột'});
  await open.click();
  const dialog=page.getByRole('dialog',{name:'Hiển thị cột'});
  await dialog.getByRole('checkbox',{name:'Hình ảnh',exact:true}).check();
  await dialog.getByRole('button',{name:'Lưu cấu hình'}).click();
  const photo=page.getByRole('img',{name:'Ảnh '+title,exact:true});
  await expect(photo).toHaveAttribute('src','/api/v1/product-images/'+ids[0]);
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(()=>photo.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(1);
  await expect(page.getByText('Chưa có ảnh',{exact:true})).toHaveCount(1);
  const id=(await created.json()).id;
  const changed=await requests.patch('/api/v1/products/'+id,{headers,data:{imageIds:[ids[1],ids[0]]}});
  expect(changed.status()).toBe(200);
  await page.reload();
  await expect(photo).toHaveAttribute('src','/api/v1/product-images/'+ids[1]);
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(()=>photo.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(1);
});
