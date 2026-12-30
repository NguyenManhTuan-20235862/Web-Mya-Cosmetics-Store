import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {dateBoxes} from './filter-date.js';
import {reportScreen} from './report-panel.js';

test('177.7 four report groups retain compatible filters, collapse sidebar and keep unsupported controls out',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 const customer='17700000-0000-4000-8000-000000000001',seller='17700000-0000-4000-8000-000000000002',supplier='17700000-0000-4000-8000-000000000003';
 const customerLabel='Khách mẫu 177',sellerLabel='NV mẫu 177',supplierLabel='NCC mẫu 177';
 const at=new Date().toISOString();
 const retained=new Map<string,object>();
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'17700000-0000-4000-8000-000000000004',displayName:'Admin mẫu 177',role:'ADMIN',permissions:[],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options*',r=>r.fulfill({json:{customers:[{id:customer,label:customerLabel}],sellers:[{id:seller,label:sellerLabel}],suppliers:[{id:supplier,label:supplierLabel}],creators:[],categories:[],truncated:false}}));
 await page.route('**/api/v1/reports/snapshots',r=>{
  const id=randomUUID(),filters=r.request().postDataJSON();
  const data={id,filters,asOf:at,expiresAt:at,page:1,pageSize:20,count:0,matched:0,totalVnd:'0',series:[],rows:[],top10:[],coverage:'POSTED_TEST',storeName:'Mẫu'};
  retained.set(id,data);return r.fulfill({status:201,json:data});
 });
 await page.route('**/api/v1/reports/snapshots/*',r=>{
  const id=new URL(r.request().url()).pathname.split('/').at(-1)!;
  return r.fulfill({json:retained.get(id)});
 });
 const {panel,result,send,section,refresh,view,customer:chooseCustomer,pick}=reportScreen(page);
 const filterButton=page.getByRole('button',{name:/^(Ẩn|Hiện) bộ lọc$/u});
 const closeOpen=async()=>{
  await filterButton.click();await expect(filterButton).toHaveAttribute('aria-expanded','false');await expect(panel).toBeHidden();
  await filterButton.click();await expect(panel).toBeVisible();
 };
 const gate=async()=>{
  for(const name of ['Kênh bán','Chi nhánh','Đối tác','Nhóm khách','Loại hàng','Phương thức thanh toán'])
   await expect(panel.getByText(name,{exact:true})).toHaveCount(0);
 };
 await send(()=>page.goto('/reports?report=BOOKING_GOODS'));
 await expect(dateBoxes(page,'Thời gian đặt hàng').first()).toContainText('Hôm nay');
 await gate();
 const sku=panel.getByRole('searchbox',{name:'Hàng hóa'});
 await send(()=>sku.fill('TEST177'));
 expect(await send(()=>chooseCustomer(customerLabel))).toMatchObject({report:'BOOKING_GOODS',customerId:customer,sku:'TEST177'});
 await closeOpen();await expect(sku).toHaveValue('TEST177');
 expect(await send(refresh)).toMatchObject({report:'BOOKING_GOODS',customerId:customer,sku:'TEST177'});
 await view('Biểu đồ');
 await expect(result.getByRole('button',{name:'Xuất file',exact:true})).toHaveCount(0);
 await view('Báo cáo');
 await expect(sku).toHaveValue('TEST177');

 // Mỗi nhóm là một trang riêng: sang trang khác bắt đầu với bộ lọc trống, đổi nội dung trong trang thì giữ.
 const mode=panel.getByLabel('Mối quan tâm');
 const c=await send(()=>section('Khách hàng'));expect(c).toMatchObject({report:'CUSTOMER_SALES'});
 for(const key of ['customerId','sku'])expect(c).not.toHaveProperty(key);
 await gate();
 expect(await send(()=>chooseCustomer(customerLabel))).toMatchObject({report:'CUSTOMER_SALES',customerId:customer});
 await closeOpen();
 expect(await send(()=>mode.selectOption('CUSTOMER_GOODS'))).toMatchObject({report:'CUSTOMER_GOODS',customerId:customer});
 expect(await send(()=>sku.fill('TEST177'))).toMatchObject({report:'CUSTOMER_GOODS',customerId:customer,sku:'TEST177'});
 const profit=await send(()=>mode.selectOption('CUSTOMER_PROFIT'));expect(profit).toMatchObject({report:'CUSTOMER_PROFIT',customerId:customer});expect(profit).not.toHaveProperty('sku');
 const s=await send(()=>section('Nhà cung cấp'));expect(s).toMatchObject({report:'SUPPLIER_PURCHASES'});expect(s).not.toHaveProperty('customerId');
 await gate();
 expect(await send(()=>pick('Nhà cung cấp',supplierLabel))).toMatchObject({report:'SUPPLIER_PURCHASES',supplierIds:[supplier]});
 await closeOpen();
 expect(await send(()=>mode.selectOption('SUPPLIER_GOODS'))).toMatchObject({report:'SUPPLIER_GOODS',supplierIds:[supplier]});
 const e=await send(()=>section('Nhân viên'));expect(e).toMatchObject({report:'EMPLOYEE_SALES'});expect(e).not.toHaveProperty('supplierIds');
 await gate();
 expect(await send(()=>pick('Nhân viên',sellerLabel))).toMatchObject({report:'EMPLOYEE_SALES',sellerIds:[seller]});
 await closeOpen();
 expect(await send(()=>mode.selectOption('EMPLOYEE_GOODS'))).toMatchObject({report:'EMPLOYEE_GOODS',sellerIds:[seller]});
 expect(await send(()=>mode.selectOption('EMPLOYEE_PROFIT'))).toMatchObject({report:'EMPLOYEE_PROFIT',sellerIds:[seller]});
});
