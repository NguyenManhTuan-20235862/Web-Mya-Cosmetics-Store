import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect,test } from '@playwright/test';

test('HH40 downloads XLSX and CSV across pages using only saved catalog columns',async({page,baseURL},testInfo)=>{
  const session=process.env.MYA_HH40_E2E_SESSION;
  const origin=new URL(baseURL!).origin;
  test.skip(!session||origin!=='http://localhost:5177','Run against the isolated HH40 test service');
  await page.context().addCookies([{name:'mya_session',value:session!,url:origin}]);
  const tag='HH40-'+randomUUID().slice(0,8).toUpperCase();
  const headers={origin};
  const post=(url:string,data:object)=>page.request.post(url,{headers,data});
  const unit=await post('/api/v1/units',{name:'Chai '+tag});
  const category=await post('/api/v1/catalog-settings/categories',{name:'Nhóm '+tag});
  expect(unit.status()).toBe(201);expect(category.status()).toBe(201);
  const common={categoryId:(await category.json()).id,baseUnitId:(await unit.json()).id};
  for(let i=0;i<11;i++){
    const created=await post('/api/v1/products',{
      ...common,sku:tag+'-'+i,name:i===0?'=3+4 '+tag:tag+' '+i,barcode:i===0?'000079':null,salePriceVnd:i*100,
    });
    expect(created.status()).toBe(201);
  }
  const prefs=await page.request.put('/api/v1/product-list-columns',{headers,data:{columns:['sku','name','barcode','salePrice','createdAt']}});
  expect(prefs.status()).toBe(200);
  await page.setViewportSize({width:420,height:880});
  await page.goto('/products?q='+tag+'&pageSize=10&page=2');
  const trigger=page.getByRole('button',{name:'Xuất file',exact:true});
  const dialog=page.getByRole('dialog',{name:'Xuất danh sách hàng hóa'});
  await trigger.click();
  const first=page.waitForEvent('download');
  await dialog.getByRole('button',{name:'Tải xuống',exact:true}).click();
  const excel=await first;
  expect(excel.suggestedFilename()).toMatch(/^HangHoa_TongQuan_\d{8}-\d{4}\.xlsx$/u);
  const book=testInfo.outputPath('HangHoa-test.xlsx');
  await excel.saveAs(book);
  expect((await readFile(book)).readUInt32LE(0)).toBe(0x04034b50);
  await expect(dialog).toHaveCount(0);
  await trigger.click();
  await dialog.getByLabel('Định dạng',{exact:true}).selectOption('csv');
  const next=page.waitForEvent('download');
  await dialog.getByRole('button',{name:'Tải xuống',exact:true}).click();
  const csv=await next;
  expect(csv.suggestedFilename()).toMatch(/^HangHoa_TongQuan_\d{8}-\d{4}\.csv$/u);
  const csvPath=testInfo.outputPath('HangHoa-test.csv');
  await csv.saveAs(csvPath);
  const text=await readFile(csvPath,'utf8');
  expect(text).toContain('\ufeff"Mã hàng","Tên hàng","Mã vạch","Giá bán","Thời gian tạo"\r\n');
  expect(text.trimEnd().split('\r\n')).toHaveLength(12);
  expect(text).toContain('"'+tag+'-0","\'=3+4 '+tag+'","000079",0,');
  expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBe(420);
});
