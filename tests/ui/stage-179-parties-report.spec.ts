import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {reportScreen} from './report-panel.js';

test('179.3/4 customer signed Top 10 and supplier empty, N/A, zero, error and closed gates',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 const c1=randomUUID(),c2=randomUUID(),s1=randomUUID(),s2=randomUUID(),at=new Date().toISOString();
 const retained=new Map<string,object>();
 let supplierState:'empty'|'values'|'error'='empty';
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:randomUUID(),displayName:'Admin',role:'ADMIN',permissions:[],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options*',r=>r.fulfill({json:{customers:[{id:c1,label:'Khách âm'},{id:c2,label:'Khách không'}],suppliers:[{id:s1,label:'NCC thiếu'},{id:s2,label:'NCC không'}],sellers:[],creators:[],categories:[],truncated:false}}));
 await page.route('**/api/v1/reports/snapshots',r=>{
  const id=randomUUID(),filters=r.request().postDataJSON();
  const supplier=filters.report.startsWith('SUPPLIER_');
  if(supplier&&supplierState==='error')return r.fulfill({status:500,json:{detail:'Nguồn thử bị lỗi'}});
  const rows=supplier?(supplierState==='empty'?[]:[{id:s1,code:'NCC1',label:'NCC thiếu',at,amountVnd:null,values:[null,null]},{id:s2,code:'NCC2',label:'NCC không',at,amountVnd:'0',values:['0','0']}]):
   [{id:c2,code:'KH2',label:'Khách không',at,amountVnd:'0',values:['100000','100000']},{id:c1,code:'KH1',label:'Khách âm',at,amountVnd:'-200000',values:['0','200000']}].filter(row=>!filters.customerId||row.id===filters.customerId);
  const projection={money:true,amountLabel:supplier?'Nhập thuần (VND)':'Doanh thu thuần (VND)',columns:[{label:supplier?'Giá trị nhập (VND)':'Doanh thu (VND)',money:true},{label:'Giá trị trả (VND)',money:true}],stats:[],notes:[]};
  const totalVnd=supplier?(supplierState==='empty'?'0':null):String(rows.reduce((sum,row)=>sum+Number(row.amountVnd),0));
  const top10=rows.filter(row=>row.amountVnd!==null).map(row=>({id:row.id,label:row.label,amountVnd:row.amountVnd}));
  const data={id,filters,asOf:at,expiresAt:at,page:1,pageSize:20,count:rows.length,matched:rows.length,totalVnd,series:[],rows,top10,projection,coverage:'POSTED_TEST',storeName:'Cửa hàng thử 179'};
  retained.set(id,data);return r.fulfill({status:201,json:data});
 });
 await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:retained.get(new URL(r.request().url()).pathname.split('/').at(-1)!)}));
 const {panel,result,sheet,send,section,refresh,view,customer}=reportScreen(page);
 await send(()=>page.goto('/reports?report=CUSTOMER_SALES'));
 // The shared current viewer has six columns with this projection; legacy five-column criterion remains open.
 await expect(sheet.getByRole('columnheader')).toHaveText(['Mã khách','Gần nhất','Khách hàng','Doanh thu thuần','Doanh thu','Giá trị trả']);
 await expect(sheet).toContainText('Cửa hàng thử 179');
 await view('Biểu đồ');
 const chart=result.getByRole('region',{name:'Biểu đồ Top 10'});
 await expect(chart.getByRole('button')).toHaveCount(2);
 await chart.getByRole('button',{name:/Khách không: 0/}).hover();
 await expect(chart.locator('[aria-live=polite]')).toContainText('0 ₫');
 await chart.getByRole('button',{name:/Khách âm: -200\.000/}).hover();
 await expect(chart.locator('[aria-live=polite]')).toContainText('-200.000 ₫');
 await expect(result.getByRole('button',{name:'Xuất file'})).toHaveCount(0);
 await send(()=>customer('Khách âm'));
 await expect(chart.getByRole('button')).toHaveCount(1);
 await expect(chart.getByRole('button',{name:/Khách âm/})).toBeVisible();
 await send(()=>section('Nhà cung cấp'));
 await expect(sheet.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
 for(const name of ['Nhóm hàng','Nhóm nhà cung cấp','Chi nhánh'])await expect(panel.getByText(name,{exact:true})).toHaveCount(0);
 supplierState='values';await send(refresh);
 await expect(sheet.getByRole('row',{name:/^NCC1 .*NCC thiếu/})).toContainText('N/A');
 await expect(sheet.getByRole('row',{name:/^NCC2 .*NCC không/})).toContainText('0 ₫');
 supplierState='error';await send(refresh,500);
 await expect(sheet.getByRole('alert')).toContainText('Nguồn thử bị lỗi');
});
