import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {expect,test} from '@playwright/test';

const session=process.env.MYA_DELIVERY_E2E_SESSION;
test.skip(!session,'Requires the isolated delivery browser fixture');

test('lập vận đơn, bàn giao, giao thành công rồi mới ghi thu COD và phí hãng',async({context,page,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.goto('/orders/shipments');
  await page.getByRole('link',{name:'Bán giao hàng',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Bán giao hàng',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/DEL-E2E.*Hộp giao thử/}).click();
  await page.getByLabel('Khách hàng (F4)').fill('KH-E2E');
  await page.getByRole('button',{name:/KH-E2E.*Khách giao thử/}).click();
  await page.getByLabel('Người nhận',{exact:true}).fill('Người nhận thử');
  await page.getByLabel('Điện thoại nhận').fill('0902000110');
  await page.getByLabel('Địa chỉ giao').fill('Địa chỉ fixture');
  await page.getByLabel('Phí giao hàng',{exact:true}).fill('3000');
  await page.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  await page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  const saved=page.getByRole('status').filter({hasText:'Đã lập'});
  await expect(saved).toContainText('Vận đơn VD');
  const code=(await saved.textContent())?.match(/VD\d+/u)?.[0];
  expect(code).toBeTruthy();
  await page.goto('/orders/shipments');
  await page.getByRole('button',{name:code!,exact:true}).click();
  await page.getByLabel('Người giao nội bộ').selectOption({label:'Nhân viên giao thử'});
  await page.getByRole('button',{name:'Lưu phân công'}).click();
  await expect(page.getByRole('heading',{name:'Lịch sử phân công'})).toBeVisible();
  await page.getByRole('checkbox',{name:'Chọn '+code}).check();
  await page.getByRole('button',{name:'Xuất file'}).click();
  const downloading=page.waitForEvent('download');
  await page.getByRole('button',{name:'Tải xuống'}).click();
  expect((await downloading).suggestedFilename()).toMatch(/^VanDon.*\.xlsx$/u);
  async function move(next:string) {
    await page.getByLabel('Hành động').selectOption({label:next});
    await page.getByLabel('Xác nhận cập nhật').check();
    await page.getByRole('button',{name:'Lưu trạng thái'}).click();
    await expect(page.locator('.work-detail-head').filter({hasText:'Vận đơn '+code})).toContainText(next);
  }
  await move('Đang lấy hàng');await move('Đã lấy hàng');await move('Đang giao hàng');await move('Giao thành công');
  await expect(page.getByText(/COD đã xác nhận\s*0\s*₫/u)).toBeVisible();
  await page.getByRole('link',{name:'Xác nhận COD',exact:true}).click();
  await page.getByRole('button',{name:new RegExp('^'+code+' ')}).click();
  await page.getByLabel('Tài khoản nhận').selectOption({label:'Ngân hàng giao thử'});
  await page.getByLabel('Tham chiếu đối soát').fill('FIXTURE-COD-E2E');
  await page.getByLabel('Tiền thực vào quỹ '+code).fill('30000');
  await page.getByLabel('Phí hãng đã trừ '+code).fill('3000');
  await page.getByLabel('Xác nhận đã thực nhận các khoản trên').check();
  await page.getByRole('button',{name:'Ghi COD vào Sổ quỹ'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi nhận COD'})).toBeVisible();
  await page.goto('/orders/delivery');
  const chart=page.getByRole('region',{name:'Biểu đồ trạng thái vận đơn'});
  await expect(chart).toBeVisible();
  const legend=chart.getByRole('list').getByRole('link',{name:/Giao thành công/});
  await expect(legend).toContainText('100%');
  await chart.getByLabel('Tiêu chí').selectOption('codVnd');
  await expect(legend).toContainText(/33[.\s]000/u);
  await chart.getByLabel('Tiêu chí').selectOption('shippingVnd');
  await expect(legend).toContainText(/3[.\s]000/u);
  await legend.click();
  await expect(page).toHaveURL(/state=DELIVERED/);
  await expect(page.getByRole('button',{name:code!,exact:true})).toBeVisible();
  await page.goto('/orders/delivery');
  await page.getByLabel('Đến ngày').fill('2090-01-02');
  await expect(page).toHaveURL(/to=2090-01-02/);
  await expect(page.getByLabel('Đến ngày')).toHaveValue('2090-01-02');
  await page.getByLabel('Từ ngày').fill('2090-01-01');
  await expect(page.getByText('Không có giá trị trong kỳ cho tiêu chí này.')).toBeVisible();
  await expect(page.getByText('Không có vận đơn trong kỳ.')).toBeVisible();
  const vouchers=await page.request.get(baseURL+'/api/v1/cashbook/vouchers');
  expect(vouchers.ok()).toBeTruthy();
  const items=(await vouchers.json()).items as {sourceCode:string;sourceKind:string;amountVnd:string}[];
  expect(items.filter(i=>i.sourceCode===code).map(i=>[i.sourceKind,i.amountVnd])).toEqual(expect.arrayContaining([
    ['DELIVERY_COD','33000'],['DELIVERY_COD_FEE','-3000'],
  ]));
});

test('165.1 quyền Staff giao hàng và nhận trả, Admin hoàn tiền',async({context,page,baseURL})=>{
  const staffSession=process.env.MYA_DELIVERY_E2E_STAFF_SESSION!,staffId=process.env.MYA_DELIVERY_E2E_STAFF_ID!;
  const login=async(value:string)=>{await context.clearCookies();await context.addCookies([{name:'mya_session',value,url:baseURL!}]);};
  await login(session!);
  const grantPath=baseURL+'/api/v1/users/'+staffId+'/permissions';
  const initial=await page.request.get(grantPath);expect(initial.ok()).toBeTruthy();
  const grants=['product.view','product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.view','invoice.create','shipment.view','shipment.create','shipment.process','sales_return.view','sales_return.create'];
  const grant=await page.request.put(grantPath,{headers:{origin:baseURL!},data:{version:(await initial.json()).version,permissions:grants}});
  expect(grant.ok()).toBeTruthy();
  await login(staffSession);
  await page.goto('/orders/shipments');
  await expect(page.getByRole('link',{name:'Xác nhận COD',exact:true})).toHaveCount(0);
  await page.getByRole('link',{name:'Bán giao hàng',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Bán giao hàng',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/DEL-E2E.*Hộp giao thử/}).click();
  await page.getByLabel('Khách hàng (F4)').fill('KH-E2E');
  await page.getByRole('button',{name:/KH-E2E.*Khách giao thử/}).click();
  await page.getByLabel('Người nhận',{exact:true}).fill('Người nhận thử');
  await page.getByLabel('Điện thoại nhận').fill('0902000110');
  await page.getByLabel('Địa chỉ giao').fill('Địa chỉ fixture');
  await page.getByLabel('Phí giao hàng',{exact:true}).fill('3000');
  await expect(page.getByLabel('Đã nhận tiền trước khi giao')).toHaveCount(0);
  await page.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  await page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  const saved=page.getByRole('status').filter({hasText:'Đã lập'});
  await expect(saved).toContainText('Vận đơn VD');
  const code=(await saved.textContent())?.match(/VD\d+/u)?.[0];
  expect(code).toBeTruthy();
  await page.goto('/orders/shipments');
  await page.getByRole('button',{name:code!,exact:true}).click();
  for(const next of ['Đang lấy hàng','Đã lấy hàng','Đang giao hàng','Giao thành công']){
    await page.getByLabel('Hành động').selectOption({label:next});
    await page.getByLabel('Xác nhận cập nhật').check();
    await page.getByRole('button',{name:'Lưu trạng thái'}).click();
    await expect(page.locator('.work-detail-head').filter({hasText:'Vận đơn '+code})).toContainText(next);
  }
  const list=await page.request.get(baseURL+'/api/v1/shipments?q='+code);
  const shipment=(await list.json()).items[0];
  await login(session!);
  await page.goto('/orders/delivery/cod');
  await page.getByRole('button',{name:new RegExp('^'+code+' ')}).click();
  await page.getByLabel('Tài khoản nhận').selectOption({label:'Ngân hàng giao thử'});
  await page.getByLabel('Tham chiếu đối soát').fill('STAFF-COD-E2E');
  await page.getByLabel('Tiền thực vào quỹ '+code).fill('30000');
  await page.getByLabel('Phí hãng đã trừ '+code).fill('3000');
  await page.getByLabel('Xác nhận đã thực nhận các khoản trên').check();
  await page.getByRole('button',{name:'Ghi COD vào Sổ quỹ'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi nhận COD'})).toBeVisible();
  await login(staffSession);
  await page.goto('/orders/shipments?id='+shipment.id);
  const ret=page.getByRole('region',{name:'Trả hàng của đơn giao'});
  await ret.getByRole('spinbutton').fill('1');
  await ret.getByLabel('Lý do nhận trả').fill('Fixture staff return');
  await ret.getByLabel('Đã nhận và xác nhận hàng còn bán được').check();
  await ret.getByRole('button',{name:'Ghi nhận hàng trả'}).click();
  await expect(ret.getByRole('status').filter({hasText:'Đã ghi phiếu'})).toBeVisible();
  const returns=await page.request.get(baseURL+'/api/v1/sales-returns?pendingRefund=true');
  const returned=(await returns.json()).items.find((x:{shipmentId:string})=>x.shipmentId===shipment.id);
  expect(returned.pendingRefund).toBe(true);
  await login(session!);
  await page.goto('/orders/shipments?id='+shipment.id);
  const details=page.locator('details').filter({hasText:returned.code});
  await details.locator('summary').click();
  await details.getByLabel('Nguồn hoàn').selectOption({index:1});
  await details.getByLabel('Quỹ thực chi').selectOption({label:'Ngân hàng giao thử'});
  await details.getByLabel('Số tiền đã hoàn (VND)').fill('30000');
  await details.getByLabel('Lý do hoàn').fill('Fixture admin refund');
  await details.getByRole('checkbox').check();
  await details.getByRole('button',{name:'Ghi phiếu chi'}).click();
  await expect(details.getByText(/Còn phải hoàn 0/)).toBeVisible();
});


test('172.4 AC-DEL-36: đổi trạng thái tại Vận đơn, tải lại báo cáo và hóa đơn không đổi tiền kho',async({context,page,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  async function read(path:string){
    const response=await page.request.get(baseURL+'/api/v1/'+path);
    expect(response.ok()).toBeTruthy();
    return response.json();
  }
  // Read exact rows (not just net sums, which could conceal offsetting movements) from
  // the same disposable fixture used by the real browser/API. Never connect to dev data.
  const url=new URL(process.env.TEST_DATABASE_URL!);
  expect(url.hostname).toBe('127.0.0.1');
  expect(url.pathname).toBe('/mya_delivery_browser_test');
  const pg=createRequire(resolve('apps/server/package.json'))('pg');
  async function balances(){
    const db=new pg.Client({connectionString:url.href});
    await db.connect();
    try{
      const tables=['stock_balances','stock_movements','cashbook_cash_accounts','cashbook_cash_entries',
        'delivery_invoices','delivery_invoice_lines','delivery_cod_allocations',
        'sales_pos_receivables','customer_debt_receipts','customer_debt_allocations','customer_debt_adjustments'];
      const snapshot:Record<string,string>={};
      for(const table of tables){
        const {rows:[row]}=await db.query(`select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb)::text as data from ${table} t`);
        snapshot[table]=row.data;
      }
      return snapshot;
    }finally{await db.end();}
  }
  // Post a fresh delivery through the actual counter UI, leaving it in PENDING.
  await page.goto('/orders/shipments');
  await page.getByRole('link',{name:'Bán giao hàng',exact:true}).click();
  await page.getByRole('button',{name:/DEL-E2E.*Hộp giao thử/}).click();
  await page.getByLabel('Khách hàng (F4)').fill('KH-E2E');
  await page.getByRole('button',{name:/KH-E2E.*Khách giao thử/}).click();
  await page.getByLabel('Người nhận',{exact:true}).fill('Người nhận AC-DEL-36');
  await page.getByLabel('Điện thoại nhận').fill('0902000110');
  await page.getByLabel('Địa chỉ giao').fill('Địa chỉ fixture AC-DEL-36');
  await page.getByLabel('Phí giao hàng',{exact:true}).fill('3000');
  await page.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  await page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  const saved=page.getByRole('status').filter({hasText:'Đã lập'});
  await expect(saved).toContainText('Vận đơn VD');
  const code=(await saved.textContent())?.match(/VD\d+/u)?.[0];
  expect(code).toBeTruthy();
  const shipment=(await read('shipments?q='+code)).items[0];
  expect(shipment).toMatchObject({code,state:'PENDING',totalVnd:'33000',shippingVnd:'3000',codVnd:'33000'});
  expect(await read('invoices/'+shipment.invoiceId)).toMatchObject({shipmentId:shipment.id,shipmentState:'PENDING'});

  const overviewPath='/orders/delivery';
  const chart=page.getByRole('region',{name:'Biểu đồ trạng thái vận đơn'}).getByRole('list');
  const table=page.getByRole('region',{name:'Bảng theo trạng thái'});
  const stateRow=(label:string)=>table.getByRole('row').filter({has:page.getByRole('link',{name:label,exact:true})});
  await page.goto(overviewPath);
  await expect(stateRow('Chờ xử lý').getByRole('cell').nth(1)).toHaveText('1');
  await expect(chart.getByRole('link',{name:/Chờ xử lý/}).locator('strong')).toHaveText('1');
  const overviewBefore=await read('delivery/overview');
  expect(overviewBefore.rows.find((r:{state:string})=>r.state==='PENDING')).toMatchObject({count:1,codVnd:'33000',shippingVnd:'3000',codReceivedVnd:null});
  expect(overviewBefore.rows.find((r:{state:string})=>r.state==='PICKING')).toBeUndefined();
  const before=await balances();

  // PENDING -> PICKING is deliberately a non-financial transition, before stock pickup.
  await stateRow('Chờ xử lý').getByRole('link',{name:'Chờ xử lý',exact:true}).click();
  await expect(page).toHaveURL(/state=PENDING/);
  await page.getByRole('button',{name:code!,exact:true}).click();
  const update=page.getByLabel('Cập nhật vận đơn');
  await update.getByLabel('Hành động').selectOption('PICKING');
  await update.getByLabel('Xác nhận cập nhật').check();
  await update.getByRole('button',{name:'Lưu trạng thái'}).click();
  await expect(page.locator('.work-detail-head').filter({hasText:'Vận đơn '+code})).toContainText('Đang lấy hàng');

  // Re-read the overview, then refresh and follow the detailed Vận đơn report (DEC-172-002).
  await page.goto(overviewPath);
  await page.reload();
  await expect(stateRow('Đang lấy hàng').getByRole('cell').nth(1)).toHaveText('1');
  await expect(stateRow('Chờ xử lý')).toHaveCount(0);
  await expect(chart.getByRole('link',{name:/Đang lấy hàng/}).locator('strong')).toHaveText('1');
  await expect(chart.getByRole('link',{name:/Chờ xử lý/})).toHaveCount(0);
  const overviewAfter=await read('delivery/overview');
  expect(overviewAfter.totals).toEqual(overviewBefore.totals);
  expect(overviewAfter.rows.find((r:{state:string})=>r.state==='PICKING')).toMatchObject({count:1,codVnd:'33000',shippingVnd:'3000',codReceivedVnd:null});
  expect(overviewAfter.rows.find((r:{state:string})=>r.state==='PENDING')).toBeUndefined();
  await stateRow('Đang lấy hàng').getByRole('link',{name:'Đang lấy hàng',exact:true}).click();
  await expect(page).toHaveURL(/state=PICKING/);
  await page.reload();
  await expect(page.getByRole('button',{name:/^VD\d+$/u})).toHaveCount(1);
  const listRow=page.getByRole('row').filter({has:page.getByRole('button',{name:code!,exact:true})});
  await expect(listRow.getByText('Đang lấy hàng',{exact:true})).toBeVisible();
  expect((await read('shipments?state=PICKING')).items).toMatchObject([{id:shipment.id,code,state:'PICKING',invoiceId:shipment.invoiceId}]);
  expect((await read('shipments?state=PENDING')).items).toEqual([]);
  await page.getByRole('button',{name:code!,exact:true}).click();
  await expect(page.locator('.work-detail-head').filter({hasText:'Vận đơn '+code})).toContainText('Đang lấy hàng');
  expect(await read('shipments/'+shipment.id)).toMatchObject({id:shipment.id,state:'PICKING',version:shipment.version+1,
    invoiceId:shipment.invoiceId,totalVnd:'33000',codVnd:'33000',codReceivedVnd:'0'});

  // Reload the invoice, not its cached row, and compare the live shipment state and exact ID.
  await page.goto('/orders/invoices?id='+shipment.invoiceId+'&code='+shipment.invoiceCode);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Hóa đơn '+shipment.invoiceCode})).toBeVisible();
  const history=page.getByLabel('Chi tiết hóa đơn').locator('.delivery-steps details').first();
  await history.locator('summary').click();
  await expect(history.getByText('Đang lấy hàng',{exact:true})).toBeVisible();
  await expect(history.getByRole('link',{name:code!,exact:true})).toHaveAttribute('href','/orders/shipments?id='+shipment.id);
  expect(await read('invoices/'+shipment.invoiceId)).toMatchObject({shipmentId:shipment.id,shipmentState:'PICKING',totalVnd:'33000',shippingVnd:'3000'});
  expect(await balances()).toEqual(before);
});
