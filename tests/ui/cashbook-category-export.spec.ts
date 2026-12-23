import {expect,test} from '@playwright/test';
test('cashbook selection survives paging, exports only chosen vouchers and clears on filter',async({page})=>{
 await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'admin',displayName:'Admin',role:'ADMIN',permissions:[],cashbookWorkspace:true}}));
 await page.route('**/api/v1/cashbook/categories',r=>r.fulfill({json:{items:[{id:'OTHER_RECEIPT',name:'Thu nhập khác',direction:'receipt',active:true,system:true,manual:true,accounted:true}]}}));
 const row=(n:number)=>({id:'voucher-'+n,code:'PT'+n,accountId:'fund',accountName:'Fixture',postedAt:'2026-12-22T00:00:00Z',amountVnd:'100',sourceKind:'MANUAL',categoryId:'OTHER_RECEIPT',categoryName:'Thu nhập khác'});
 await page.route('**/api/v1/cashbook/vouchers?*',r=>{const q=new URL(r.request().url()).searchParams;return r.fulfill({json:{items:q.get('page')==='2'?[row(21)]:Array.from({length:20},(_,i)=>row(i+1)),funds:[],total:21,totals:{openingVnd:'0',receivedVnd:'2100',paidVnd:'0',balanceVnd:'2100'}}});});
 let request:unknown;
 await page.route('**/api/v1/cashbook/vouchers/export',r=>{request=r.request().postDataJSON();return r.fulfill({contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',body:'fixture'});});
 await page.goto('/cashbook');
 await page.getByRole('checkbox',{name:'Chọn PT1',exact:true}).check();
 await page.getByRole('button',{name:'Trang sau'}).click();
 await page.getByRole('checkbox',{name:'Chọn PT21',exact:true}).check();
 await page.getByRole('button',{name:'Xuất file'}).click();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Tải xuống'}).click();expect((await download).suggestedFilename()).toBe('SoQuy.xlsx');
 expect(request).toEqual({scope:'selected',format:'xlsx',ids:['voucher-1','voucher-21']});
 await page.getByRole('listbox',{name:'Lọc loại thu chi'}).selectOption('OTHER_RECEIPT');
 await expect(page.getByRole('button',{name:'Bỏ chọn (2)'})).toHaveCount(0);
 await expect(page.getByRole('checkbox',{name:'Chọn PT1',exact:true})).not.toBeChecked();
});
