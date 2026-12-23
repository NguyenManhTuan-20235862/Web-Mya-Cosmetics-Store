import {expect,test} from '@playwright/test';
import {catalogSession} from './staff.js';

const id='a4137a53-c4e5-4e6b-b687-dad508c76b9c';
const sku={id,name:'Forecast fixture',sku:'FC-1',onHand:7,baseUnit:null,minStock:0,maxStock:100};

test('stockout column requests authoritative data, sends preset and validated custom range, and previews the same estimate in SKU stock and ledger',async({page})=>{
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'admin',...catalogSession('ADMIN'),displayName:'Fixture'}}));
 await page.route('**/api/v1/product-list-columns',r=>r.fulfill({json:{columns:['sku','name','expectedOut']}}));
 const params:URLSearchParams[]=[];
 await page.route('**/api/v1/product-catalog?*',r=>{const q=new URL(r.request().url()).searchParams;params.push(q);return r.fulfill({json:{items:[{id,name:sku.name,isGroup:false,skus:[{...sku,forecast:{kind:'estimated',days:'21',date:'2027-01-13'}}]}],totalGroups:1,totalSkus:1,page:1,pageSize:20}});});
 await page.route('**/api/v1/products/'+id+'/forecast',r=>r.fulfill({json:{kind:'estimated',days:'21',date:'2027-01-13'}}));
 await page.route('**/api/v1/products/'+id+'/stock-ledger',r=>r.fulfill({json:[]}));
 await page.goto('/products');
 await expect(page.getByRole('columnheader',{name:'Dự kiến hết hàng'})).toBeVisible();
 await expect(page.getByRole('cell',{name:'13/01/2027 (21 ngày)'})).toBeVisible();
 await expect.poll(()=>params.at(-1)?.get('includeForecast')).toBe('true');
 const filter=page.getByRole('combobox',{name:'Dự kiến hết hàng'});await filter.selectOption('next-30-days');
 await expect.poll(()=>params.at(-1)?.get('forecastPreset')).toBe('next-30-days');await filter.selectOption('custom');
 const apply=page.getByRole('button',{name:'Áp dụng',exact:true});await expect(apply).toBeDisabled();
 await page.getByLabel('Từ ngày dự kiến').fill('2027-01-01');await page.getByLabel('Đến ngày dự kiến').fill('2026-12-01');await expect(apply).toBeDisabled();
 await page.getByLabel('Đến ngày dự kiến').fill('2027-01-31');await apply.click();
 await expect.poll(()=>params.at(-1)?.get('forecastFrom')).toBe('2027-01-01');expect(params.at(-1)?.get('forecastTo')).toBe('2027-01-31');
 await filter.selectOption('tomorrow');await expect.poll(()=>params.at(-1)?.get('forecastPreset')).toBe('tomorrow');
 await page.goBack();await expect(filter).toHaveValue('custom');
 await expect(page.getByLabel('Từ ngày dự kiến')).toHaveValue('2027-01-01');await expect(page.getByLabel('Đến ngày dự kiến')).toHaveValue('2027-01-31');
 await page.getByRole('button',{name:'Forecast fixture',exact:true}).click();await page.getByRole('tab',{name:'Tồn kho'}).click();
 await expect(page.getByText('Dự kiến hết hàng: 13/01/2027 (21 ngày)',{exact:false})).toBeVisible();
 await page.getByRole('tab',{name:'Thẻ kho'}).click();await expect(page.getByText('Dự kiến hết hàng: 13/01/2027 (21 ngày)',{exact:false})).toBeVisible();
});
