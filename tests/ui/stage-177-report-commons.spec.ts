import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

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
 const result=page.getByRole('region',{name:'Kết quả báo cáo'}),panel=page.getByRole('complementary',{name:'Kỳ báo cáo'});
 const nav=page.getByRole('group',{name:'Loại báo cáo'}),filterButton=page.getByRole('button',{name:/^Bộ lọc(\s*\d+)?$/u});
 const send=async(action:()=>Promise<unknown>)=>{
  const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/v1/reports/snapshots')&&r.request().method()==='POST'),action()]);
  expect(response.status()).toBe(201);const data=await response.json();
  await expect(result.getByRole('button',{name:'Bảng',exact:true})).toHaveAttribute('aria-pressed','true');
  return data.filters;
 };
 const refresh=()=>panel.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
 const closeOpen=async()=>{
  await filterButton.click();await expect(filterButton).toHaveAttribute('aria-expanded','false');await expect(panel).toBeHidden();
  await filterButton.click();await expect(panel).toBeVisible();
 };
 const gate=async()=>{
  for(const name of ['Kênh bán','Chi nhánh','Đối tác','Nhóm khách','Loại hàng','Phương thức thanh toán'])
   await expect(panel.getByLabel(name,{exact:true})).toHaveCount(0);
 };
 await send(()=>page.goto('/reports?report=BOOKING_GOODS'));
 await expect(panel.getByRole('combobox',{name:'Kỳ',exact:true})).toHaveValue('today');
 await gate();
 const sku=panel.getByLabel('Mã SKU (không bắt buộc)');
 await sku.fill('TEST177');await panel.getByRole('combobox',{name:'Khách hàng',exact:true}).selectOption(customer);
 await closeOpen();await expect(sku).toHaveValue('TEST177');
 expect(await send(refresh)).toMatchObject({report:'BOOKING_GOODS',customerId:customer,sku:'TEST177'});
 await result.getByRole('button',{name:'Top 10',exact:true}).click();
 await expect(result.getByRole('button',{name:'Xuất Excel',exact:true})).toHaveCount(0);
 await result.getByRole('button',{name:'Bảng',exact:true}).click();
 await expect(sku).toHaveValue('TEST177');

 const mode=panel.getByRole('combobox',{name:'Nội dung',exact:true});
 const selectGroup=async(name:string)=>send(()=>nav.getByRole('button',{name,exact:true}).click());
 const c=await selectGroup('Khách hàng');expect(c).toMatchObject({report:'CUSTOMER_SALES',customerId:customer});expect(c).not.toHaveProperty('sku');
 await gate();await closeOpen();
 expect(await send(()=>mode.selectOption('CUSTOMER_GOODS'))).toMatchObject({report:'CUSTOMER_GOODS',customerId:customer,sku:'TEST177'});
 expect(await send(()=>mode.selectOption('CUSTOMER_PROFIT'))).toMatchObject({report:'CUSTOMER_PROFIT',customerId:customer});
 const s=await selectGroup('Nhà cung cấp');expect(s).toMatchObject({report:'SUPPLIER_PURCHASES'});expect(s).not.toHaveProperty('customerId');
 await gate();await panel.getByText('Nhà cung cấp',{exact:true}).click();await panel.getByRole('checkbox',{name:supplierLabel}).check();
 await closeOpen();
 expect(await send(refresh)).toMatchObject({report:'SUPPLIER_PURCHASES',supplierIds:[supplier]});
 expect(await send(()=>mode.selectOption('SUPPLIER_GOODS'))).toMatchObject({report:'SUPPLIER_GOODS',supplierIds:[supplier],sku:'TEST177'});
 const e=await selectGroup('Nhân viên');expect(e).toMatchObject({report:'EMPLOYEE_SALES'});expect(e).not.toHaveProperty('supplierIds');
 await gate();await panel.getByText('Người bán',{exact:true}).click();await panel.getByRole('checkbox',{name:sellerLabel}).check();
 await closeOpen();
 expect(await send(refresh)).toMatchObject({report:'EMPLOYEE_SALES',sellerIds:[seller]});
 expect(await send(()=>mode.selectOption('EMPLOYEE_GOODS'))).toMatchObject({report:'EMPLOYEE_GOODS',sellerIds:[seller],sku:'TEST177'});
 expect(await send(()=>mode.selectOption('EMPLOYEE_PROFIT'))).toMatchObject({report:'EMPLOYEE_PROFIT',sellerIds:[seller]});
});
