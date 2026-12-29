import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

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
 const panel=page.getByRole('complementary',{name:'Kỳ báo cáo'}),result=page.getByRole('region',{name:'Kết quả báo cáo'});
 const group=page.getByRole('group',{name:'Loại báo cáo'});
 const refresh=()=>panel.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
 const waitSnapshot=async(action:()=>Promise<unknown>,status=201)=>{
  const [r]=await Promise.all([page.waitForResponse(x=>x.url().endsWith('/api/v1/reports/snapshots')&&x.request().method()==='POST'),action()]);
  expect(r.status()).toBe(status);
 };
 await waitSnapshot(()=>page.goto('/reports?report=CUSTOMER_SALES'));
 await expect(result.getByRole('button',{name:'Bảng',exact:true})).toHaveAttribute('aria-pressed','true');
 // The shared current viewer has six columns with this projection; legacy five-column criterion remains open.
 await expect(result.getByRole('columnheader')).toHaveText(['Mã khách','Khách hàng','Gần nhất','Doanh thu thuần (VND)','Doanh thu (VND)','Giá trị trả (VND)']);
 await expect(result.locator('.report-meta')).toContainText('Cửa hàng thử 179');
 await result.getByRole('button',{name:'Top 10',exact:true}).click();
 const chart=result.getByRole('region',{name:'Biểu đồ Top 10'});
 await expect(chart.getByRole('button')).toHaveCount(2);
 await chart.getByRole('button',{name:/Khách không: 0/}).hover();
 await expect(chart.locator('[aria-live=polite]')).toContainText('0 ₫');
 await chart.getByRole('button',{name:/Khách âm: -200\.000/}).hover();
 await expect(chart.locator('[aria-live=polite]')).toContainText('-200.000 ₫');
 await expect(result.getByRole('button',{name:'Xuất tệp, in'})).toHaveCount(0);
 await panel.getByRole('combobox',{name:'Khách hàng',exact:true}).selectOption(c1);
 await waitSnapshot(refresh);
 // Refresh may restore table; switch to top again to verify the filtered snapshot.
 if(await result.getByRole('button',{name:'Top 10',exact:true}).getAttribute('aria-pressed')!=='true')await result.getByRole('button',{name:'Top 10',exact:true}).click();
 await expect(chart.getByRole('button')).toHaveCount(1);
 await expect(chart.getByRole('button',{name:/Khách âm/})).toBeVisible();
 await waitSnapshot(()=>group.getByRole('button',{name:'Nhà cung cấp',exact:true}).click());
 await expect(result.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
 for(const name of ['Nhóm hàng','Nhóm nhà cung cấp','Chi nhánh'])await expect(panel.getByLabel(name,{exact:true})).toHaveCount(0);
 supplierState='values';await waitSnapshot(refresh);
 await expect(result.getByRole('row',{name:/NCC1 NCC thiếu/})).toContainText('N/A');
 await expect(result.getByRole('row',{name:/NCC2 NCC không/})).toContainText('0 ₫');
 supplierState='error';await waitSnapshot(refresh,500);
 await expect(result.getByRole('alert')).toContainText('Nguồn thử bị lỗi');
});
