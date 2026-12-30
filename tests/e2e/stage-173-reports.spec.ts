import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {dateBoxes} from '../ui/filter-date.js';
import {reportScreen} from '../ui/report-panel.js';
const session=process.env.MYA_RETURN_E2E_SESSION;
test.skip(!session,'Requires the isolated sales return/report browser fixture');

test('173.1–173.6: four admin reports share viewer, every mode, Top 10 and exported snapshot on real API/PG',async({page,context,baseURL})=>{
 await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
 await page.setViewportSize({width:1440,height:900});
 const api=async(path:string,data?:object)=>{
   const r=data===undefined?await page.request.get(baseURL+'/api/v1'+path):await page.request.post(baseURL+'/api/v1'+path,{headers:{origin:baseURL!},data});
   expect(r.ok(),await r.text()).toBe(true);return r.json();
 };
 const [unit,otherUnit,category]=await Promise.all([api('/units',{name:'Chai 173'}),api('/units',{name:'Hộp 173'}),api('/catalog-settings/categories',{name:'Nhóm 173'})]);
 const [p,q]=await Promise.all([api('/products',{sku:'REPORT173-C',name:'Chai mẫu 173',baseUnitId:unit.id,categoryId:category.id,salePriceVnd:10000}),
   api('/products',{sku:'REPORT173-H',name:'Hộp mẫu 173',baseUnitId:otherUnit.id,categoryId:category.id,salePriceVnd:20000})]);
 const supplier=await api('/suppliers',{requestId:randomUUID(),name:'NCC mẫu 173'});
 const receipt=await api('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier.id,lines:[
   {productId:p.id,unitId:unit.id,quantity:5,unitPriceMinor:'4000'},{productId:q.id,unitId:otherUnit.id,quantity:5,unitPriceMinor:'8000'}]});
 await api('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
 const customer=await api('/customers',{requestId:randomUUID(),name:'Khách mẫu 173',primaryPhone:'0901730003'});
 const seller=await api('/employees',{requestId:randomUUID(),code:'NV-REPORT173',displayName:'Nhân viên mẫu 173'});
 await api('/bookings',{requestId:randomUUID(),customerId:customer.id,sellerId:seller.id,lines:[{productId:p.id,unitId:unit.id,quantity:2},{productId:q.id,unitId:otherUnit.id,quantity:1}],documentDiscount:{kind:'AMOUNT',value:'1000'}});
 const pos=await api('/pos/options');
 const warehouseId=pos.warehouseId??pos.warehouse?.id??pos.warehouses?.[0]?.id;
 expect(warehouseId).toBeTruthy();
 await api('/pos/checkout',{requestId:randomUUID(),warehouseId,customerId:customer.id,sellerId:seller.id,expectedTotalVnd:'30000',cashTenderVnd:'30000',bankVnd:'0',confirmed:true,
   lines:[{productId:p.id,unitId:unit.id,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'},{productId:q.id,unitId:otherUnit.id,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'20000'}]});
 const report=reportScreen(page),{panel,result}=report;
 const built=async(action:()=>Promise<unknown>)=>(await report.built(action)).data;
 await built(()=>page.goto('/reports/daily'));
 await built(()=>report.section('Đặt hàng'));
 await expect(dateBoxes(page,'Thời gian đặt hàng').first()).toContainText('Hôm nay');
 await expect(page.getByRole('group',{name:'Thời gian giao hàng',exact:true})).toBeVisible();
 const booking=await built(()=>report.customer(customer.name,customer.code));
 expect(booking.totalVnd).toBe('40000');
 await expect(result.getByRole('rowheader',{name:'REPORT173-C'})).toBeVisible();
 await report.view('Biểu đồ');
 const qty=result.getByRole('region',{name:'Top 10 số lượng'});
 await expect(qty.getByRole('heading',{name:'Chai 173'})).toBeVisible();
 await expect(qty.getByRole('heading',{name:'Hộp 173'})).toBeVisible();
 await qty.getByRole('button',{name:/REPORT173-C.*2 Chai 173/}).focus();
 await expect(qty.locator('[aria-live=polite]').filter({hasText:'2 Chai 173'})).toHaveCount(1);
 await report.view('Báo cáo');
 // Đổi nhóm báo cáo thì bộ lọc về mặc định, chọn lại khách.
 await built(()=>report.section('Khách hàng'));
 const customerSales=await built(()=>report.customer(customer.name,customer.code));
 expect(customerSales.totalVnd).toBe('30000');
 await expect(result.getByRole('link',{name:customer.code})).toHaveAttribute('href','/customers?id='+customer.id);
 const select=panel.getByLabel('Mối quan tâm');
 const profit=await built(()=>select.selectOption('CUSTOMER_PROFIT'));
 expect(profit.totalVnd).toBe('30000');
 expect(profit.top10[0].amountVnd).toBe('18000.000000');
 await report.view('Biểu đồ');
 await expect(result.getByRole('heading',{name:/^Top 10 khách hàng mang lại lợi nhuận cao nhất/})).toBeVisible();
 await expect(result.getByRole('button',{name:/Khách mẫu 173: 18\.000/})).toBeVisible();
 await report.view('Báo cáo');
 await expect(report.total.first()).toContainText('18.000');
 const debt=await built(()=>select.selectOption('CUSTOMER_DEBT'));
 expect(debt.totalVnd).toBe('0');
 expect((await built(()=>select.selectOption('CUSTOMER_GOODS'))).totalVnd).toBe('30000');
 const supplierSnapshot=await built(()=>report.section('Nhà cung cấp'));
 expect(supplierSnapshot.rows.some((x:{label:string;amountVnd:string})=>x.label==='NCC mẫu 173'&&x.amountVnd==='60000')).toBe(true);
 await expect(result.getByRole('link',{name:supplier.code})).toHaveAttribute('href','/purchase/suppliers?profile='+supplier.id);
 await built(()=>select.selectOption('SUPPLIER_DEBT'));
 expect((await built(()=>select.selectOption('SUPPLIER_GOODS'))).rows.some((x:{code:string;amountVnd:string})=>x.code==='REPORT173-H'&&x.amountVnd==='40000')).toBe(true);
 await built(()=>report.section('Nhân viên'));
 await expect(result.getByRole('link',{name:'NV-REPORT173'})).toHaveAttribute('href','/employees?id='+seller.id);
 await built(()=>select.selectOption('EMPLOYEE_PROFIT'));
 const employeeGoods=await built(()=>select.selectOption('EMPLOYEE_GOODS'));
 expect(employeeGoods.rows.some((x:{code:string;amountVnd:string})=>x.code==='REPORT173-C'&&x.amountVnd==='10000')).toBe(true);
 // Current retained snapshot, all file types use the same report and value.
 await result.getByRole('button',{name:'Xuất file'}).click();
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Xuất CSV'}).click()]);
 const path=await download.path();expect(path).toBeTruthy();expect(await readFile(path!,'utf8')).toContain('REPORT173-C');
 const csv=await page.request.post(baseURL+'/api/v1/reports/snapshots/'+employeeGoods.id+'/export',{headers:{origin:baseURL!},data:{format:'csv'}});
 expect(csv.ok(),await csv.text()).toBe(true);expect(await csv.text()).toContain('REPORT173-C');expect(await csv.text()).toContain('10000');
 for(const format of ['xlsx','pdf','print']){
   const r=await page.request.post(baseURL+'/api/v1/reports/snapshots/'+employeeGoods.id+'/export',{headers:{origin:baseURL!},data:{format}});
   expect(r.status(),await r.text()).toBe(200);
   const bytes=await r.body();expect(bytes.subarray(0,format==='xlsx'?2:4).toString()).toBe(format==='xlsx'?'PK':'%PDF');
 }
 for(const width of [768,390]){
   await page.setViewportSize({width,height:900});
   await expect(report.sheet).toBeVisible();
   const widthResult=await page.evaluate(()=>({page:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
   expect(widthResult.scroll).toBeLessThanOrEqual(widthResult.page+1);
 }
});
