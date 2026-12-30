import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {addItem,pickCustomer} from '../ui/pos-cart.js';
import {reportScreen} from '../ui/report-panel.js';

const session=process.env.MYA_RETURN_E2E_SESSION;
test.skip(!session,'Requires the isolated sales return/report browser fixture');

test('172.3 AC-REPORT-014 AC-REPORT-016 AC-REPORT-017 AC-RSALES-009: actual quick, regular and COD delivery sales; ID and combined report filters',async({page,context,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.setViewportSize({width:1440,height:900});
  const api=async(path:string,data?:object)=>{
    const url=baseURL+'/api/v1'+path;
    const r=data===undefined?await page.request.get(url):await page.request.post(url,{headers:{origin:baseURL!},data});
    expect(r.ok(),await r.text()).toBe(true);
    return r.json();
  };
  // Only the session/warehouse come from the runner; all new master data and stock enter through real APIs.
  const unit=await api('/units',{name:'Lọ mẫu 172'});
  const category=await api('/catalog-settings/categories',{name:'Nhóm mẫu 172'});
  const product=await api('/products',{sku:'REPORT-172-FILTER',name:'Hàng lọc báo cáo mẫu',baseUnitId:unit.id,categoryId:category.id,salePriceVnd:30000});
  const supplier=await api('/suppliers',{requestId:randomUUID(),name:'NCC lọc báo cáo mẫu'});
  const receipt=await api('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier.id,
    lines:[{productId:product.id,unitId:unit.id,quantity:5,unitPriceMinor:'15000'}]});
  await api('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
  const buyerName='Khách trùng tên mẫu 172';
  const first=await api('/customers',{requestId:randomUUID(),name:buyerName,primaryPhone:'0901720001'});
  const second=await api('/customers',{requestId:randomUUID(),name:buyerName,primaryPhone:'0901720002'});
  expect(first.id).not.toBe(second.id);
  expect(first.code).not.toBe(second.code);
  const sellerA=await api('/employees',{requestId:randomUUID(),code:'NV-172-A',displayName:'Nhân viên mẫu A'});
  const sellerB=await api('/employees',{requestId:randomUUID(),code:'NV-172-B',displayName:'Nhân viên mẫu B'});
  const startCart=async(mode:string,buyer:{id:string;code:string},seller:{id:string})=>{
    await page.goto('/orders/pos');
    const modeButton=page.getByRole('group',{name:'Chế độ'}).getByRole('button',{name:mode,exact:true});
    await modeButton.click();
    await expect(modeButton).toHaveAttribute('aria-pressed','true');
    await addItem(page,product.sku,/REPORT-172-FILTER.*Hàng lọc báo cáo mẫu/);
    await pickCustomer(page,buyer.code);
    await page.getByLabel('Người bán',{exact:true}).selectOption(seller.id);
  };
  const checkout=async(mode:string,seller:{id:string})=>{
    await startCart(mode,first,seller);
    if(mode==='Bán thường')await page.getByRole('button',{name:'Thanh toán',exact:true}).click();
    await page.getByLabel('Tiền mặt khách đưa').fill('30000');
    await page.getByLabel('Xác nhận khoản tiền đã nhận').check();
    const [reply]=await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api/v1/pos/checkout')&&r.request().method()==='POST'),
      page.getByRole('button',{name:'Thanh toán',exact:true}).click()
    ]);
    expect(reply.status(),await reply.text()).toBe(200);
    const invoice=await reply.json();
    await expect(page.getByRole('status').filter({hasText:'Đã lưu '+invoice.code})).toBeVisible();
    expect(reply.request().postDataJSON()).toMatchObject({customerId:first.id,sellerId:seller.id,expectedTotalVnd:'30000'});
    return invoice;
  };
  const quick=await checkout('Bán nhanh',sellerA);
  const regular=await checkout('Bán thường',sellerB);
  const vouchersBefore=(await api('/cashbook/vouchers?pageSize=100')).items;
  expect(vouchersBefore.filter((x:{sourceCode:string})=>[quick.code,regular.code].includes(x.sourceCode))
    .map((x:{amountVnd:string})=>x.amountVnd)).toEqual(['30000','30000']);
  await startCart('Bán giao hàng',second,sellerA);
  await page.getByLabel('Người nhận',{exact:true}).fill('Người nhận mẫu 172');
  await page.getByLabel('Điện thoại nhận').fill('0901720002');
  await page.getByLabel('Địa chỉ giao').fill('Địa chỉ mẫu giao hàng 172');
  await page.getByLabel('Phí giao hàng',{exact:true}).fill('3000');
  await expect(page.locator('.delivery-cod-total')).toContainText('33.000');
  await expect(page.getByLabel('Đã nhận tiền trước khi giao')).not.toBeChecked();
  await page.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  const [deliveryReply]=await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/api/v1/delivery-invoices')&&r.request().method()==='POST'),
    page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click()
  ]);
  expect(deliveryReply.status(),await deliveryReply.text()).toBe(200);
  const delivery=await deliveryReply.json();
  await expect(page.getByRole('status').filter({hasText:'Đã lập '+delivery.invoiceCode})).toBeVisible();
  expect(deliveryReply.request().postDataJSON()).toMatchObject({customerId:second.id,sellerId:sellerA.id,expectedTotalVnd:'33000',shippingVnd:'3000'});
  expect(deliveryReply.request().postDataJSON()).not.toHaveProperty('payments');

  // Scope selection uses the actual server snapshots, not intercepted/mocked responses.
  const report=reportScreen(page),{panel,lines,built}=report;
  const assertRows=(result:{data:{count:number;totalVnd:string;rows:{id:string;amountVnd:string}[]}},ids:string[],total:string)=>{
    expect(result.data).toMatchObject({count:ids.length,totalVnd:total});
    expect(result.data.rows.map(row=>row.id).sort()).toEqual([...ids].sort());
    expect(result.data.rows.map(row=>row.amountVnd)).toEqual(ids.map(()=> '30000'));
  };
  const ids=[quick.id,regular.id,delivery.invoiceId];
  await built(()=>page.goto('/reports/daily'));
  const firstLabel=buyerName+' · '+first.code,secondLabel=buyerName+' · '+second.code;
  const customers=await report.open('Khách hàng');
  await expect(customers.getByRole('button',{name:firstLabel,exact:true})).toHaveCount(1);await expect(customers.getByRole('button',{name:secondLabel,exact:true})).toHaveCount(1);
  await page.keyboard.press('Escape');

  // Single seller A selects its POS and delivery (but not seller B).
  assertRows(await built(()=>report.pick('Nhân viên','Nhân viên mẫu A')),[quick.id,delivery.invoiceId],'60000');
  const both=await built(()=>report.pick('Nhân viên','Nhân viên mẫu A','Nhân viên mẫu B'));
  expect(both.input.sellerIds).toEqual([sellerA.id,sellerB.id]);
  assertRows(both,ids,'90000');
  await expect(report.total.first()).toContainText('90.000');
  const codRow=both.data.rows.find((row:{id:string})=>row.id===delivery.invoiceId);
  expect(codRow).toMatchObject({label:'Hóa đơn giao hàng',source:{kind:'shipment',id:delivery.id},values:['0','30000','0','0','0']});

  // Duplicate customer names are independently selectable; seller OR AND customer ID.
  const shown=(code:string)=>lines.filter({hasText:code});
  const firstOnly=await built(()=>report.customer(firstLabel,first.code));
  expect(firstOnly.input).toMatchObject({customerId:first.id,sellerIds:[sellerA.id,sellerB.id]});
  assertRows(firstOnly,[quick.id,regular.id],'60000');
  await expect(shown(quick.code)).toBeVisible();await expect(shown(regular.code)).toBeVisible();
  await expect(shown(delivery.invoiceCode)).toHaveCount(0);
  const secondOnly=await built(()=>report.customer(secondLabel,second.code));
  expect(secondOnly.input.customerId).toBe(second.id);
  assertRows(secondOnly,[delivery.invoiceId],'30000');
  await expect(shown(delivery.invoiceCode)).toBeVisible();
  await expect(shown(quick.code)).toHaveCount(0);await expect(shown(regular.code)).toHaveCount(0);
  await built(()=>panel.getByRole('button',{name:'Xóa bộ lọc'}).click());
  await built(()=>report.pick('Nhân viên','Nhân viên mẫu A','Nhân viên mẫu B'));

  const saleMethod=panel.getByLabel('Phương thức bán hàng'),paymentMethod=panel.getByLabel('Phương thức thanh toán');
  assertRows(await built(()=>saleMethod.selectOption('POS')),[quick.id,regular.id],'60000');
  assertRows(await built(()=>saleMethod.selectOption('DELIVERY')),[delivery.invoiceId],'30000');
  const codNotCash=await built(()=>paymentMethod.selectOption('CASH'));
  expect(codNotCash.data).toMatchObject({count:0,totalVnd:'0'});
  await expect(page.getByText('Không có dữ liệu trong kỳ.')).toBeVisible();
  assertRows(await built(()=>saleMethod.selectOption('')),[quick.id,regular.id],'60000');
  assertRows(await built(()=>paymentMethod.selectOption('')),ids,'90000');

  // Mỗi nhóm báo cáo là một trang riêng nên bộ lọc về mặc định; phương thức thanh toán chỉ có ở Cuối ngày.
  await built(()=>paymentMethod.selectOption('CASH'));
  const switched=await built(()=>report.section('Bán hàng'));
  expect(switched.input.report).toBe('SALES_TIME');
  for(const key of ['sellerIds','paymentMethod'])expect(switched.input).not.toHaveProperty(key);
  await expect(paymentMethod).toHaveCount(0);
  assertRows(await built(()=>report.pick('Nhân viên','Nhân viên mẫu A','Nhân viên mẫu B')),ids,'90000');
  assertRows(await built(()=>saleMethod.selectOption('POS')),[quick.id,regular.id],'60000');
  assertRows(await built(()=>saleMethod.selectOption('DELIVERY')),[delivery.invoiceId],'30000');
  assertRows(await built(()=>saleMethod.selectOption('')),ids,'90000');

  await built(()=>report.customer(firstLabel,first.code));
  const goods=await built(()=>report.section('Hàng hóa'));
  expect(goods.input.report).toBe('GOODS_SALES');
  for(const key of ['customerId','sellerIds','creatorIds','saleMethod','paymentMethod'])expect(goods.input).not.toHaveProperty(key);
  await expect(panel.getByRole('button',{name:/^Khách hàng /})).toHaveCount(0);await expect(saleMethod).toHaveCount(0);
  await expect(panel.getByRole('button',{name:/^Nhân viên /})).toHaveCount(0);

  // Delivery is still COD outstanding; report reads and uncollected COD do not add a voucher.
  const vouchersAfter=(await api('/cashbook/vouchers?pageSize=100')).items;
  expect(vouchersAfter).toEqual(vouchersBefore);
});
