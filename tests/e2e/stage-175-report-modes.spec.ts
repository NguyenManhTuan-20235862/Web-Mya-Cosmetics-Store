import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
const session=process.env.MYA_RETURN_E2E_SESSION;
test.skip(!session,'Requires the isolated sales return/report browser fixture');
test('175: real Admin six new report modes, sale discount, seller alias, goods profit, as-of and movement export',async({page,context,baseURL})=>{
 await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);await page.setViewportSize({width:1440,height:900});
 const api=async(path:string,data?:object)=>{
  const r=data===undefined?await page.request.get(baseURL+'/api/v1'+path):await page.request.post(baseURL+'/api/v1'+path,{headers:{origin:baseURL!},data});
  expect(r.ok(),await r.text()).toBe(true);return r.json();
 };
 const unit=await api('/units',{name:'Chai 175 e2e'}),category=await api('/catalog-settings/categories',{name:'Nhóm 175 e2e'});
 const sku='REPORT175-E2E';
 const p=await api('/products',{sku,name:'Hàng mẫu 175 e2e',baseUnitId:unit.id,categoryId:category.id,salePriceVnd:10000});
 const supplier=await api('/suppliers',{requestId:randomUUID(),name:'NCC mẫu 175'});
 const draft=await api('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier.id,lines:[{productId:p.id,unitId:unit.id,quantity:5,unitPriceMinor:'1000'}]});
 const receipt=await api('/purchase-receipts/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()});
 const seller=await api('/employees',{requestId:randomUUID(),code:'NV-REPORT175',displayName:'Người bán mẫu 175 e2e'});
 const pos=await api('/pos/options'),warehouseId=pos.warehouseId??pos.warehouse?.id??pos.warehouses?.[0]?.id;
 const inv=await api('/pos/checkout',{requestId:randomUUID(),warehouseId,sellerId:seller.id,expectedTotalVnd:'17000',cashTenderVnd:'17000',bankVnd:'0',confirmed:true,documentDiscount:{kind:'AMOUNT',value:'1000'},lines:[{productId:p.id,unitId:unit.id,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'10000',discount:{kind:'AMOUNT',value:'2000'}}]});
 const result=page.getByRole('region',{name:'Kết quả báo cáo'}),filters=page.getByRole('complementary',{name:'Kỳ báo cáo'}),select=filters.getByLabel('Nội dung');
 const built=async(action:()=>Promise<unknown>)=>{
  const [r]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/v1/reports/snapshots')&&r.request().method()==='POST'),action()]);
  expect(r.status(),await r.text()).toBe(201);const data=await r.json();
  await expect(result.locator('.report-meta')).toBeVisible();await expect(result.getByRole('button',{name:'Bảng',exact:true})).toHaveAttribute('aria-pressed','true');return data;
 };
 await built(()=>page.goto('/reports?report=SALES_DISCOUNTS'));
 await filters.getByText('Người bán',{exact:true}).click();
 await filters.getByRole('checkbox',{name:'Người bán mẫu 175 e2e',exact:true}).check();
 const disc=await built(()=>filters.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click());
 expect(disc.totalVnd).toBe('3000');expect(disc.rows[0].id).toBe(inv.id);expect(disc.rows[0].values).toEqual(['20000','2000','1000','17000','15.00']);
 await expect(result.getByRole('columnheader',{name:'Tổng giảm giá (VND)'})).toBeVisible();
 const employees=await built(()=>select.selectOption('SALES_EMPLOYEES'));
 const other=await api('/reports/snapshots',{...employees.filters,report:'EMPLOYEE_SALES'});expect(other.rows).toEqual(employees.rows);expect(other.totalVnd).toBe('17000');
 // Deep link with pre-set SKU filter from goods sales before switching to inventory reports.
 await built(()=>page.goto('/reports?report=GOODS_PROFIT'));
 await filters.getByLabel('Mã SKU (không bắt buộc)').fill(sku);
 const profit=await built(()=>filters.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click());
 expect(profit.totalVnd).toBe('17000');expect(profit.projection.stats).toContainEqual({label:'Lợi nhuận gộp (VND)',value:'15000.000000'});
 await expect(result.getByRole('rowheader',{name:sku})).toBeVisible();
 const value=await built(()=>select.selectOption('GOODS_STOCK_VALUE'));expect(Number(value.totalVnd)).toBe(3000);
 await expect(result.getByRole('rowheader',{name:sku})).toBeVisible();
 const moved=await built(()=>select.selectOption('GOODS_STOCK_MOVEMENT'));expect(moved.totalVnd).toBeNull();expect(moved.count).toBe(1);
 const detail=await built(()=>select.selectOption('GOODS_STOCK_DETAIL'));expect(detail.totalVnd).toBeNull();expect(detail.count).toBe(2);
 await expect(result.getByRole('rowheader',{name:receipt.code})).toBeVisible();
 await expect(result.getByRole('link',{name:receipt.code})).toHaveAttribute('href','/warehouse/receipts?receipt='+receipt.id);
 for(const format of ['csv','xlsx','pdf','print']){
  const r=await page.request.post(baseURL+'/api/v1/reports/snapshots/'+detail.id+'/export',{headers:{origin:baseURL!},data:{format}});
  expect(r.status(),await r.text()).toBe(200);const bytes=await r.body();
  if(format==='csv'){expect(bytes.toString()).toContain(sku);expect(bytes.toString()).toContain(receipt.code);}else expect(bytes.subarray(0,format==='xlsx'?2:4).toString()).toBe(format==='xlsx'?'PK':'%PDF');
 }
 for(const width of [768,390]){await page.setViewportSize({width,height:900});await expect(result).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);}
});
