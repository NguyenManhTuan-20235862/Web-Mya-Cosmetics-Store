import {expect,test} from '@playwright/test';

const id='e236489b-8088-4fd7-b7ae-5fb168c71de7',invoiceId='b236489b-8088-4fd7-b7ae-5fb168c71de7';
const account='a236489b-8088-4fd7-b7ae-5fb168c71de7';
const customer={id,code:'KH001',name:'Khách thử',active:true,createdAt:'2026-12-19T08:00:00Z'};
test('Admin opens real customer workspace, can collect FIFO, and sees the resulting debt history',async({page})=>{
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'debt-admin',role:'ADMIN',displayName:'Admin',permissions:[],cashbookWorkspace:true}}));
  await page.route('**/api/v1/customers/search',route=>route.fulfill({json:{page:1,pageSize:20,total:1,items:[customer]}}));
  await page.route('**/api/v1/customers/'+id,route=>route.fulfill({json:{...customer,version:1,creatorName:'Admin',profileAddressReady:false}}));
  await page.route('**/api/v1/customers/*/addresses',route=>route.fulfill({json:{items:[],version:1}}));
  await page.route('**/api/v1/cashbook/accounts',route=>route.fulfill({json:{accounts:[{id:account,name:'Quỹ thử',active:true,kind:'CASH'}]}}));
  let posted=false;
  await page.route('**/api/v1/customers/'+id+'/debt',route=>route.fulfill({json:{
    scope:'POS_AND_DELIVERY',carrierOutstandingVnd:'30000',carrierPendingVnd:'30000',deliveryUnverified:false,deliveryInvoices:[{invoiceId:id,code:'HD-COD',shipmentId:account,shipmentCode:'VD001',state:'PENDING',expectedCodVnd:'30000',confirmedGrossVnd:'0',outstandingVnd:'30000',verified:true}],openingVerified:false,ledgerBalanceVnd:posted?'30000':'40000',receivableVnd:posted?'0':'10000',
    invoices:posted?[]:[{invoiceId,code:'HD001',postedAt:'2026-12-19T08:00:00Z',remainingVnd:'10000'}],unapplied:[],
    history:[{id:invoiceId,code:'HD001',kind:'SALE',postedAt:'2026-12-19T08:00:00Z',amountVnd:'10000',balanceVnd:'10000'},
      ...(posted?[{id:account,code:'PT001',kind:'DEBT_RECEIPT',postedAt:'2026-12-20T08:00:00Z',amountVnd:'-10000',balanceVnd:'0'}]:[])]
  }}));
  await page.route('**/api/v1/customers/'+id+'/debt/receipts',route=>{
    const body=route.request().postDataJSON();
    expect(body).toMatchObject({accountId:account,amountVnd:'10000',reason:'Thu thử',confirmed:true});
    expect(body.allocations).toBeUndefined();expect(body.requestId).toMatch(/^[0-9a-f-]{36}$/u);
    posted=true;
    return route.fulfill({status:201,json:{receiptId:id,voucherId:account,code:'PT001',amountVnd:'10000',allocations:[{invoiceId,amountVnd:'10000'}],unappliedVnd:'0'}});
  });
  await page.goto('/customers');
  await page.getByRole('button',{name:'KH001',exact:true}).click();
  const debt=page.getByRole('region',{name:'Công nợ và lịch sử mua trả'});
  await expect(debt).toContainText('Chưa xác nhận số dư đầu kỳ.');
  await expect(debt.getByRole('table',{name:'COD theo vận đơn'})).toContainText('VD001');
  await debt.getByRole('button',{name:'Thu nợ',exact:true}).click();
  await debt.getByLabel('Số tiền thu').fill('10000');
  await expect(debt.getByLabel('Số tiền thu')).toHaveValue('10.000');
  await debt.getByLabel('Lý do').fill('Thu thử');
  await debt.getByLabel('Quỹ').selectOption(account);
  page.once('dialog',dialog=>dialog.accept());
  await debt.getByRole('button',{name:'Xác nhận',exact:true}).click();
  await expect(debt.getByRole('status')).toContainText('Đã thu nợ PT001');
  await expect(debt.getByRole('row',{name:/PT001/})).toBeVisible();
  await expect(debt.getByRole('button',{name:'Thu nợ',exact:true})).toBeDisabled();
});
