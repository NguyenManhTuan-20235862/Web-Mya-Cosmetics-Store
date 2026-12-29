import {expect,test,type Page} from '@playwright/test';

const id=(n:number)=>'17900000-0000-4000-8000-'+String(n).padStart(12,'0');
const at='2026-12-28T09:00:00Z';
const row=(n:number,label:string,amountVnd:string)=>({id:id(n),code:'NV-'+n,label,at,amountVnd,values:['0','0']});
type Filters=Record<string,unknown>&{report:string};
function snapshot(n:number,filters:Filters,rows:ReturnType<typeof row>[]){
 return {id:id(n),filters,asOf:at,expiresAt:at,page:1,pageSize:20,count:rows.length,matched:rows.length,
  totalVnd:String(rows.reduce((a,r)=>a+BigInt(r.amountVnd),0n)),series:[],rows,top10:rows.map(r=>({id:r.id,label:r.label,amountVnd:r.amountVnd})),
  projection:{money:true,amountLabel:'Doanh thu thuần (VND)',columns:[{label:'Doanh thu (VND)',money:true},{label:'Giá trị trả (VND)',money:true}],notes:[]},
  coverage:'POSTED_TEST',storeName:'Mẫu'};
}
async function routes(page:Page,build:(f:Filters,n:number)=>Promise<{status?:number;json:object}>){
 const retained=new Map<string,object>();let n=100;
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:id(1),displayName:'Admin mẫu',role:'ADMIN',permissions:[],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options*',r=>r.fulfill({json:{customers:[],sellers:[{id:id(2),label:'shop · NV-2'},{id:id(3),label:'Hoàng · NV-3'}],suppliers:[],creators:[],categories:[],truncated:false}}));
 await page.route('**/api/v1/reports/snapshots',async r=>{
  const data=await build(r.request().postDataJSON(),++n);
  if('id' in data.json)retained.set(String(data.json.id),data.json);
  await r.fulfill({status:data.status??201,json:data.json});
 });
 await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:retained.get(new URL(r.request().url()).pathname.split('/').at(-1)!)}));
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/reports?report=EMPLOYEE_SALES');
 return {result:page.getByRole('region',{name:'Kết quả báo cáo'}),filters:page.getByRole('complementary',{name:'Kỳ báo cáo'})};
}

test('179.5 REMP-03/13/14: employee chart exact hover, signed bars and empty table',async({page})=>{
 let values=[row(2,'shop','8734300'),row(3,'Hoàng','2220000')];
 const {result,filters}=await routes(page,async(f,n)=>({json:snapshot(n,f,values)}));
 await expect(result.getByText('shop',{exact:true})).toBeVisible();
 await result.getByRole('button',{name:'Top 10',exact:true}).click();
 const chart=result.getByRole('region',{name:'Biểu đồ Top 10'});
 await chart.getByRole('button',{name:/shop: 8\.734\.300/}).hover();
 await expect(chart.locator('[aria-live=polite]')).toContainText('shop: 8.734.300');
 await chart.getByRole('button',{name:/Hoàng: 2\.220\.000/}).hover();
 await expect(chart.locator('[aria-live=polite]')).toContainText('Hoàng: 2.220.000');
 values=[row(2,'shop','100000'),row(3,'Hoàng','-100000')];
 await filters.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
 await expect(result.getByRole('row',{name:/NV-3/})).toContainText('-100.000');
 await result.getByRole('button',{name:'Top 10',exact:true}).click();
 await expect(chart.locator('ol')).toHaveAttribute('data-signed','true');
 await expect(chart.getByText('Trục giữa là 0, khoản âm nằm bên trái.')).toBeVisible();
 const [track,bar]=await Promise.all([chart.getByRole('button',{name:/Hoàng: -100\.000/}).locator('.report-chart-track').boundingBox(),chart.getByRole('button',{name:/Hoàng: -100\.000/}).locator('i').boundingBox()]);
 expect(Math.abs(bar!.x+bar!.width-(track!.x+track!.width/2))).toBeLessThanOrEqual(1);
 values=[];await filters.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
 await expect(result.getByRole('status').filter({hasText:'Không có dữ liệu trong kỳ.'})).toBeVisible();
 await expect(result.getByRole('row')).toHaveCount(0);
});

