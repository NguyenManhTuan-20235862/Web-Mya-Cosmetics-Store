import {expect,test} from '@playwright/test';
test('Admin can preview fixed templates and choose only supported paper on mobile; Staff cannot open page',async({page})=>{
 let role='ADMIN';const writes:string[]=[];
 await page.route('**/api/v1/**',r=>{if(r.request().method()!=='GET')writes.push(r.request().method());return r.fulfill({status:503,json:{}});});
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake'],id:'template-test',role,displayName:'Mya',permissions:['purchase.view']}}));
 await page.route('**/api/v1/settings/print-templates',r=>r.fulfill({json:[{kind:'POS_INVOICE',label:'Hóa đơn bán hàng',formats:['A4','K80']},{kind:'RECEIPT',label:'Phiếu nhập kho',formats:['A4']}]}));
 await page.route('**/api/v1/settings/print-templates/*/*/pdf',r=>r.fulfill({status:200,contentType:'text/plain',body:'Bản in thử'}));
 await page.setViewportSize({width:390,height:800});await page.goto('/settings/print');
 await expect(page.getByRole('heading',{name:'Mẫu in'})).toBeVisible();
 await page.getByLabel('Khổ giấy').selectOption('K80');
 await expect(page.getByRole('link',{name:'In thử (mở PDF)'})).toHaveAttribute('href','/api/v1/settings/print-templates/POS_INVOICE/K80/pdf');
 await page.getByLabel('Loại chứng từ').selectOption('RECEIPT');
 await expect(page.getByLabel('Khổ giấy').locator('option')).toHaveCount(1);
 await expect(page.locator('iframe')).toHaveAttribute('src','/api/v1/settings/print-templates/RECEIPT/A4/pdf');
 await expect(page.getByRole('button',{name:/Lưu|Tạo mẫu|Xóa mẫu/})).toHaveCount(0);
 expect(writes).toEqual([]);role='STAFF';await page.reload();await expect(page.getByRole('heading',{name:'Mẫu in'})).toHaveCount(0);
});