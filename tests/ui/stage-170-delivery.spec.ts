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
    if(path==='shipments/'+id)return route.fulfill({json:{...old,invoiceId:id,invoiceStatus:'PROCESSING',version:1,creatorName:'Quản trị',customerName:'Khách cũ',recipient:'Khách cũ',phone:'0900000000',address:'Địa chỉ cũ',totalVnd:'10000',codRemainingVnd:'10000',cancellable:false,allowed:[],lines:[],events:[],assignmentHistory:[],returnItems:[],payments:[]}});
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
  const period=page.getByRole('button',{name:/^Thời gian tạo đơn/});
  const pick=async(name:string)=>{await period.click();await page.getByRole('dialog',{name:'Thời gian tạo đơn'}).getByRole('button',{name,exact:true}).click();};
  const last=()=>[periods.at(-1)?.get('from'),periods.at(-1)?.get('to')];
  await expect(period).toContainText('7 ngày qua');
  await expect.poll(last).toEqual(['2026-11-28','2026-12-04']);
  await period.click();
  await expect(page.getByRole('dialog',{name:'Thời gian tạo đơn'}).getByRole('button')).toHaveText(['Hôm nay','Hôm qua','7 ngày qua','Tháng này','Tháng trước','Tùy chọn']);
  await page.keyboard.press('Escape');
  for(const [option,from,to] of [['Hôm qua','2026-12-03','2026-12-03'],['Tháng trước','2026-11-01','2026-11-30'],['Tháng này','2026-12-01','2026-12-04'],['Hôm nay','2026-12-04','2026-12-04']] as const){
    await pick(option);
    await expect.poll(last).toEqual([from,to]);
  }
  // Link kỳ nhanh lưu từ hôm trước phải tính lại theo hôm nay, không dùng ngày cũ trong link.
  await page.goto('/orders/delivery?period=TODAY&from=2026-01-01&to=2026-01-01');
  await expect(period).toContainText('Hôm nay');
  await expect.poll(last).toEqual(['2026-12-04','2026-12-04']);
  await pick('Tùy chọn');
  const custom=page.getByRole('dialog',{name:'Thời gian tạo đơn'});
  await custom.getByLabel('Từ ngày:').fill('2026-12-02');
  await custom.getByRole('button',{name:'Áp dụng',exact:true}).click();
  await expect.poll(last).toEqual(['2026-12-02','2026-12-04']);
  await expect(period).toContainText('02/12/2026 - 04/12/2026');
  const refresh=page.getByRole('button',{name:/^Cập nhật lúc/});
  await expect(refresh).toBeEnabled();
  const states=page.getByRole('region',{name:'Thống kê đơn giao và thu chi'});
  await expect(states.locator('.work-total [data-label="COD đã thu"]')).toHaveText('—');
  // AC-DEL-14: navigate a status within the selected period, view detail, then return.
  const chart=page.getByRole('region',{name:'Tỉ lệ theo trạng thái'});
  const retry=chart.getByRole('list',{name:'Chú thích biểu đồ'}).getByRole('link',{name:/Chờ giao lại/});
  await retry.click();
  await expect(page.getByText('VD170OLD',{exact:true})).toBeVisible();
  expect(queries.at(-1)?.get('state')).toBe('DELIVERY_RETRY');
  expect(queries.at(-1)?.get('from')).toBe('2026-12-02');
  expect(queries.at(-1)?.get('to')).toBe('2026-12-04');
  await page.getByRole('link',{name:'VD170OLD',exact:true}).click();
  await expect(page.getByRole('region',{name:'Chi tiết vận đơn'})).toContainText('VD170OLD');
  await page.goBack();await page.goBack();
  await expect(period).toContainText('02/12/2026 - 04/12/2026');
  await expect(retry).toHaveAttribute('href',/^\/orders\/delivery\/details\?.*from=2026-12-02&to=2026-12-04&state=DELIVERY_RETRY$/);
  await expect(refresh).toBeEnabled();
  const stamp=await refresh.textContent();
  fail=true;
  await refresh.click();
  await expect(page.getByRole('alert')).toContainText('Lỗi thử tải',{timeout:15000});
  await expect(refresh).toHaveText(stamp!);
  const failed=page.getByRole('region',{name:'Đơn hàng cần xử lý'}).getByRole('listitem').filter({hasText:'Đơn hàng giao thất bại'});
  await expect(failed.locator('strong')).toHaveText('1');
  await failed.getByRole('link').click();
  await expect(page.getByRole('button',{name:'VD170OLD',exact:true})).toBeVisible();
  expect(queries.at(-1)?.get('alert')).toBe('failed');expect(queries.at(-1)?.get('alertAsOf')).toBe(updated);
  expect(queries.at(-1)?.has('from')).toBe(false);expect(queries.at(-1)?.has('to')).toBe(false);
  await page.getByRole('button',{name:'Tìm nâng cao'}).click();
  await page.getByLabel('Theo tên khách hàng',{exact:true}).fill('khach cu');
  await page.getByLabel('Theo mã hóa đơn',{exact:true}).fill('HD170OLD');
  await page.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
  await expect.poll(()=>queries.at(-1)?.get('customerName')).toBe('khach cu');
  expect(queries.at(-1)?.get('invoiceCode')).toBe('HD170OLD');
  expect(queries.at(-1)?.get('alert')).toBe('failed');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
