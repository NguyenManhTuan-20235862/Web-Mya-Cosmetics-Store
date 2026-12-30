import {expect,test} from '@playwright/test';

test('178.4 export UI retries exactly once after native challenge, keeps print and lock errors outside retry',async({page,context,baseURL})=>{
 const id='17800000-0000-4000-8000-000000000001',at=new Date().toISOString();
 const calls:{format:string;grant:string|undefined;body:unknown}[]=[],purposes:string[]=[];
 let outcome:'ok'|'retry-rejected'|'locked'='ok';
 await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id,displayName:'Admin mẫu 178',role:'ADMIN',permissions:[],enabledModules:['goods','stocktake','sales','reports']}}));
 await page.route('**/api/v1/reports/filter-options*',r=>r.fulfill({json:{customers:[],sellers:[],suppliers:[],creators:[],categories:[],truncated:false}}));
 let saved:object;
 await page.route('**/api/v1/reports/snapshots',r=>{
  saved={id,filters:r.request().postDataJSON(),asOf:at,expiresAt:at,page:1,pageSize:20,count:1,matched:1,totalVnd:'10000',series:[],
   top10:[],rows:[{id,code:'MẪU178',label:'Mẫu xuất',at,amountVnd:'10000'}],coverage:'POSTED_TEST',storeName:'Mẫu'};
  return r.fulfill({status:201,json:saved});
 });
 await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:saved}));
 await context.route('**/fixture-native-reauth',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Native fixture</title><p>Trang xác thực mẫu</p>'}));
 await page.route('**/api/v1/reauth',r=>{
  purposes.push(r.request().postDataJSON().purpose);
  return r.fulfill({json:{challengeToken:'fixture-grant',authorizationUrl:baseURL+'/fixture-native-reauth'}});
 });
 await page.route('**/api/v1/reauth/status',r=>r.fulfill({json:{state:'VERIFIED'}}));
 await page.route('**/api/v1/reports/snapshots/*/export',r=>{
  const body=r.request().postDataJSON(),grant=r.request().headers()['x-mya-reauth'];calls.push({format:body.format,grant,body});
  if(body.format==='print')return r.fulfill({contentType:'application/pdf',body:'%PDF-1.4\n%%EOF'});
  if(outcome==='locked')return r.fulfill({status:429,contentType:'application/problem+json',json:{status:429,code:'EXPORT_REAUTH_LOCKED',detail:'Xuất file bị khóa 15 phút.'}});
  if(!grant||outcome==='retry-rejected')return r.fulfill({status:428,contentType:'application/problem+json',json:{status:428,code:'REAUTH_REQUIRED',detail:'Yêu cầu xác thực lại.'}});
  return r.fulfill({contentType:'text/csv',headers:{'content-disposition':'attachment; filename="Mau178.csv"'},body:'Mã,Tiền\nMAU178,10000'});
 });
 await page.goto('/reports');
 const output=page.getByRole('region',{name:'Kết quả báo cáo'}),csv=output.getByRole('button',{name:'Xuất CSV'});
 const menu=output.getByRole('button',{name:'Xuất file'}),again=async()=>{await menu.click();await csv.click();};
 await menu.click();await expect(csv).toBeEnabled();
 const [download]=await Promise.all([page.waitForEvent('download'),csv.click()]);
 expect(download.suggestedFilename()).toBe('Mau178.csv');
 expect(purposes).toEqual(['export:POST:/api/v1/reports/snapshots/:id/export']);
 expect(calls).toEqual([{format:'csv',grant:undefined,body:{format:'csv',orientation:'portrait'}},{format:'csv',grant:'fixture-grant',body:{format:'csv',orientation:'portrait'}}]);
 outcome='retry-rejected';await again();await expect(output.getByRole('alert')).toContainText('Yêu cầu xác thực lại.');
 expect(purposes).toHaveLength(2);expect(calls).toHaveLength(4);
 outcome='locked';await again();await expect(output.getByRole('alert')).toContainText('Xuất file bị khóa 15 phút.');
 expect(purposes).toHaveLength(2);expect(calls).toHaveLength(5);
 await output.getByRole('button',{name:'In báo cáo'}).click();
 await expect(output.getByRole('link',{name:'Mở PDF để in'})).toBeVisible();
 expect(calls.at(-1)).toEqual({format:'print',grant:undefined,body:{format:'print',orientation:'portrait'}});
 expect(purposes).toHaveLength(2);
});

