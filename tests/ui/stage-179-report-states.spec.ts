import {expect,test,type Page} from '@playwright/test';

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
 const result=page.getByRole('region',{name:'Kết quả báo cáo'}),panel=page.getByRole('complementary',{name:'Kỳ báo cáo'});
 const send=async(action:()=>Promise<unknown>)=>{
  const [r]=await Promise.all([page.waitForResponse(x=>x.url().endsWith('/api/v1/reports/snapshots')&&x.request().method()==='POST'),action()]);
  return r.request().postDataJSON() as Filters;
 };
 return {result,panel,send,refresh:()=>panel.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click()};
}

for(const [code,report] of [['AC-RBOOK-42','BOOKING_GOODS'],['AC-RCUST-029','CUSTOMER_SALES']] as const)
 test('179 '+code+': '+report+' keeps empty, zero, missing, error and forbidden apart',async({page})=>{
  let state:State={rows:[]};
  const {result,send,refresh}=await open(page,report,()=>state);
  const total=result.locator('.report-meta strong');
  await expect(result.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
  await expect(result.getByRole('row')).toHaveCount(0);
  state={rows:[row(2,'Giá trị không','0',['0','0'])]};await send(refresh);
  await expect(result.getByRole('row',{name:/M-2/})).toContainText('0 ₫');
  await expect(result.getByRole('row',{name:/M-2/})).not.toContainText('N/A');
  await expect(total).toHaveText('0 ₫');
  state={rows:[row(3,'Thiếu nguồn',null,[null,null])]};await send(refresh);
  await expect(result.getByRole('row',{name:/M-3/})).toContainText('N/A');
  await expect(total).toHaveText('N/A');
  state={status:500,detail:'Nguồn mẫu bị lỗi'};await send(refresh);
  await expect(result.getByRole('alert')).toHaveText('Nguồn mẫu bị lỗi');await expect(result.getByRole('row')).toHaveCount(0);
  state={status:403,detail:'Bạn chưa có quyền xem báo cáo.'};await send(refresh);
  await expect(result.getByRole('alert')).toHaveText('Bạn chưa có quyền xem báo cáo.');await expect(result.getByRole('row')).toHaveCount(0);
 });

test('179.2 AC-RBOOK-41: double-clicking a booking export sends one request',async({page})=>{
 const {result}=await open(page,'BOOKING_GOODS',()=>({rows:[row(2,'Mẫu X','200000',['200000','0'])]}));
 let sent=0,release!:()=>void;const hold=new Promise<void>(r=>{release=r;});
 await page.route('**/api/v1/reports/snapshots/*/export',async r=>{sent++;await hold;await r.fulfill({status:200,contentType:'text/csv',body:'a'});});
 await result.getByRole('button',{name:'Xuất tệp, in'}).click();
 const button=result.getByRole('button',{name:'Xuất CSV'});
 // Both clicks land in one task, before React can disable the button.
 await button.evaluate(b=>{(b as HTMLButtonElement).click();(b as HTMLButtonElement).click();});
 await expect(button).toBeDisabled();
 const [file]=await Promise.all([page.waitForEvent('download'),release()]);
 expect(file.suggestedFilename()).toContain('.csv');
 await expect(button).toBeEnabled();
 expect(sent).toBe(1);
});

test('179.3/4 AC-RBOOK-01, AC-RCUST-001, AC-RSUP-013/028: agreed defaults and contents only, no out-of-scope control in any of them',async({page})=>{
 const {result,panel,send}=await open(page,'BOOKING_GOODS',()=>({rows:[]}));
 const content=panel.getByRole('combobox',{name:'Nội dung',exact:true});
 const closed=async()=>{
  for(const name of ['Kênh bán','Chi nhánh','Đối tác','Đối tác giao hàng','Nhóm khách','Nhóm khách hàng','Nhóm nhà cung cấp','Loại hàng'])await expect(panel.getByLabel(name,{exact:true}),name).toHaveCount(0);
  await expect(panel.getByRole('checkbox',{name:/gộp/i})).toHaveCount(0);
  await expect(result.getByRole('button',{name:/thanh toán|QR|chiết khấu|thu nợ/i})).toHaveCount(0);
 };
 const defaults=async()=>{
  await expect(panel.getByRole('combobox',{name:'Kỳ',exact:true})).toHaveValue('today');
  await expect(result.getByRole('button',{name:'Bảng',exact:true})).toHaveAttribute('aria-pressed','true');
 };
 await expect(result.locator('.report-meta')).toBeVisible();
 await defaults();await closed();
 await expect(panel.getByLabel('Dự kiến giao từ')).toHaveValue('');await expect(panel.getByLabel('Dự kiến giao đến')).toHaveValue('');
 for(const [group,modes] of [['Khách hàng',['CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_DEBT','CUSTOMER_GOODS']],['Nhà cung cấp',['SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS']]] as const){
  expect((await send(()=>page.getByRole('group',{name:'Loại báo cáo'}).getByRole('button',{name:group,exact:true}).click())).report).toBe(modes[0]);
  await expect(result.locator('.report-meta')).toBeVisible();await defaults();
  expect(await content.locator('option').evaluateAll(o=>o.map(x=>(x as HTMLOptionElement).value))).toEqual(modes);
  await closed();
  for(const mode of modes.slice(1)){
   expect((await send(()=>content.selectOption(mode))).report).toBe(mode);
   await expect(result.locator('.report-meta')).toBeVisible();await closed();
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

test('179 review: text typed in customer search warns that the report still counts everyone until one is chosen',async({page})=>{
 const {panel,send,refresh}=await open(page,'CUSTOMER_SALES',()=>({rows:[]}));
 const search=panel.getByRole('searchbox',{name:'Tìm khách hàng',exact:true}),hint=panel.getByRole('status');
 await expect(hint).toHaveCount(0);
 await search.fill('dang mai');
 await expect(hint).toHaveText('1 khách khớp. Chọn khách ở ô dưới, chưa chọn thì báo cáo tính tất cả khách.');
 expect(await send(refresh)).not.toHaveProperty('customerId');
 await search.fill('không có ai');await expect(hint).toHaveText('Không có khách khớp. Báo cáo đang tính tất cả khách.');
 await search.fill('KH1');await panel.getByRole('combobox',{name:'Khách hàng',exact:true}).selectOption(mai);
 await expect(hint).toHaveCount(0);
 expect(await send(refresh)).toMatchObject({customerId:mai});
});
