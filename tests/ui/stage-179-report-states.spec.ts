import {expect,test,type Page} from '@playwright/test';
import {dateBoxes} from './filter-date.js';
import {reportScreen} from './report-panel.js';

const id=(n:number)=>'17900000-0000-4000-8000-'+String(n).padStart(12,'0');
const at='2026-12-28T09:00:00Z',mai=id(11),lan=id(12);
type Filters=Record<string,unknown>&{report:string};
type Row={id:string;code:string;label:string;at:string;amountVnd:string|null;values:(string|null)[]};
type State={rows:Row[]}|{status:number;detail:string};
const row=(n:number,label:string,amountVnd:string|null,values:(string|null)[]):Row=>({id:id(n),code:'M-'+n,label,at,amountVnd,values});
const columns=(report:string)=>report==='CUSTOMER_DEBT'?['Nợ đầu kỳ (VND)','Tăng (VND)','Giảm (VND)']:['Doanh thu (VND)','Giá trị trả (VND)'];

async function open(page:Page,report:string,state:()=>State){
 const retained=new Map<string,object>();let n=100;
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:id(1),displayName:'Admin mẫu',role:'ADMIN',permissions:[],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options*',r=>r.fulfill({json:{customers:[{id:mai,label:'Đặng Mai',searchText:'KH1 Đặng Mai 0901790001'},{id:lan,label:'Bình Lan',searchText:'KH2 Bình Lan 0901790002'}],sellers:[],suppliers:[],creators:[],categories:[],truncated:false}}));
 await page.route('**/api/v1/reports/snapshots',r=>{
  const now=state(),filters=r.request().postDataJSON() as Filters;
  if('status' in now)return r.fulfill({status:now.status,json:{detail:now.detail}});
  const known=now.rows.every(x=>x.amountVnd!==null),snapshot=id(++n);
  const data={id:snapshot,filters,asOf:at,expiresAt:at,page:1,pageSize:20,count:now.rows.length,matched:now.rows.length,totalVnd:known?String(now.rows.reduce((a,x)=>a+BigInt(x.amountVnd!),0n)):null,series:[],rows:now.rows,top10:[],
   projection:{money:true,amountLabel:'Giá trị (VND)',columns:columns(filters.report).map(label=>({label,money:true})),stats:[],notes:[]},coverage:'POSTED_TEST',storeName:'Cửa hàng mẫu'};
  retained.set(snapshot,data);return r.fulfill({status:201,json:data});
 });
 await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:retained.get(new URL(r.request().url()).pathname.split('/').at(-1)!)}));
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/reports?report='+report);
 return reportScreen(page);
}

