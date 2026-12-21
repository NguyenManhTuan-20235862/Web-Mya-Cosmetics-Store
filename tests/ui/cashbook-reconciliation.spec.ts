import {expect,test} from '@playwright/test';

test('Sổ quỹ chỉ rõ khi chỉ phiếu trả hàng bán bị lệch',async({page})=>{
  await page.route('**/api/v1/session',r=>r.fulfill({json:{
    id:'admin',displayName:'Admin',role:'ADMIN',permissions:[],cashbookWorkspace:true,
  }}));
  await page.route('**/api/v1/cashbook/vouchers?*',r=>r.fulfill({json:{
    items:[],funds:[],total:0,totals:{openingVnd:'0',receivedVnd:'0',paidVnd:'0',balanceVnd:'0'},
  }}));
  await page.route('**/api/v1/cashbook/reconciliation',r=>r.fulfill({json:{
    ok:false,retainedDepositVnd:'0',checks:{brokenTransfers:0,brokenReversals:0,brokenDeposits:0,
      brokenInvoices:0,brokenSalesReturns:2,inactiveNonzero:0,retainedDepositVnd:'0'},
  }}));
  await page.goto('/cashbook');
  await page.getByRole('button',{name:'Đối soát nội bộ'}).click();
  const report=page.getByRole('region',{name:'Đối soát Sổ quỹ'});
  await expect(report).toContainText('Phát hiện khoản cần đối chiếu.');
  await expect(report).toContainText('Trả hàng bán lệch tiền hoặc công nợ: 2');
});
