import {expect,test} from '@playwright/test';
import {dateBoxes,openDateRange,pickDatePreset} from './filter-date.js';
import {catalogSession} from './staff.js';

const id='a4137a53-c4e5-4e6b-b687-dad508c76b9c';
const sku={id,name:'Forecast fixture',sku:'FC-1',onHand:7,baseUnit:null,minStock:0,maxStock:100};

test('stockout column requests authoritative data, sends preset and validated custom range, and previews the same estimate in SKU stock and ledger',async({page})=>{
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'admin',...catalogSession('ADMIN'),displayName:'Fixture'}}));
 await page.route('**/api/v1/product-list-columns',r=>r.fulfill({json:{columns:['sku','name','expectedOut']}}));
 const params:URLSearchParams[]=[];
 await page.route('**/api/v1/product-catalog?*',r=>{const q=new URL(r.request().url()).searchParams;params.push(q);return r.fulfill({json:{items:[{id,name:sku.name,isGroup:false,skus:[{...sku,forecast:{kind:'estimated',days:'21',date:'2027-01-13'}}]}],totalGroups:1,totalSkus:1,page:1,pageSize:20,forecastAvailable:true}});});
 await page.route('**/api/v1/products/'+id+'/forecast',r=>r.fulfill({json:{kind:'estimated',days:'21',date:'2027-01-13'}}));
 await page.route('**/api/v1/products/'+id+'/stock-ledger',r=>r.fulfill({json:[]}));
 await page.goto('/products');
 await expect(page.getByRole('columnheader',{name:'Dự kiến hết hàng'})).toBeVisible();
 await expect(page.getByRole('cell',{name:'13/01/2027 (21 ngày)'})).toBeVisible();
 await expect.poll(()=>params.at(-1)?.get('includeForecast')).toBe('true');
 const label='Dự kiến hết hàng';await pickDatePreset(page,label,'30 ngày tới');
 await expect.poll(()=>params.at(-1)?.get('forecastPreset')).toBe('next-30-days');
 const {from,to,apply}=await openDateRange(page,label);
 await from.fill('2027-01-01');await to.fill('2026-12-01');await expect(apply).toBeDisabled();
 await to.fill('2027-01-31');await apply.click();
 await expect.poll(()=>params.at(-1)?.get('forecastFrom')).toBe('2027-01-01');expect(params.at(-1)?.get('forecastTo')).toBe('2027-01-31');
 await pickDatePreset(page,label,'Ngày mai');await expect.poll(()=>params.at(-1)?.get('forecastPreset')).toBe('tomorrow');
 await page.goBack();await expect(dateBoxes(page,label).nth(1)).toHaveText(/01\/01 – 31\/01\/27/);
 await page.getByRole('button',{name:'Forecast fixture',exact:true}).click();await page.getByRole('tab',{name:'Tồn kho'}).click();
 await expect(page.getByRole('region',{name:'Tồn kho của hàng hóa'}).getByRole('cell',{name:'13/01/2027 (21 ngày)'})).toBeVisible();
 await page.getByRole('tab',{name:'Thẻ kho'}).click();await expect(page.getByText('Dự kiến hết hàng: 13/01/2027 (21 ngày)',{exact:false})).toBeVisible();
});

test('hides the forecast column, filter and previews, and drops a stale filter link, until sales history is attested',async({page})=>{
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'admin',...catalogSession('ADMIN'),displayName:'Fixture'}}));
 await page.route('**/api/v1/product-list-columns',r=>r.fulfill({json:{columns:['sku','name','expectedOut']}}));
 const params:URLSearchParams[]=[];let forecastReads=0;
 await page.route('**/api/v1/product-catalog?*',r=>{params.push(new URL(r.request().url()).searchParams);return r.fulfill({json:{items:[{id,name:sku.name,isGroup:false,skus:[{...sku,forecast:{kind:'unknown',reason:'history-incomplete'}}]}],totalGroups:1,totalSkus:1,page:1,pageSize:20}});});
 await page.route('**/api/v1/products/'+id+'/forecast',r=>{forecastReads++;return r.fulfill({json:{kind:'unknown',reason:'history-incomplete'}});});
 await page.route('**/api/v1/products/'+id+'/stock-ledger',r=>r.fulfill({json:[]}));
 await page.goto('/products?forecastPreset=tomorrow');
 await expect(page).not.toHaveURL(/forecastPreset/);
 await expect.poll(()=>params.at(-1)?.has('forecastPreset')).toBe(false);
 await expect(page.getByRole('columnheader',{name:'Mã hàng'})).toBeVisible();
 await expect(page.getByRole('columnheader',{name:'Dự kiến hết hàng'})).toHaveCount(0);
 await expect(page.getByRole('group',{name:'Dự kiến hết hàng'})).toHaveCount(0);
 await page.getByRole('button',{name:'Hiển thị cột'}).click();
 await expect(page.getByRole('checkbox',{name:'Dự kiến hết hàng'})).toBeDisabled();
 await page.getByRole('button',{name:'Bỏ qua',exact:true}).click();
 await page.getByRole('button',{name:'Forecast fixture',exact:true}).click();
 for(const tab of ['Tồn kho','Thẻ kho']){
  await page.getByRole('tab',{name:tab}).click();
  await expect(page.getByRole('tab',{name:tab})).toHaveAttribute('aria-selected','true');
  await expect(page.getByText('Dự kiến hết hàng:',{exact:false})).toHaveCount(0);
 }
 expect(forecastReads).toBe(0);
});
