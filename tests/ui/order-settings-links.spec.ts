import {expect,test} from '@playwright/test';
for(const role of ['ADMIN','STAFF'] as const)test(role+' order settings visibility across booking, invoice and POS',async({page})=>{
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'settings-'+role,displayName:role,role,cashbookWorkspace:true,permissions:[
 'product.view','product.saleprice.view','booking.view','invoice.view','customer.view','finance.revenue.view','invoice.create','invoice.payment.collect']}}));
 await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>r.fulfill({json:{items:role==='ADMIN'?[{id:'d238489b-8088-4fd7-b7ae-5fb168c71de7',code:'DH1',status:'OPEN',version:1,canConvert:true,lines:[{productId:'sku',sku:'SKU',name:'Son',unit:'Hộp',quantity:1,unitPriceVnd:'10000',netVnd:'8000'}]}]:[],total:0,cashWarehouses:[]}}));
 await page.route('**/api/v1/print-documents/source/**',r=>r.fulfill({json:[]}));
 await page.route('**/api/v1/bookings/*/deposits',r=>r.fulfill({json:{version:1,availableVnd:'0',receipts:[],funds:[],canPost:false}}));
 await page.route('**/api/v1/invoices**',r=>r.fulfill({json:{items:[],total:0}}));
 await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false}}));
 await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[],priceLists:[],bankAccounts:[]}}));
 for(const path of ['/orders/bookings','/orders/invoices','/orders/pos']){
  await page.goto(path);
  if(path==='/orders/pos')await page.getByRole('button',{name:'Menu bán hàng'}).click();
  await expect(page.locator('main').getByRole('link',{name:'Thiết lập Đơn hàng'})).toHaveCount(role==='ADMIN'?1:0);
  if(role==='ADMIN'&&path==='/orders/bookings'){await page.getByRole('button',{name:'DH1',exact:true}).click();await expect(page.getByRole('term').filter({hasText:/^Giảm giá$/}).locator('..')).toContainText(/2[.,]000/);}
 }
});
test('bank settings select only codes supplied by supported catalogue and display legacy separately',async({page})=>{
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'bank-admin',displayName:'Admin',role:'ADMIN',cashbookWorkspace:true,permissions:[]}}));
 await page.route('**/api/v1/cashbook/accounts',r=>r.fulfill({json:{banks:['ACB','VCB'],warehouses:[],accounts:[{
  id:'b238489b-8088-4fd7-b7ae-5fb168c71de7',kind:'BANK',name:'Legacy',note:'',warehouseId:null,active:true,version:1,bankCode:'OLD',bankNumber:'0001',holder:'Fixture',isDefault:false}]}}));
 await page.goto('/settings/cashbook');
 await page.getByRole('button',{name:'Thêm tài khoản'}).click();
 const select=page.getByRole('combobox',{name:'Ngân hàng',exact:true});
 await expect(select.locator('option')).toHaveText(['Chọn ngân hàng','ACB – Á Châu','VCB – Vietcombank (Ngoại thương)']);
 await page.getByRole('button',{name:'Bỏ qua',exact:true}).click();
 await page.getByRole('button',{name:'Chỉnh sửa Legacy'}).click();
 await expect(select).toHaveValue('OLD');
 await expect(select.locator('option')).toHaveText(['Chọn ngân hàng','OLD (mã cũ, không hỗ trợ VietQR)','ACB – Á Châu','VCB – Vietcombank (Ngoại thương)']);
});
