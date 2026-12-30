import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {addItem} from '../ui/pos-cart.js';

test('seller snapshots and Admin correction are visible and filtered by ID',async({page,baseURL})=>{
 const session=process.env.MYA_BOOKING_E2E_SESSION;
 const origin=new URL(baseURL!).origin;
 test.skip(!session||!['http://localhost:5191','http://localhost:5293'].includes(origin),'Requires isolated seller browser fixture');
 await page.context().addCookies([{name:'mya_session',value:session!,url:origin}]);
 const name='Người bán '+randomUUID().slice(0,8);
 const employee=await page.request.post('/api/v1/employees',{headers:{origin},data:{requestId:randomUUID(),displayName:name}});
 expect(employee.status(),await employee.text()).toBe(201);
 const {id:sellerId}=await employee.json();
 const next=await page.request.post('/api/v1/employees',{headers:{origin},data:{requestId:randomUUID(),displayName:name+' mới'}});
 expect(next.status()).toBe(201);
 const second=await next.json();
 await page.goto('/orders/pos');
 await page.getByRole('combobox',{name:'Người bán',exact:true}).selectOption(sellerId);
 await addItem(page,'INVOICE-E2E',/INVOICE-E2E.*Son Đỏ/);
 await page.getByLabel('Tiền mặt khách đưa').fill('10000');
 await page.getByLabel('Xác nhận khoản tiền đã nhận').check();
 await page.getByRole('button',{name:'Thanh toán',exact:true}).click();
 const status=page.getByRole('status').filter({hasText:'Đã lưu HD'});
 await expect(status).toBeVisible();
 const code=(await status.textContent())?.match(/HD[\w-]+/)?.[0];
 expect(code).toBeTruthy();
 // The next sale must start again from the default maker, not the previous seller.
 await expect(page.getByRole('combobox',{name:'Người bán',exact:true})).toHaveValue('');
 await page.goto('/orders/invoices');
 await page.getByRole('combobox',{name:'Lọc theo người bán'}).selectOption(sellerId);
 await page.getByRole('button',{name:code!,exact:true}).click();
 const detail=page.getByRole('region',{name:'Chi tiết hóa đơn'});
 await expect(detail.locator('.seller-edit')).toContainText(name);
 const results=await page.request.get('/api/v1/invoices?sellerId='+sellerId);
 expect(results.status()).toBe(200);
 const list=await results.json();
 expect(list.items).toContainEqual(expect.objectContaining({code,sellerId,sellerName:name}));
 await detail.getByText('Sửa người bán',{exact:true}).click();
 await detail.getByRole('combobox',{name:'Người bán',exact:true}).selectOption(second.id);
 await detail.getByLabel('Lý do sửa người bán').fill('Hiệu chỉnh fixture');
 // Chờ máy chủ ghi xong: tên mới cũng nằm trong danh sách chọn nên chữ trên màn chưa đủ chắc.
 const [changed]=await Promise.all([page.waitForResponse(r=>r.request().method()!=='GET'&&r.url().includes('/api/v1/invoices/')),detail.getByRole('button',{name:'Lưu người bán'}).click()]);
 expect(changed.ok(),await changed.text()).toBe(true);
 await expect(detail.locator('.seller-edit')).toContainText(name+' mới');
 const saved=await page.request.get('/api/v1/invoices/'+list.items[0].id);
 expect(await saved.json()).toMatchObject({sellerId:second.id,sellerName:name+' mới'});
});
