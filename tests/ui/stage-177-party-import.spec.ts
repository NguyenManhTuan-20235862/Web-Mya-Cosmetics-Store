import {zipParts} from '../../apps/server/src/modules/common-export/zip-parts.js';
import {zipEntry} from '../xlsx-zip-fixture.js';
import {expect,test,type Page} from '@playwright/test';
import {renderTableExport,type ExportCell} from '../../apps/server/src/modules/common-export/table-export.js';
import {partyImportHeaders,partyImportSheet,type PartyImportKind} from '../../apps/server/src/modules/parties/party-import.js';
const fingerprint='a'.repeat(64);
const sampleCode=(kind:PartyImportKind)=>kind==='customers'?'0001':'NCC000001';
const cells=(code:string,name:string,phone:string):ExportCell[]=>[code,name,phone,...Array.from({length:9},()=>'')];
async function workbook(kind:PartyImportKind,rows:ExportCell[][],extras:string[]=[]){
 return (await renderTableExport('xlsx',[...partyImportHeaders[kind],...extras],rows,partyImportSheet[kind],{textColumns:partyImportHeaders[kind].map((_,i)=>i)})).body;
}
async function setup(page:Page,kind:PartyImportKind,role:'ADMIN'|'STAFF'='ADMIN'){
 let saved=false,previews=0,commits=0,listCalls=0;
 await page.route('**/api/v1/**',route=>route.fulfill({status:404,json:{detail:'Fixture no route'}}));
 await page.route('**/api/v1/session',route=>route.fulfill({json:{id:'party-import-ui',role,permissions:['customer.view','supplier.view','customer.create','customer.sensitive.view'],displayName:'Fixture',enabledModules:['goods','stocktake']}}));
 await page.route('**/api/v1/customers/search',route=>{
  listCalls++;
  return route.fulfill({json:{page:1,pageSize:20,total:saved?1:0,creators:[],items:saved?[{id:'10000000-0000-4000-8000-000000000001',code:sampleCode(kind),name:'Import sample',primaryPhone:'0901779001',active:true,createdAt:'2026-12-28T00:00:00Z'}]:[]}});
 });
 await page.route('**/api/v1/suppliers?**',route=>{
  listCalls++;
  return route.fulfill({json:{page:1,pageSize:20,total:saved?1:0,items:saved?[{id:'10000000-0000-4000-8000-000000000001',code:sampleCode(kind),name:'Import sample',phone:'0901779001',groupId:null,groupName:null,createdAt:'2026-12-28T00:00:00Z',version:1}]:[]}});
 });
 await page.route('**/api/v1/supplier-groups',route=>route.fulfill({json:[]}));
 await page.route('**/api/v1/supplier-list-columns',route=>route.fulfill({json:{columns:['code','name','phone','createdAt']}}));
 await page.route('**/api/v1/'+kind+'/import-template',async route=>route.fulfill({contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',body:await workbook(kind,[])}));
 await page.route('**/api/v1/'+kind+'/import/preview',route=>{
  previews++;const body=route.request().postDataJSON();
  expect(body.rows[0].cells.slice(0,3)).toEqual([sampleCode(kind),'Import sample','0901779001']);
  return route.fulfill({json:{fingerprint,errors:[],items:[{row:2,code:sampleCode(kind),name:'Import sample',phone:'0901779001'}],ignoredDebtColumns:kind==='suppliers'?['Công nợ']:[]}});
 });
 await page.route('**/api/v1/'+kind+'/import/commit',route=>{
  commits++;const sent=route.request().postDataJSON();expect(sent).toMatchObject({fingerprint,confirmed:true,requestId:expect.any(String)});
  saved=true;return route.fulfill({json:{count:1,ids:['10000000-0000-4000-8000-000000000001'],errors:[],ignoredDebtColumns:kind==='suppliers'?['Công nợ']:[]}});
 });
 await page.goto(kind==='customers'?'/customers':'/purchase/suppliers');
 return {previews:()=>previews,commits:()=>commits,listCalls:()=>listCalls};
}
for(const kind of ['customers','suppliers'] as const)test('177.1/2 import '+kind+' validates workbook, shows preview, confirms once and refreshes list at narrow viewport',async({page})=>{
 await page.setViewportSize({width:390,height:820});
 const counts=await setup(page,kind);
 await page.getByRole('button',{name:'Import file',exact:true}).click();const dialog=page.getByRole('dialog');
 const download=page.waitForEvent('download');await dialog.getByRole('button',{name:'Tải mẫu Excel'}).click();expect((await download).suggestedFilename()).toMatch(/_Mau.xlsx$/);
 const invalid=await workbook(kind,[cells(sampleCode(kind),'Import sample','0901779001')],['Unexpected']);
 await dialog.getByLabel('Tệp Excel (.xlsx)').setInputFiles({name:'bad.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:invalid});
 await dialog.getByRole('button',{name:'Kiểm tra tệp'}).click();await expect(dialog.getByRole('alert')).toContainText('Dòng 1');await expect(dialog.getByRole('button',{name:'Xác nhận nhập'})).toBeDisabled();expect(counts.previews()).toBe(0);
 const headers=kind==='suppliers'?['Công nợ']:[];
 const valid=await workbook(kind,[kind==='suppliers'?[...cells(sampleCode(kind),'Import sample','0901779001'),100000]:cells(sampleCode(kind),'Import sample','0901779001')],headers);
 await dialog.getByLabel('Tệp Excel (.xlsx)').setInputFiles({name:'good.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:valid});
 await dialog.getByRole('button',{name:'Kiểm tra tệp'}).click();await expect(dialog.getByRole('region',{name:'Xem trước hồ sơ'})).toContainText('0901779001');
 expect(counts.commits()).toBe(0);if(kind==='suppliers')await expect(dialog.getByText('Không nhập cột: Công nợ. Công nợ giữ nguyên.')).toBeVisible();
 await dialog.getByRole('button',{name:'Xác nhận nhập'}).click();await expect(dialog.getByText('Đã nhập 1 hồ sơ mới.')).toBeVisible();expect(counts.commits()).toBe(1);
 await expect(dialog.getByRole('button',{name:'Xác nhận nhập'})).toBeDisabled();await dialog.getByRole('button',{name:'Đóng',exact:true}).click();
 await expect(page.getByText('Import sample',{exact:true})).toBeVisible();expect(counts.listCalls()).toBeGreaterThan(1);
 await expect(page.getByRole('button',{name:'Import file'})).toBeFocused();
});
test('177.1/2 Staff with customer/supplier grants sees no import control',async({page})=>{
 for(const kind of ['customers','suppliers'] as const){await setup(page,kind,'STAFF');await expect(page.getByRole('button',{name:'Nhập Excel'})).toHaveCount(0);}
});
test('177.1 parser supports exactly 1000 rows and rejects 1001 rows, preserves physical row and leading zero',async({page})=>{
 await page.route('**/api/v1/session',route=>route.fulfill({status:401,json:{}}));await page.goto('/');
 const run=async(count:number)=>page.evaluate(async raw=>{
  const path='/src/features/common-files/party-import-xlsx.ts';const {readPartyXlsx}=await import(path);
  const bytes=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));const result=await readPartyXlsx(new File([bytes],'sample.xlsx'),'customers');
  return {count:result.body.rows.length,last:result.body.rows.at(-1),errors:result.errors};
 },(await workbook('customers',Array.from({length:count},(_,i)=>cells('000'+i,'Sample '+i,'0901779001')))).toString('base64'));
 const valid=await run(1000);expect(valid.errors).toEqual([]);expect(valid.count).toBe(1000);expect(valid.last).toMatchObject({row:1001,cells:cells('000999','Sample 999','0901779001')});
 const invalid=await run(1001);expect(invalid.count).toBe(0);expect(invalid.errors).toHaveLength(1);
});


test('177.1/2 workbook formula and numeric identifier fail closed at physical row and column',async({page})=>{
 await page.route('**/api/v1/session',route=>route.fulfill({status:401,json:{}}));await page.goto('/');
 const parse=(raw:Buffer)=>page.evaluate(async input=>{
  const path='/src/features/common-files/party-import-xlsx.ts';const {readPartyXlsx}=await import(path);
  return readPartyXlsx(new File([Uint8Array.from(atob(input),c=>c.charCodeAt(0))],'bad.xlsx'),'customers');
 },raw.toString('base64'));
 const numeric=await parse(await workbook('customers',[[1,'Sample','0901779001',...Array.from({length:9},()=>'')]]));
 expect(numeric.body.rows).toEqual([]);expect(numeric.errors).toContainEqual(expect.objectContaining({row:2,column:'Mã khách hàng'}));
 const valid=await workbook('customers',[cells('001','Sample','0901779001')]);
 const paths=['[Content_Types].xml','_rels/.rels','xl/workbook.xml','xl/_rels/workbook.xml.rels','xl/styles.xml','xl/worksheets/sheet1.xml'];
 const formula=await zipParts(paths.map(path=>[path,path.endsWith('/sheet1.xml')?zipEntry(valid,path).replace(/<c r="C2"[^>]*>.*?<\/c>/u,'<c r="C2"><f>1+1</f><v>2</v></c>'):zipEntry(valid,path)] as const));
 const denied=await parse(formula);expect(denied.body.rows).toEqual([]);expect(denied.errors[0].message).toContain('Dòng 2, cột C');
});
