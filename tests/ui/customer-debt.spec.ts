import {expect,test} from '@playwright/test';

const id='e236489b-8088-4fd7-b7ae-5fb168c71de7',invoiceId='b236489b-8088-4fd7-b7ae-5fb168c71de7';
const account='a236489b-8088-4fd7-b7ae-5fb168c71de7';
const customer={id,code:'KH001',name:'Khách thử',active:true,createdAt:'2026-12-19T08:00:00Z'};
test('Admin opens real customer workspace, can collect FIFO, and sees the resulting debt history',async({page})=>{
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'debt-admin',role:'ADMIN',displayName:'Admin',permissions:[],cashbookWorkspace:true}}));
  await page.route('**/api/v1/customers/search',route=>route.fulfill({json:{page:1,pageSize:20,total:1,items:[customer]}}));
  await page.route('**/api/v1/sales-list-preferences/CUSTOMER',route=>route.fulfill({json:{columns:['code','name'],availableColumns:['code','name'],defaultColumns:['code','name']}}));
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
  await page.getByRole('tab',{name:'Nợ cần thu từ khách',exact:true}).click();
  const debt=page.getByRole('region',{name:'Công nợ và lịch sử mua trả'});
  await expect(debt).toContainText('Chưa xác nhận số dư đầu kỳ');
  await expect(debt.getByRole('region',{name:'COD theo vận đơn'})).toContainText('VD001');
  const size=page.viewportSize()!;await page.setViewportSize({width:390,height:844});
  for(const name of ['COD theo vận đơn','Lịch sử công nợ'])
    expect(await debt.getByRole('region',{name}).evaluate(el=>el.scrollWidth<=el.clientWidth),name).toBe(true);
  await page.setViewportSize(size);
  await debt.getByRole('button',{name:'Thanh toán',exact:true}).click();
  const form=page.getByRole('dialog',{name:'Thanh toán'});
  await form.getByRole('textbox',{name:/^Số tiền/}).fill('10000');
  await expect(form.getByRole('textbox',{name:/^Số tiền/})).toHaveValue('10.000');
  await form.getByLabel('Ghi chú').fill('Thu thử');
  await form.getByLabel('Phương thức thanh toán').selectOption(account);
  await form.getByRole('button',{name:'Tạo phiếu thu',exact:true}).click();
  await expect(form).toHaveCount(0);
  await expect(debt.getByRole('status')).toContainText('Đã thu nợ PT001');
  await expect(debt.getByRole('row',{name:/PT001/})).toBeVisible();
  await expect(debt.getByRole('button',{name:'Thanh toán',exact:true})).toBeDisabled();
});

