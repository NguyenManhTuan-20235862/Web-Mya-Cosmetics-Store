import {expect,test} from '@playwright/test';
import {randomUUID} from 'node:crypto';

const session=process.env.MYA_SYSTEM_E2E_SESSION;
test.skip(!session,'Requires the isolated system browser fixture');

test('real receipt through discounted POS, debt allocation, supplier reversal, delivery COD and returns with reconciled daily report',async({page,baseURL})=>{
  const origin=new URL(baseURL!).origin;
  expect(origin).toBe('http://localhost:5198');
  await page.context().addCookies([{name:'mya_session',value:session!,url:origin}]);
  const get=async(path:string)=>{
    const r=await page.request.get('/api/v1'+path);expect(r.ok(),await r.text()).toBeTruthy();return r.json();
  };
  const post=async(path:string,data:object)=>{
    const r=await page.request.post('/api/v1'+path,{headers:{origin},data});expect(r.ok(),await r.text()).toBeTruthy();return r.json();
  };
  const products=await get('/products?q=SYS-E2E');
  const product=products.find((r:{sku:string})=>r.sku==='SYS-E2E');
  expect(product.id).toBeTruthy();
  const supplier=await post('/suppliers',{requestId:randomUUID(),name:'Supplier fixture'});
  expect(supplier.id).toBeTruthy();
  const ledger=()=>get('/products/'+product.id+'/stock-ledger');
  const balance=async()=> (await ledger())[0]?.after??0;
  expect(await balance()).toBe(0);
  const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier.id,
    lines:[{productId:product.id,quantity:10,unitPriceMinor:'15000'}]});
  const posted=await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
  expect(posted.status).toBe('COMPLETED');
  expect(await balance()).toBe(10);
  const supplierPath='/suppliers/'+supplier.id+'/debt';
  const openingSupplier=await get(supplierPath);
  expect(openingSupplier.debtVnd).toBe('150000');
  const cashFund=openingSupplier.funds.find((f:{kind:string})=>f.kind==='CASH');
  const bankFund=openingSupplier.funds.find((f:{kind:string})=>f.kind==='BANK');
  expect(cashFund.id).toBeTruthy();expect(bankFund.id).toBeTruthy();

  await page.goto('/orders/pos');
  await page.getByLabel('Hàng hóa (F3)',{exact:true}).fill('SYS-E2E');
  await page.getByRole('button',{name:/SYS-E2E.*System fixture/}).click();
  await page.getByLabel('Số lượng',{exact:true}).fill('2');
  await page.getByRole('button',{name:'Ghi chú, giảm giá SYS-E2E'}).click();
  await page.getByLabel('Giảm giá dòng SYS-E2E - loại').selectOption('PERCENT');
  await page.getByLabel('Giảm giá dòng SYS-E2E - giá trị').fill('10');
  await page.getByLabel('Giảm giá toàn phiếu - giá trị').fill('4000');
  await page.getByLabel('Khách hàng (F4)').fill('KH-SYS-E2E');
  await page.getByRole('button',{name:/KH-SYS-E2E.*Customer fixture/}).click();
  await page.getByLabel('Tiền mặt khách đưa').fill('20000');
  await page.getByLabel('Ghi phải thu cho khách đã chọn').check();
  await page.getByLabel(/Xác nhận khoản tiền đã nhận/).check();
  await page.getByRole('button',{name:'Ghi nhận hóa đơn'}).click();
  const sold=page.getByRole('status').filter({hasText:'Đã lưu HD'});
  await expect(sold).toBeVisible();
  const invoice=(await sold.textContent())?.match(/HD\d+/u)?.[0];expect(invoice).toBeTruthy();
  expect(await balance()).toBe(8);
  const pos=(await get('/invoices?code='+invoice)).items[0];
  expect(pos).toMatchObject({totalVnd:'50000'});
  const debtPath='/customers/'+pos.customerId+'/debt';
  expect(await get(debtPath)).toMatchObject({receivableVnd:'30000'});
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const report=(kind:string)=>post('/reports/snapshots',{report:kind,from:today,to:today});
  expect(await report('DAILY_SALES')).toMatchObject({count:1,totalVnd:'50000'});
  const received=await post(debtPath+'/receipts',{requestId:randomUUID(),accountId:bankFund.id,amountVnd:'10000',reason:'Fixture later debt payment',confirmed:true});
  expect(received.allocations).toEqual([{invoiceId:pos.id,amountVnd:'10000'}]);
  expect(await get(debtPath)).toMatchObject({receivableVnd:'20000'});
  expect(await report('DAILY_SALES')).toMatchObject({count:1,totalVnd:'50000',rows:[{id:pos.id,values:['30000','20000',null,null,null]}]});
  expect(await get('/dashboard/sales')).toMatchObject({netVnd:'30000',invoiceCount:1});
  const supplierPayment=await post(supplierPath,{requestId:randomUUID(),kind:'PAYMENT',accountId:cashFund.id,
    amountVnd:'10000',expectedDebtVnd:'150000',reason:'Fixture supplier payment',confirmed:true});
  expect(await get(supplierPath)).toMatchObject({debtVnd:'140000'});
  expect((await get('/cashbook/vouchers')).totals.balanceVnd).toBe('20000');
  const reversal={requestId:randomUUID(),reason:'Fixture supplier reversal',confirmed:true};
  const reversed=await post(supplierPath+'/'+supplierPayment.id+'/void',reversal);
  expect(await post(supplierPath+'/'+supplierPayment.id+'/void',reversal)).toEqual(reversed);
  expect(await get(supplierPath)).toMatchObject({debtVnd:'150000'});
  expect((await get('/cashbook/vouchers')).totals.balanceVnd).toBe('30000');
  expect(await balance()).toBe(8);

  const booking=await post('/bookings',{requestId:randomUUID(),customerId:pos.customerId,lines:[{productId:product.id,quantity:1}],
    documentDiscount:{kind:'AMOUNT',value:'3000'}});
  await post('/bookings/'+booking.id+'/open',{});
  const depositPath='/bookings/'+booking.id+'/deposits';
  const depositInfo=await get(depositPath);
  await post(depositPath,{requestId:randomUUID(),expectedVersion:depositInfo.version,confirmed:true,accountId:cashFund.id,amountVnd:'5000',note:'Fixture deposit'});
  expect(await get(depositPath)).toMatchObject({availableVnd:'5000'});
  expect(await balance()).toBe(8);
  await page.goto('/orders/bookings');
  await page.getByText('Lập hóa đơn giao hàng từ phiếu đặt',{exact:true}).click();
  await page.getByLabel('Người nhận',{exact:true}).fill('Receiver fixture');
  await page.getByLabel('Điện thoại nhận').fill('0902000110');
  await page.getByLabel('Địa chỉ giao').fill('Address fixture');
  await page.getByLabel('Phí giao hàng',{exact:true}).fill('3000');
  await page.getByLabel('Đã nhận tiền trước khi giao').check();
  await page.getByLabel('Tiền mặt (Cash fixture)',{exact:true}).fill('4000');
  await page.getByLabel('Xác nhận đã thực nhận đúng số tiền và quỹ').check();
  await page.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  const deliveredInvoice=page.waitForResponse(r=>r.url().endsWith('/delivery-invoices')&&r.request().method()==='POST'&&r.ok());
  await page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  const shipment=await (await deliveredInvoice).json();
  const delivery=shipment.code;expect(delivery).toBeTruthy();
  expect(await get(depositPath)).toMatchObject({availableVnd:'0'});
  expect(await get('/shipments/'+shipment.id)).toMatchObject({totalVnd:'30000',depositVnd:'5000',prepaidVnd:'4000',codVnd:'21000',lines:[expect.objectContaining({netVnd:'27000'})]});
  expect((await get('/cashbook/vouchers')).totals.balanceVnd).toBe('39000');
  expect(await balance()).toBe(8);
  await page.goto('/orders/shipments');
  await page.getByRole('button',{name:delivery!,exact:true}).click();
  const move=async(next:string)=>{
    await page.getByLabel('Hành động').selectOption({label:next});
    await page.getByLabel('Xác nhận cập nhật').check();
    await page.getByRole('button',{name:'Lưu trạng thái'}).click();
    await expect(page.locator('.work-detail-head').filter({hasText:'Vận đơn '+delivery})).toContainText(next);
  };
  await move('Đang lấy hàng');await move('Đã lấy hàng');expect(await balance()).toBe(7);
  await move('Đang giao hàng');await move('Giao thành công');
  await page.getByRole('link',{name:'Xác nhận COD',exact:true}).click();
  await page.getByRole('button',{name:new RegExp('^'+delivery+' ')}).click();
  await page.getByLabel('Tài khoản nhận').selectOption({label:'Bank fixture'});
  await page.getByLabel('Tham chiếu đối soát').fill('SYS-COD-FIXTURE');
  await page.getByLabel('Tiền thực vào quỹ '+delivery).fill('18000');
  await page.getByLabel('Phí hãng đã trừ '+delivery).fill('3000');
  await page.getByLabel('Xác nhận đã thực nhận các khoản trên').check();
  await page.getByRole('button',{name:'Ghi COD vào Sổ quỹ'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi nhận COD'})).toBeVisible();
  expect(await balance()).toBe(7);
  expect(await report('DAILY_SALES')).toMatchObject({totalVnd:'77000',rows:expect.arrayContaining([
    expect.objectContaining({id:shipment.invoiceId,amountVnd:'27000',values:['27000','0','3000','3000','21000']})])});

  // Return from POS, cấn remaining debt first; pay only the obligation from verified 083 source.
  await page.goto('/orders/sales-returns');
  await page.getByRole('button',{name:'Lập phiếu trả'}).click();
  await page.getByLabel('Mã hóa đơn gốc',{exact:true}).fill(invoice!);
  await page.getByRole('button',{name:'Tìm hóa đơn gốc'}).click();
  await page.getByLabel('Hóa đơn nguồn').selectOption({label:invoice!});
  await page.getByLabel(/Số lượng trả SYS-E2E/).fill('1');
  await page.getByLabel('Lý do nhận trả').fill('Fixture return');
  await page.getByLabel('Đã nhận hàng và xác nhận hàng còn bán được').check();
  await page.getByRole('button',{name:'Ghi nhận hàng trả'}).click();
  const returned=page.getByRole('status').filter({hasText:'Đã ghi phiếu TH'});
  await expect(returned).toBeVisible();
  const returnCode=(await returned.textContent())?.match(/TH\d+/u)?.[0];expect(returnCode).toBeTruthy();
  expect(await balance()).toBe(8);
  await page.getByRole('button',{name:'Quay lại'}).click();
  await page.getByRole('button',{name:returnCode!,exact:true}).click();
  await page.getByRole('button',{name:'Hoàn tiền',exact:true}).click();
  await page.getByLabel('Phiếu thu nguồn').selectOption(received.voucherId);
  await page.getByLabel('Quỹ thực chi').selectOption(cashFund.id);
  await page.getByLabel('Số tiền đã hoàn (VND)').fill('5000');
  await page.getByLabel('Lý do hoàn').fill('Fixture refund');
  await page.getByLabel('Đã trả tiền thực tế qua quỹ được chọn').check();
  await page.getByRole('button',{name:'Ghi phiếu chi'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi phiếu chi PC'})).toBeVisible();

  expect(await get(debtPath)).toMatchObject({receivableVnd:'0'});
  expect(await report('DAILY_SALES')).toMatchObject({count:3,totalVnd:'52000'});

  // Receive the COD order's original goods after delivery and actual COD receipt.
  // The carrier fee is not merchandise value and must never inflate the refund.
  await page.goto('/orders/shipments');
  await page.getByRole('button',{name:delivery!,exact:true}).click();
  const deliveryReturn=page.getByRole('region',{name:'Trả hàng của đơn giao'});
  await deliveryReturn.getByRole('spinbutton').fill('1');
  await deliveryReturn.getByLabel('Lý do nhận trả').fill('Fixture COD return');
  await deliveryReturn.getByLabel('Đã nhận và xác nhận hàng còn bán được').check();
  const savedDeliveryReturn=page.waitForResponse(r=>r.url().endsWith('/sales-returns')&&r.request().method()==='POST'&&r.ok());
  await deliveryReturn.getByRole('button',{name:'Ghi nhận hàng trả'}).click();
  const dr=await (await savedDeliveryReturn).json();
  expect(dr).toMatchObject({returnValueVnd:'27000',debtOffsetVnd:'0',refundDueVnd:'27000'});
  expect(await balance()).toBe(9);
  expect((await get('/cashbook/vouchers')).totals.balanceVnd).toBe('52000');
  expect(await report('DAILY_SALES')).toMatchObject({count:4,totalVnd:'25000',rows:expect.arrayContaining([
    expect.objectContaining({id:shipment.invoiceId,amountVnd:'27000',values:['27000','0','3000','3000','21000']}),
    expect.objectContaining({id:dr.id,amountVnd:'-27000'})])});
  await deliveryReturn.getByText(new RegExp('^'+dr.code+' ·')).click();
  const refundOptions=await get('/delivery-sales-returns/'+dr.id+'/refund-options');
  expect(refundOptions.receipts).toEqual(expect.arrayContaining([
    expect.objectContaining({kind:'COD',maxVnd:'21000'}),expect.objectContaining({kind:'DEPOSIT',maxVnd:'5000'}),
    expect.objectContaining({kind:'PREPAYMENT',maxVnd:'4000'})]));
  for(const [kind,amount] of [['COD','21000'],['DEPOSIT','5000'],['PREPAYMENT','1000']]) {
    const source=refundOptions.receipts.find((r:{kind:string})=>r.kind===kind);
    await deliveryReturn.getByLabel('Nguồn hoàn').selectOption(source.receiptId);
    await deliveryReturn.getByLabel('Quỹ thực chi').selectOption(bankFund.id);
    await deliveryReturn.getByLabel('Số tiền đã hoàn (VND)').fill(amount!);
    await deliveryReturn.getByLabel('Lý do hoàn').fill('Fixture refund '+kind);
    await deliveryReturn.getByLabel('Đã thực trả qua quỹ được chọn').check();
    const savedDeliveryRefund=page.waitForResponse(r=>r.url().endsWith('/refunds')&&r.request().method()==='POST'&&r.ok());
    await deliveryReturn.getByRole('button',{name:'Ghi phiếu chi'}).click();
    expect((await (await savedDeliveryRefund).json()).amountVnd).toBe(amount);
  }
  expect(await get('/delivery-sales-returns/'+dr.id+'/refund-options')).toMatchObject({remainingVnd:'0',paidRefundVnd:'27000'});

  const entries=(await get('/cashbook/vouchers')).items as {sourceCode:string;sourceKind:string;amountVnd:string}[];
  expect(entries.filter(i=>i.sourceCode===delivery).map(i=>[i.sourceKind,i.amountVnd])).toEqual(expect.arrayContaining([['DELIVERY_COD','21000'],['DELIVERY_COD_FEE','-3000']]));
  expect(entries.filter(i=>i.sourceCode===shipment.invoiceCode).map(i=>[i.sourceKind,i.amountVnd])).toEqual([['DELIVERY_INVOICE_PAYMENT','4000']]);
  expect(entries.filter(i=>i.sourceCode===booking.code).map(i=>[i.sourceKind,i.amountVnd])).toEqual([['DEPOSIT','5000']]);
  expect(entries.filter(i=>i.sourceCode===returnCode).map(i=>[i.sourceKind,i.amountVnd])).toEqual([['POS_RETURN','-5000']]);
  expect(entries.filter(i=>i.sourceCode===dr.code).map(i=>[i.sourceKind,i.amountVnd])).toEqual(expect.arrayContaining([
    ['DELIVERY_SALES_REFUND','-21000'],['DELIVERY_SALES_REFUND','-5000'],['DELIVERY_SALES_REFUND','-1000']]));
  expect(entries.reduce((sum,r)=>sum+BigInt(r.amountVnd),0n)).toBe(25000n);
  expect((await get('/cashbook/vouchers?accountId='+cashFund.id)).totals.balanceVnd).toBe('24000');
  expect((await get('/cashbook/vouchers?accountId='+bankFund.id)).totals.balanceVnd).toBe('1000');
  expect(await get(supplierPath)).toMatchObject({debtVnd:'150000'});
  expect(await get(debtPath)).toMatchObject({receivableVnd:'0',ledgerBalanceVnd:'0'});
  expect(await get('/cashbook/reconciliation')).toMatchObject({ok:true});
  expect(await report('DAILY_CASH')).toMatchObject({totalVnd:'25000'});
  expect(await report('DAILY_GOODS')).toMatchObject({totalVnd:'25000',projection:{stats:expect.arrayContaining([
    {label:'Giá vốn ròng (VND)',value:'15000.000000'},{label:'Lợi nhuận gộp (VND)',value:'10000.000000'},
    {label:'Bán ròng · SYS-E2E',value:'1'}])}});
  expect((await ledger()).map((row:{kind:string;delta:number;after:number})=>[row.kind,row.delta,row.after])).toEqual([
    ['DELIVERY_RETURN',1,9],['SALES_RETURN',1,8],['PICKUP',-1,7],['POS_SALE',-2,8],['RECEIPT',10,10],
  ]);
  await page.goto('/reports');
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  await expect(page.locator('.report-meta').getByText('Doanh thu (VND):',{exact:false})).toContainText('25.000');
  await expect(page.getByRole('rowheader',{name:returnCode!})).toBeVisible();
  await expect(page.getByRole('rowheader',{name:dr.code})).toBeVisible();
});
