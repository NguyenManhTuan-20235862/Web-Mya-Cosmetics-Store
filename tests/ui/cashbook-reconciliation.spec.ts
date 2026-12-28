import {expect,test} from '@playwright/test';

test('Sổ quỹ chỉ rõ khi chỉ phiếu trả hàng bán bị lệch',async({page})=>{
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],
    id:'admin',displayName:'Admin',role:'ADMIN',permissions:[],cashbookWorkspace:true,
  }}));
  await page.route('**/api/v1/cashbook/categories',r=>r.fulfill({json:{items:[]}}));
  await page.route('**/api/v1/cashbook/vouchers?*',r=>r.fulfill({json:{
    items:[],funds:[],total:0,totals:{openingVnd:'0',receivedVnd:'0',paidVnd:'0',balanceVnd:'0'},
  }}));
  await page.route('**/api/v1/cashbook/reconciliation',r=>r.fulfill({json:{
    ok:false,retainedDepositVnd:'0',checks:{brokenTransfers:0,brokenReversals:0,brokenDeposits:0,
      brokenInvoices:0,brokenSalesReturns:2,inactiveNonzero:0,retainedDepositVnd:'0'},
  }}));
  await page.goto('/cashbook');
  await page.getByRole('button',{name:'Đối soát nội bộ'}).focus();await page.keyboard.press('Enter');
  const report=page.getByRole('region',{name:'Đối soát Sổ quỹ'});
  await expect(report).toContainText('Phát hiện khoản cần đối chiếu');
  await expect(report).toContainText('Trả hàng bán lệch tiền hoặc công nợ: 2');
  await expect(report).not.toContainText('Quỹ ngừng còn số dư');
  // Từ nút mở, một lần Tab tới nút đóng.
  await page.keyboard.press('Tab');await expect(report.getByRole('button',{name:'Đóng kết quả'})).toBeFocused();await page.keyboard.press('Enter');
  await expect(report).toHaveCount(0);
});


test('Cashbook only manually entered supplier refund is voidable, bank uses the supported catalogue',async({page})=>{
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'admin',displayName:'Admin',role:'ADMIN',permissions:[],cashbookWorkspace:true}}));
 const base={accountId:'bank',accountName:'Ngân hàng thử',postedAt:new Date().toISOString(),sourceId:'supplier',sourceCode:'NCD1',note:'Fixture',counterparty:'Supplier',cancelled:false,hasAccountSnapshot:true};
 const rows=[{...base,id:'payment',sourceKind:'SUPPLIER_PAYMENT',categoryId:'SUPPLIER_PAYMENT',categoryName:'Chi thanh toán công nợ NCC',code:'PC1',amountVnd:'-30'},{...base,id:'refund',sourceKind:'SUPPLIER_REFUND',categoryId:'SUPPLIER_REFUND',categoryName:'Thu tiền NCC hoàn lại',code:'PT1',amountVnd:'100'}];
 const calls:Record<string,unknown>[]=[];
 await page.route('**/api/v1/cashbook/categories',r=>r.fulfill({json:{items:[]}}));
 await page.route('**/api/v1/cashbook/vouchers?*',r=>r.fulfill({json:{items:rows,total:2,page:1,pageSize:20,funds:[],totals:{openingVnd:'0',receivedVnd:'100',paidVnd:'30',balanceVnd:'70'}}}));
 await page.route('**/api/v1/cashbook/vouchers/payment',r=>r.fulfill({json:rows[0]}));
 await page.route('**/api/v1/cashbook/vouchers/refund',r=>r.fulfill({json:rows[1]}));
 await page.route('**/api/v1/cashbook/vouchers/refund/void',r=>{calls.push(r.request().postDataJSON());rows[1]!.cancelled=true;return r.fulfill({json:{id:'reversal',code:'PC2',amountVnd:'-100',accountId:'bank'}});});
 await page.goto('/cashbook');
 await page.getByRole('button',{name:'PC1',exact:true}).click();
 await expect(page.getByText('Trả nợ nhà cung cấp: NCD1')).toBeVisible();
 await expect(page.getByText('Hủy phiếu lập tay',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'PT1',exact:true}).click();
 await page.getByText('Hủy phiếu lập tay',{exact:true}).click();
 await page.getByLabel('Lý do hủy').fill('Ghi nhầm');
 await expect(page.getByRole('button',{name:'Xác nhận hủy'})).toBeDisabled();
 await page.getByLabel('Xác nhận hủy bằng một phiếu ngược lại, giữ nguyên phiếu gốc').check();
 await page.getByRole('button',{name:'Xác nhận hủy'}).click();
 await expect(page.getByText('Đã hủy bằng một phiếu ngược lại; phiếu gốc được giữ.')).toBeVisible();expect(calls).toMatchObject([{reason:'Ghi nhầm',confirmed:true}]);
 let created:Record<string,unknown>|undefined;
 await page.route('**/api/v1/cashbook/accounts',r=>{
  if(r.request().method()==='POST'){created=r.request().postDataJSON();return r.fulfill({status:201,json:{id:'created',version:1}});}
  return r.fulfill({json:{accounts:[],warehouses:[],banks:['ACB','VCB']}});
 });
 await page.getByRole('link',{name:'Thiết lập Sổ quỹ'}).click();await page.getByRole('button',{name:'+ Thêm tài khoản'}).click();await page.getByLabel('Tên quỹ').fill('Quỹ mới');
 const bank=page.getByRole('combobox',{name:'Ngân hàng',exact:true});
 await expect(bank.locator('option')).toHaveText(['Chọn ngân hàng','ACB – Á Châu','VCB – Vietcombank (Ngoại thương)']);
 await bank.selectOption('VCB');await expect(bank).toHaveValue('VCB');
 await page.getByLabel('Số tài khoản').fill('0001234');await page.getByLabel('Chủ tài khoản').fill('Nội bộ');
 await page.getByRole('button',{name:'Lưu quỹ'}).click();await expect(page.getByRole('status').filter({hasText:'Đã lưu thiết lập quỹ'})).toBeVisible();
 expect(created).toMatchObject({bankCode:'VCB',bankNumber:'0001234'});
});