test('CUS-AC029 filters history by source group and date at 390, 768 and 1440 without changing running balances or summary',async({page})=>{
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'debt-admin',role:'ADMIN',displayName:'Admin',permissions:[],cashbookWorkspace:true}}));
  await page.route('**/api/v1/customers/search',route=>route.fulfill({json:{page:1,pageSize:20,total:1,items:[customer]}}));
  await page.route('**/api/v1/sales-list-preferences/CUSTOMER',route=>route.fulfill({json:{columns:['code','name'],availableColumns:['code','name'],defaultColumns:['code','name']}}));
  await page.route('**/api/v1/customers/'+id,route=>route.fulfill({json:{...customer,version:1,creatorName:'Admin',profileAddressReady:false}}));
  await page.route('**/api/v1/customers/*/addresses',route=>route.fulfill({json:{items:[],version:1}}));
  const events=[
    {code:'OPEN1',kind:'OPENING',amountVnd:'10000',balanceVnd:'10000',group:'ADJUSTMENT'},
    {code:'HD1',kind:'SALE',amountVnd:'30000',balanceVnd:'40000',group:'SALE'},
    {code:'PT1',kind:'SALE_PAYMENT',amountVnd:'-20000',balanceVnd:'20000',group:'PAYMENT'},
    {code:'TH1',kind:'RETURN',amountVnd:'-5000',balanceVnd:'15000',group:'RETURN'},
    {code:'PC1',kind:'REFUND',amountVnd:'1000',balanceVnd:'16000',group:'RETURN'},
    {code:'HD2',kind:'DELIVERY_SALE',amountVnd:'10000',balanceVnd:'26000',group:'SALE'},
    {code:'PT2',kind:'DELIVERY_COD',amountVnd:'-4000',balanceVnd:'22000',group:'PAYMENT'},
    {code:'VD2',kind:'DELIVERY_CARRIER_SHORTFALL',amountVnd:'-6000',balanceVnd:'16000',group:'ADJUSTMENT'},
    {code:'DC1',kind:'ADJUSTMENT',amountVnd:'-2000',balanceVnd:'14000',group:'ADJUSTMENT'},
  ];
  const lastQuery:{value:URLSearchParams|null}={value:null};
  await page.route(new RegExp('/api/v1/customers/'+id+'/debt(?:\\?.*)?$'),route=>{
    const query=new URL(route.request().url()).searchParams;lastQuery.value=query;
    const filtered=events.map((event,i)=>({...event,id:'fixture-'+event.code,postedAt:'2026-12-19T08:00:'+String(i).padStart(2,'0')+'Z'}))
      .filter(event=>(!query.has('kind')||query.get('kind')===event.group)&&(!query.has('from')||event.postedAt.slice(0,10)>=query.get('from')!));
    return route.fulfill({json:{scope:'POS_AND_DELIVERY',openingVerified:true,ledgerBalanceVnd:'14000',receivableVnd:'13000',
      carrierOutstandingVnd:'6000',carrierPendingVnd:'0',carrierDebtVnd:'6000',deliveryUnverified:false,deliveryInvoices:[],
      invoices:[{invoiceId,code:'HD1',postedAt:'2026-12-19T08:00:00Z',remainingVnd:'13000'}],unapplied:[],
      history:filtered.map(({code,kind,amountVnd,balanceVnd,id,postedAt})=>({code,kind,amountVnd,balanceVnd,id,postedAt}))}});
  });
  await page.setViewportSize({width:390,height:900});
  await page.goto('/customers');
  await page.getByRole('button',{name:'KH001',exact:true}).click();
  await page.getByRole('tab',{name:'Nợ cần thu từ khách',exact:true}).click();
  const debt=page.getByRole('region',{name:'Công nợ và lịch sử mua trả'});
  const kind=debt.getByRole('combobox',{name:'Loại giao dịch',exact:true});
  const history=debt.getByRole('table').filter({hasText:'Dư nợ khách hàng'});
  await expect(kind).toHaveValue('');
  await expect(kind.locator('option')).toHaveText(['Tất cả giao dịch','Bán hàng','Thanh toán','Trả hàng','Điều chỉnh']);
  const assertRows=async(group:string)=>{
    const expected=events.filter(event=>!group||event.group===group);
    await expect(history.locator('tbody tr')).toHaveCount(expected.length);
    await expect(history.locator('tbody th')).toHaveText(expected.map(row=>row.kind==='ADJUSTMENT'?'—':row.code));
    await expect(history.locator('tbody tr td:last-child')).toHaveText(expected.map(row=>BigInt(row.balanceVnd).toLocaleString('vi-VN')+' ₫'));
    await expect(debt.getByText('Nợ hiện tại',{exact:true}).locator('..')).toContainText('14.000');
    await expect(debt.getByText('Thu được tại quầy',{exact:true}).locator('..')).toContainText('13.000');
    await expect(debt.getByText('Nợ hãng đã xác nhận',{exact:true}).locator('..')).toContainText('6.000');
  };
  await assertRows('');
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    await expect(kind).toBeVisible();
    for(const group of ['PAYMENT','RETURN','ADJUSTMENT','SALE','']){
      const response=page.waitForResponse(r=>{
        const url=new URL(r.url());
        return url.pathname.endsWith('/'+id+'/debt')&&(url.searchParams.get('kind')??'')===group;
      });
      await kind.selectOption(group);await response;
      await expect.poll(()=>lastQuery.value?.get('kind')??'').toBe(group);
      await assertRows(group);
    }
    expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBe(width);
  }
  await kind.selectOption('PAYMENT');
  await assertRows('PAYMENT');
  await debt.getByLabel('Từ ngày',{exact:true}).fill('2026-12-20');
  await expect.poll(()=>lastQuery.value?.get('from')).toBe('2026-12-20');
  expect(lastQuery.value?.get('kind')).toBe('PAYMENT');
  await expect(debt.getByText('Không có giao dịch trong kỳ.',{exact:true})).toBeVisible();
  await expect(debt.getByText('Nợ hiện tại',{exact:true}).locator('..')).toContainText('14.000');
  await debt.getByLabel('Từ ngày',{exact:true}).fill('');
  await assertRows('PAYMENT');
});