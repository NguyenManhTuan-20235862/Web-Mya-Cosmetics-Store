import {expect,test} from '@playwright/test';

const id='17000000-0000-4000-8000-000000000001';
const updated='2026-12-03T18:00:00Z'; // Vietnam has already entered 04/12.
const overview={from:'2026-11-28',to:'2026-12-04',asOf:updated,alerts:{failed:1,returnPending:0,late:1},rows:[
  {state:'DELIVERY_RETRY',count:1,codVnd:'10000',shippingVnd:'0',codReceivedVnd:null},
],totals:{count:1,codVnd:'10000',shippingVnd:'0',codReceivedVnd:null}};
const old={id,code:'VD170OLD',invoiceCode:'HD170OLD',state:'DELIVERY_RETRY',createdAt:'2026-11-01T00:00:00Z',codVnd:'10000',shippingVnd:'0'};

for(const width of [390,768,1440])test('170.1 period, stale data, backlog link; 170.2 AND advanced shipment filters '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.clock.setFixedTime(new Date(updated));
  let fail=false;
  const queries:URLSearchParams[]=[];
  const periods:URLSearchParams[]=[];
  await page.route('**/api/v1/**',route=>{
    const url=new URL(route.request().url()),path=url.pathname.replace('/api/v1/','');
    if(path==='session')return route.fulfill({json:{id,role:'ADMIN',displayName:'Quản trị',permissions:[],enabledModules:['goods','sales','reports']}});
    if(path==='delivery/overview'){
      periods.push(url.searchParams);
      return fail?route.fulfill({status:503,json:{detail:'Lỗi thử tải'}}):route.fulfill({json:{...overview,from:url.searchParams.get('from')??overview.from,to:url.searchParams.get('to')??overview.to}});
    }
    if(path==='shipments/'+id)return route.fulfill({json:{...old,invoiceId:id,invoiceStatus:'PROCESSING',version:1,creatorName:'Quản trị',customerName:'Khách cũ',recipient:'Khách cũ',phone:'0900000000',address:'Địa chỉ cũ',codRemainingVnd:'10000',cancellable:false,allowed:[],lines:[],events:[],assignmentHistory:[],returnItems:[],payments:[]}});
    if(path==='shipments'){
      queries.push(url.searchParams);
      return route.fulfill({json:{items:[old],total:1,page:1,pageSize:20}});
    }
    if(path==='invoices/filter-options')return route.fulfill({json:{creators:[]}});
    if(path.startsWith('sales-list-preferences'))return route.fulfill({status:404,json:{}});
    if(path==='sellers')return route.fulfill({json:[]});
    return route.fulfill({status:404,json:{detail:'Không có dữ liệu mẫu'}});
  });
  await page.goto('/orders/delivery');
  const period=page.getByLabel('Kỳ nhanh');
  await expect(period).toHaveValue('LAST_7');
  await expect(page.getByLabel('Từ ngày')).toHaveValue('2026-11-28');
  await expect(page.getByLabel('Đến ngày')).toHaveValue('2026-12-04');
  expect(await period.locator('option').count()).toBe(6);
  for(const [option,from,to] of [['YESTERDAY','2026-12-03','2026-12-03'],['LAST_MONTH','2026-11-01','2026-11-30'],['THIS_MONTH','2026-12-01','2026-12-04'],['TODAY','2026-12-04','2026-12-04']]){
    await period.selectOption(option);
    await expect.poll(()=>periods.at(-1)?.get('from')).toBe(from);
    expect(periods.at(-1)?.get('to')).toBe(to);
  }
  // Link kỳ nhanh lưu từ hôm trước phải tính lại theo hôm nay, không dùng ngày cũ trong link.
  await page.goto('/orders/delivery?period=TODAY&from=2026-01-01&to=2026-01-01');
  await expect(period).toHaveValue('TODAY');
  await expect(page.getByLabel('Từ ngày')).toHaveValue('2026-12-04');
  await expect.poll(()=>periods.at(-1)?.get('from')).toBe('2026-12-04');
  await period.selectOption('CUSTOM');
  await page.getByLabel('Từ ngày').fill('2026-12-02');
  await expect.poll(()=>periods.at(-1)?.get('from')).toBe('2026-12-02');
  await expect(page.getByLabel('Đến ngày')).toHaveValue('2026-12-04');
  await expect(page.getByRole('button',{name:'Làm mới'})).toBeEnabled();
  await expect(page.getByText(/cập nhật lúc/)).toBeVisible();
  await expect(page.getByText('Chưa có dữ liệu',{exact:true}).first()).toBeVisible();
  // AC-DEL-14: navigate a status within the selected period, view detail, then return.
  const chart=page.getByRole('region',{name:'Biểu đồ trạng thái vận đơn'});
  await chart.getByRole('link',{name:/Chờ giao lại/}).last().click();
  await expect(page.getByRole('button',{name:'VD170OLD',exact:true})).toBeVisible();
  expect(queries.at(-1)?.get('state')).toBe('DELIVERY_RETRY');
  expect(queries.at(-1)?.get('from')).toBe('2026-12-02');
  expect(queries.at(-1)?.get('to')).toBe('2026-12-04');
  await page.getByRole('button',{name:'VD170OLD',exact:true}).click();
  await expect(page.getByRole('region',{name:'Chi tiết vận đơn'})).toContainText('VD170OLD');
  await page.goBack();
  await expect(period).toHaveValue('CUSTOM');
  await expect(page.getByLabel('Từ ngày')).toHaveValue('2026-12-02');
  await expect(page.getByLabel('Đến ngày')).toHaveValue('2026-12-04');
  await expect(chart.getByRole('link',{name:/Chờ giao lại/}).last()).toHaveAttribute('href','/orders/shipments?state=DELIVERY_RETRY&from=2026-12-02&to=2026-12-04');
  await expect(page.getByRole('button',{name:'Làm mới'})).toBeEnabled();
  const stamp=await page.getByText(/cập nhật lúc/).textContent();
  fail=true;
  await page.getByRole('button',{name:'Làm mới'}).click();
  await expect(page.getByRole('alert')).toContainText('Lỗi thử tải',{timeout:15000});
  await expect(page.getByText(/cập nhật lúc/)).toHaveText(stamp!);
  await expect(page.getByRole('link',{name:/Giao thất bại chưa xử lý/})).toContainText('1');
  await page.getByRole('link',{name:/Giao thất bại chưa xử lý/}).click();
  await expect(page.getByRole('button',{name:'VD170OLD',exact:true})).toBeVisible();
  expect(queries.at(-1)?.get('alert')).toBe('failed');expect(queries.at(-1)?.get('alertAsOf')).toBe(updated);
  expect(queries.at(-1)?.has('from')).toBe(false);expect(queries.at(-1)?.has('to')).toBe(false);
  await page.getByRole('button',{name:'Tìm nâng cao'}).click();
  await page.getByLabel('Tên khách hàng',{exact:true}).fill('khach cu');
  await page.getByLabel('Mã hóa đơn',{exact:true}).fill('HD170OLD');
  await page.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
  await expect.poll(()=>queries.at(-1)?.get('customerName')).toBe('khach cu');
  expect(queries.at(-1)?.get('invoiceCode')).toBe('HD170OLD');
  expect(queries.at(-1)?.get('alert')).toBe('failed');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
