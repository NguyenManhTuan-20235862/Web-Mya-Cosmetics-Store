import {expect,test} from '@playwright/test';

test('delivered shipment returns verified net goods then explicitly confirms a selected refund fund',async({page})=>{
 const id='b238489b-8088-4fd7-b7ae-5fb168c71de7',line='c238489b-8088-4fd7-b7ae-5fb168c71de7',ret='d238489b-8088-4fd7-b7ae-5fb168c71de7';
 const account='e238489b-8088-4fd7-b7ae-5fb168c71de7',receipt='f238489b-8088-4fd7-b7ae-5fb168c71de7';
 const h={id,invoiceId:id,code:'VD000100',invoiceCode:'HD000100',state:'DELIVERED',invoiceStatus:'COMPLETED',createdAt:'2026-12-22T10:00:00Z',version:5};
 let returned=false,paid=false,settled=false;
 await page.route('**/api/v1/print-documents/source/**',r=>r.fulfill({json:r.request().url().includes('/DELIVERY_SALES_RETURN/')?
   [{id:paid?account:ret,format:'A4',status:'READY',sourceVersion:paid?2:1},{id:paid?receipt:line,format:'K80',status:'READY',sourceVersion:paid?2:1}]:[]}));
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'admin',displayName:'Admin',role:'ADMIN',permissions:[],cashbookWorkspace:true}}));
 await page.route('**/api/v1/shipments?*',r=>r.fulfill({json:{items:[h],total:1,page:1,pageSize:20}}));
 await page.route('**/api/v1/shipments/'+id,r=>r.fulfill({json:{...h,recipient:'Fixture',phone:'0911111111',address:'Fixture',customerName:'Khách thử',warehouseId:id,expectedAt:null,totalVnd:'60000',shippingVnd:'0',codVnd:'60000',codReceivedVnd:'50000',codRemainingVnd:'10000',carrierShortfallVnd:settled?'10000':'0',carrierDebtVnd:settled?'10000':'0',lines:[],events:[],returnItems:[],assignmentHistory:[],assigneeId:null,assigneeName:null,assignable:false,payments:[],prepaidVnd:'0',depositVnd:'0',allowed:[],cancellable:false}}));
 const result={id:ret,code:'TH000100',kind:'CUSTOMER_RETURN',returnValueVnd:'30000',debtOffsetVnd:'0',refundDueVnd:'30000'};
 await page.route('**/api/v1/shipments/'+id+'/sales-return-options',r=>r.fulfill({json:{debtVnd:settled?'0':'10000',lines:[{invoiceLineId:line,sku:'SKU1',name:'Son thử',unitName:'Hộp',quantity:2,previous:returned?1:0,remaining:returned?1:2,netVnd:'60000'}],returns:returned?[result]:[]}}));
 await page.route('**/api/v1/shipments/'+id+'/sales-returns',r=>{expect(r.request().postDataJSON()).toMatchObject({expectedValueVnd:'30000',confirmedSellable:true,lines:[{invoiceLineId:line,quantity:1}]});returned=true;return r.fulfill({json:result});});
 await page.route('**/api/v1/delivery-sales-returns/'+ret+'/refund-options',r=>r.fulfill({json:{refundDueVnd:'30000',paidRefundVnd:paid?'20000':'0',remainingVnd:paid?'10000':'30000',funds:[{id:account,name:'Quỹ thử',kind:'BANK'}],receipts:paid?[]:[{receiptId:receipt,receiptCode:'PT000100',kind:'COD',method:'BANK',maxVnd:'20000'},{receiptId:line,receiptCode:'VD000100',kind:'CARRIER_SHORTFALL',maxVnd:'10000'}]}}));
 await page.route('**/api/v1/delivery-sales-returns/'+ret+'/refunds',r=>{expect(r.request().postDataJSON()).toMatchObject({receiptId:receipt,accountId:account,amountVnd:'20000',confirmedDisbursed:true});paid=true;return r.fulfill({json:{voucherId:ret,code:'PC000100',amountVnd:'20000'}});});
 await page.goto('/orders/shipments');await page.getByRole('button',{name:'VD000100',exact:true}).click();
 const section=page.getByRole('region',{name:'Trả hàng của đơn giao'});
 await expect(section.getByText('Đối soát hết COD của đơn này trước khi nhận trả hàng.')).toBeVisible();
 await expect(section.getByRole('button',{name:'Ghi nhận hàng trả'})).toHaveCount(0);
 await page.route('**/api/v1/shipments/'+id+'/carrier-shortfall',r=>{expect(r.request().postDataJSON()).toMatchObject({amountVnd:'10000',expectedVersion:5,confirmed:true,reason:'Hãng xác nhận thiếu'});settled=true;return r.fulfill({json:{id:ret,amountVnd:'10000'}});});
 await page.getByLabel('Lý do hãng nộp thiếu').fill('Hãng xác nhận thiếu');
 await page.getByLabel('Xác nhận khách đã thanh toán phần COD này cho hãng').check();
 await page.getByRole('button',{name:'Ghi nợ hãng'}).click();
 await expect(page.getByText(/Nợ hãng đã ghi/)).toBeVisible();
 await section.getByLabel(/SKU1/).fill('1');await section.getByLabel('Lý do nhận trả').fill('Hàng nguyên vẹn');await section.getByLabel('Đã nhận và xác nhận hàng còn bán được').check();
 await section.getByRole('button',{name:'Ghi nhận hàng trả'}).click();await expect(section.getByText('Đã ghi phiếu TH000100.')).toBeVisible();
 await section.getByText(/TH000100 ·/).click();
 await expect(section.getByRole('link',{name:'Mở PDF A4'})).toHaveAttribute('href','/api/v1/print-documents/'+ret+'/pdf');
 await expect(section.getByRole('link',{name:'Mở PDF K80'})).toHaveAttribute('href','/api/v1/print-documents/'+line+'/pdf');
 await expect(section.getByRole('option',{name:/Shop hoàn trước, hãng còn nợ \(VD000100\) · 10[.,]000/})).toHaveCount(1);
 await section.getByLabel('Nguồn hoàn').selectOption(receipt);await section.getByLabel('Quỹ thực chi').selectOption(account);
 await section.getByLabel('Số tiền đã hoàn (VND)').fill('20000');await section.getByLabel('Lý do hoàn').fill('Đã trả');await section.getByLabel('Đã thực trả qua quỹ được chọn').check();
 await section.getByRole('button',{name:'Ghi phiếu chi'}).click();await expect(section.getByText('Đã ghi phiếu chi PC000100.')).toBeVisible();
 await expect(section.getByRole('link',{name:'Mở PDF A4'})).toHaveAttribute('href','/api/v1/print-documents/'+account+'/pdf');
});
