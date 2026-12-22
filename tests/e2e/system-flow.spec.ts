import {expect,test} from '@playwright/test';
import {randomUUID} from 'node:crypto';

const session=process.env.MYA_SYSTEM_E2E_SESSION;
test.skip(!session,'Requires the isolated system browser fixture');

test('real receipt through POS, delivery COD, POS return and reconciled daily report',async({page,baseURL})=>{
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

  await page.goto('/orders/pos');
  await page.getByLabel('Hàng hóa (F3)',{exact:true}).fill('SYS-E2E');
  await page.getByRole('button',{name:/SYS-E2E.*System fixture/}).click();
  await page.getByLabel('Số lượng',{exact:true}).fill('2');
  await page.getByLabel('Tiền mặt khách đưa').fill('60000');
  await page.getByLabel(/Xác nhận khoản tiền đã nhận/).check();
  await page.getByRole('button',{name:'Ghi nhận hóa đơn'}).click();
  const sold=page.getByRole('status').filter({hasText:'Đã lưu HD'});
  await expect(sold).toBeVisible();
  const invoice=(await sold.textContent())?.match(/HD\d+/u)?.[0];expect(invoice).toBeTruthy();
  expect(await balance()).toBe(8);

  await page.goto('/orders/shipments');
  await page.getByRole('link',{name:'Bán giao hàng',exact:true}).click();
  await page.getByRole('button',{name:/SYS-E2E.*System fixture/}).click();
  await page.getByLabel('Khách hàng (F4)').fill('KH-SYS-E2E');
  await page.getByRole('button',{name:/KH-SYS-E2E.*Customer fixture/}).click();
  await page.getByLabel('Người nhận',{exact:true}).fill('Receiver fixture');
  await page.getByLabel('Điện thoại nhận').fill('0902000110');
  await page.getByLabel('Địa chỉ giao').fill('Address fixture');
  await page.getByLabel('Phí giao hàng',{exact:true}).fill('3000');
  await page.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  await page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  const notice=page.getByRole('status').filter({hasText:'Đã lập'});
  await expect(notice).toContainText('Vận đơn VD');
  const delivery=(await notice.textContent())?.match(/VD\d+/u)?.[0];expect(delivery).toBeTruthy();
  expect(await balance()).toBe(8);
  await page.goto('/orders/shipments');
  await page.getByRole('button',{name:delivery!,exact:true}).click();
  const move=async(next:string)=>{
    await page.getByLabel('Hành động').selectOption({label:next});
    await page.getByLabel('Xác nhận cập nhật').check();
    await page.getByRole('button',{name:'Lưu trạng thái'}).click();
    await expect(page.getByRole('heading',{name:delivery+' · '+next})).toBeVisible();
  };
  await move('Đang lấy hàng');await move('Đã lấy hàng');expect(await balance()).toBe(7);
  await move('Đang giao hàng');await move('Giao thành công');
  await page.getByRole('link',{name:'Xác nhận COD',exact:true}).click();
  await page.getByRole('button',{name:new RegExp(delivery!)}).click();
  await page.getByLabel('Tài khoản nhận').selectOption({label:'Bank fixture'});
  await page.getByLabel('Tham chiếu đối soát').fill('SYS-COD-FIXTURE');
  await page.getByLabel('Tiền thực vào quỹ '+delivery).fill('30000');
  await page.getByLabel('Phí hãng đã trừ '+delivery).fill('3000');
  await page.getByLabel('Xác nhận đã thực nhận các khoản trên').check();
  await page.getByRole('button',{name:'Ghi COD vào Sổ quỹ'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi nhận COD'})).toBeVisible();
  expect(await balance()).toBe(7);

  // Return from the POS invoice, not the delivered COD invoice. The latter remains a distinct 151.3 dependency.
  await page.goto('/orders/sales-returns');
  await page.getByText('Kiểm tra hóa đơn gốc',{exact:true}).click();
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
  await page.getByRole('button',{name:returnCode!,exact:true}).click();
  await page.getByRole('button',{name:'Lịch sử thanh toán'}).click();
  await page.getByLabel('Phiếu thu nguồn').selectOption({index:1});
  await page.getByLabel('Số tiền đã hoàn (VND)').fill('30000');
  await page.getByLabel('Lý do hoàn').fill('Fixture refund');
  await page.getByLabel('Đã trả tiền thực tế qua quỹ của phiếu thu gốc').check();
  await page.getByRole('button',{name:'Ghi phiếu chi'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi phiếu chi PC'})).toBeVisible();

  const entries=(await get('/cashbook/vouchers')).items as {sourceCode:string;sourceKind:string;amountVnd:string}[];
  expect(entries.filter(i=>i.sourceCode===delivery).map(i=>[i.sourceKind,i.amountVnd])).toEqual(expect.arrayContaining([['DELIVERY_COD','33000'],['DELIVERY_COD_FEE','-3000']]));
  expect(entries.filter(i=>i.sourceCode===returnCode).map(i=>[i.sourceKind,i.amountVnd])).toEqual([['POS_RETURN','-30000']]);
  expect(entries.reduce((sum,r)=>sum+BigInt(r.amountVnd),0n)).toBe(60000n);
  expect((await ledger()).map((row:{kind:string;delta:number;after:number})=>[row.kind,row.delta,row.after])).toEqual([
    ['SALES_RETURN',1,8],['PICKUP',-1,7],['POS_SALE',-2,8],['RECEIPT',10,10],
  ]);
  await page.goto('/reports');
  await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
  await expect(page.getByText('Doanh thu thuần cả kỳ:',{exact:false})).toContainText('60.000');
  await expect(page.getByRole('rowheader',{name:returnCode!})).toBeVisible();
});