for(const [code,report] of [['AC-RBOOK-42','BOOKING_GOODS'],['AC-RCUST-029','CUSTOMER_SALES']] as const)
 test('179 '+code+': '+report+' keeps empty, zero, missing, error and forbidden apart',async({page})=>{
  let state:State={rows:[]};
  const {sheet,lines,total,refresh,send}=await open(page,report,()=>state);
  await expect(sheet.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
  await expect(lines).toHaveCount(0);
  state={rows:[row(2,'Giá trị không','0',['0','0'])]};await send(refresh);
  await expect(sheet.getByRole('row',{name:/M-2/})).toContainText('0 ₫');
  await expect(sheet.getByRole('row',{name:/M-2/})).not.toContainText('N/A');
  await expect(total).toContainText('0 ₫');
  state={rows:[row(3,'Thiếu nguồn',null,[null,null])]};await send(refresh);
  await expect(sheet.getByRole('row',{name:/M-3/})).toContainText('N/A');
  await expect(total).toContainText('N/A');await expect(total).not.toContainText('0 ₫');
  state={status:500,detail:'Nguồn mẫu bị lỗi'};await send(refresh,500);
  await expect(sheet.getByRole('alert')).toHaveText('Nguồn mẫu bị lỗi');await expect(sheet.getByRole('row')).toHaveCount(0);
  state={status:403,detail:'Bạn chưa có quyền xem báo cáo.'};await send(refresh,403);
  await expect(sheet.getByRole('alert')).toHaveText('Bạn chưa có quyền xem báo cáo.');await expect(sheet.getByRole('row')).toHaveCount(0);
 });

test('179.2 AC-RBOOK-41: double-clicking a booking export sends one request',async({page})=>{
 const {result}=await open(page,'BOOKING_GOODS',()=>({rows:[row(2,'Mẫu X','200000',['200000','0'])]}));
 let sent=0,release!:()=>void;const hold=new Promise<void>(r=>{release=r;});
 await page.route('**/api/v1/reports/snapshots/*/export',async r=>{sent++;await hold;await r.fulfill({status:200,contentType:'text/csv',body:'a'});});
 await result.getByRole('button',{name:'Xuất file'}).click();
 const button=result.getByRole('button',{name:'Xuất CSV'});
 // Both clicks land in one task, before React can disable the button.
 await button.evaluate(b=>{(b as HTMLButtonElement).click();(b as HTMLButtonElement).click();});
 await expect(result.getByText('Đang tạo file…')).toBeVisible();
 const [file]=await Promise.all([page.waitForEvent('download'),release()]);
 expect(file.suggestedFilename()).toContain('.csv');
 await result.getByRole('button',{name:'Xuất file'}).click();await expect(button).toBeEnabled();
 expect(sent).toBe(1);
});

test('179.3/4 AC-RBOOK-01, AC-RCUST-001, AC-RSUP-013/028: agreed defaults and contents only, no out-of-scope control in any of them',async({page})=>{
 const {result,sheet,panel,send,section}=await open(page,'BOOKING_GOODS',()=>({rows:[]}));
 const content=panel.getByLabel('Mối quan tâm');
 const closed=async()=>{
  for(const name of ['Kênh bán','Chi nhánh','Đối tác','Đối tác giao hàng','Nhóm khách','Nhóm khách hàng','Nhóm nhà cung cấp','Loại hàng'])await expect(panel.getByText(name,{exact:true}),name).toHaveCount(0);
  await expect(panel.getByRole('checkbox',{name:/gộp/i})).toHaveCount(0);
  await expect(result.getByRole('button',{name:/thanh toán|QR|chiết khấu|thu nợ/i})).toHaveCount(0);
 };
 const defaults=async(time='Thời gian')=>{
  await expect(dateBoxes(page,time).first()).toContainText('Hôm nay');
  await expect(panel.getByRole('button',{name:'Báo cáo',exact:true})).toHaveAttribute('aria-pressed','true');
 };
 await expect(sheet.getByRole('article')).toBeVisible();
 await defaults('Thời gian đặt hàng');await closed();
 await expect(dateBoxes(page,'Thời gian giao hàng').first()).toContainText('Toàn thời gian');
 for(const [group,modes] of [['Khách hàng',['CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_DEBT','CUSTOMER_GOODS']],['Nhà cung cấp',['SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS']]] as const){
  expect((await send(()=>section(group))).report).toBe(modes[0]);
  await expect(sheet.getByRole('article')).toBeVisible();await defaults();
  expect(await content.locator('option').evaluateAll(o=>o.map(x=>(x as HTMLOptionElement).value))).toEqual(modes);
  await closed();
  for(const mode of modes.slice(1)){
   expect((await send(()=>content.selectOption(mode))).report).toBe(mode);
   await expect(sheet.getByRole('article')).toBeVisible();await closed();
  }
 }
});

test('179.3 AC-RCUST-024: signed opening debt and a settled customer stay listed, with no collect, QR or discount button',async({page})=>{
 const {result}=await open(page,'CUSTOMER_DEBT',()=>({rows:[row(2,'Khách trả dư','-200000',['-200000','0','0']),row(3,'Khách hết nợ','0',['300000','0','300000'])]}));
 await expect(result.getByRole('row',{name:/M-2/})).toContainText('-200.000 ₫');
 await expect(result.getByRole('row',{name:/M-3/})).toContainText('0 ₫');
 await expect(result.getByRole('button',{name:/thanh toán|thu nợ|QR|chiết khấu/i})).toHaveCount(0);
 await expect(result.getByRole('link',{name:/thanh toán|thu nợ|QR|chiết khấu/i})).toHaveCount(0);
});

test('179 review: typing in the customer search only narrows the list; the report counts everyone until one is chosen',async({page})=>{
 const {open:show,customer,refresh,send}=await open(page,'CUSTOMER_SALES',()=>({rows:[]}));
 const dialog=await show('Khách hàng'),search=dialog.getByRole('searchbox',{name:'Tìm khách hàng'});
 await search.fill('dang mai');
 await expect(dialog.getByRole('group').getByRole('button')).toHaveText(['Đặng Mai']);
 await search.fill('không có ai');await expect(dialog.getByText('Không có khách khớp.')).toBeVisible();
 await page.keyboard.press('Escape');
 expect(await send(refresh)).not.toHaveProperty('customerId');
 expect(await send(()=>customer('Đặng Mai','KH1'))).toMatchObject({customerId:mai});
});