test('179.5 REMP-15/26: stale employee mode response cannot replace newest, error, forbidden and zero remain distinct',async({page})=>{
 let release!:()=>void;const hold=new Promise<void>(r=>{release=r;});
 let mode:'ok'|'error'|'forbidden'='ok';
 const {result,filters}=await routes(page,async(f,n)=>{
  if(mode==='error')return {status:500,json:{detail:'Lỗi API mẫu'}};
  if(mode==='forbidden')return {status:403,json:{detail:'Bạn chưa có quyền xem báo cáo.'}};
  if(f.report==='EMPLOYEE_PROFIT'){await hold;return {json:snapshot(n,f,[row(4,'Phản hồi cũ','999999')])};}
  return {json:snapshot(n,f,[row(2,f.report==='EMPLOYEE_GOODS'?'Kết quả mới':'Kết quả bằng không','0')])};
 });
 await expect(result.getByRole('row',{name:/NV-2/})).toBeVisible();
 const select=filters.getByRole('combobox',{name:'Nội dung',exact:true});
 const pending=page.waitForRequest(r=>r.url().endsWith('/reports/snapshots')&&r.postDataJSON().report==='EMPLOYEE_PROFIT');
 await select.selectOption('EMPLOYEE_PROFIT');await pending;
 // While a POST is in flight the real UI serializes user selections. When it
 // completes, retain an old snapshot GET to exercise a late network response.
 await expect(select).toBeDisabled();
 let finishOld!:()=>void;const late=new Promise<void>(r=>{finishOld=r;});
 let oldRead!:()=>void;const reading=new Promise<void>(r=>{oldRead=r;});
 let completeOld!:()=>void;const completed=new Promise<void>(r=>{completeOld=r;});
 await page.route('**/api/v1/reports/snapshots/*',async r=>{
  if(!r.request().url().includes(id(102)))return r.fallback();
  oldRead();await late;
  try{await r.fulfill({json:snapshot(102,{report:'EMPLOYEE_PROFIT'},[row(4,'Phản hồi cũ','999999')])});}
  catch(error){if(!r.request().failure())throw error;}
  finally{completeOld();}
 });
 release();await reading;
 await expect(select).toBeEnabled();
 await select.selectOption('EMPLOYEE_GOODS');
 await expect(result.getByText('Kết quả mới',{exact:true})).toBeVisible();
 finishOld();await completed;
 await expect(result.getByText('Kết quả mới',{exact:true})).toBeVisible();
 await expect(result.getByText('Phản hồi cũ',{exact:true})).toHaveCount(0);
 await expect(result.locator('.report-meta strong')).toHaveText('0 ₫');
 mode='error';await filters.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
 await expect(result.getByRole('alert')).toHaveText('Lỗi API mẫu');await expect(result.getByRole('row')).toHaveCount(0);
 mode='forbidden';await filters.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
 await expect(result.getByRole('alert')).toHaveText('Bạn chưa có quyền xem báo cáo.');await expect(result.getByRole('row')).toHaveCount(0);
});

test('179.5 REMP-24: abandoning employee print preparation leaves the existing report and sends no business mutation',async({page})=>{
 const {result}=await routes(page,async(f,n)=>({json:snapshot(n,f,[row(2,'shop','100000')])}));

 await expect(result.getByText('shop',{exact:true})).toBeVisible();
 const mutations:string[]=[];
 page.on('request',r=>{if(r.url().includes('/api/v1/')&&r.method()!=='GET')mutations.push(r.url());});
 await page.route('**/api/v1/reports/snapshots/*/export',r=>r.fulfill({
  status:200,contentType:'application/pdf',body:'%PDF-1.4'
 }));
 await expect(result.getByText('shop',{exact:true})).toBeVisible();
 await result.getByRole('button',{name:'Xuất tệp, in'}).click();
 await result.getByRole('button',{name:'Chuẩn bị bản in'}).click();
 await expect(result.getByRole('link',{name:'Mở PDF để in'})).toBeVisible();
 // The app hands off a PDF, rather than opening the OS print dialog itself.
 // Dismiss the preparation instead of issuing a print job.
 await result.getByRole('button',{name:'Xuất tệp, in'}).click();
 await expect(result.getByRole('link',{name:'Mở PDF để in'})).toBeHidden();
 await expect(result.getByRole('row',{name:/NV-2/})).toContainText('100.000');
 expect(mutations).toHaveLength(1);
 expect(mutations[0]).toMatch(/\/reports\/snapshots\/[^/]+\/export$/);
});
