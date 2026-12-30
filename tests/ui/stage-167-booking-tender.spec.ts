import {expect,test} from '@playwright/test';
const id=(n:number)=>'16700000-0000-4000-8000-'+String(n).padStart(12,'0');
const one=id(1),two=id(2),fund=id(3),warehouse=id(4);
for(const width of [390,768,1440])test('AC-BOOK-37: nhận 303.300 từ tiền đưa 350.000, trả thừa 46.700 tại cọc và quầy ở '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  let deposited=false,completed=false;
  const deposits:Record<string,unknown>[]=[],sales:Record<string,unknown>[]=[];
  const row=(key:string,code:string,version:number,status:string)=>({id:key,code,status,version,canEdit:true,canConvert:status==='OPEN',customer:{id:id(5),code:'KH167',name:'Khách mẫu'},totalVnd:'303300',
    lines:[{productId:id(6),sku:'M167',name:'Son mẫu',unit:'thỏi',quantity:1,unitPriceVnd:'303300',netVnd:'303300'}]});
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'maker',displayName:'Admin',role:'ADMIN',enabledModules:['goods','stocktake','sales'],cashbookWorkspace:true,permissions:[]}}));
  await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false,version:1}}));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>{
    const wanted=new URL(r.request().url()).searchParams.get('id');
    const items=[row(one,'DH-CỌC',deposited?3:2,'OPEN'),row(two,'DH-QUẦY',completed?3:2,completed?'COMPLETED':'OPEN')].filter(item=>!wanted||item.id===wanted);
    return r.fulfill({json:{cashWarehouses:[{id:warehouse,name:'Kho mẫu'}],items,total:items.length,page:1,pageSize:20}});
  });
  const info=(version:number,amount:string)=>({version,canPost:true,availableVnd:amount,receipts:amount==='0'?[]:[{id:id(7),code:'PT167',accountId:fund,accountName:'Quỹ mẫu',amountVnd:amount,availableVnd:amount}],funds:[{id:fund,name:'Quỹ mẫu'}]});
  await page.route('**/api/v1/bookings/'+one+'/deposits',r=>{
    if(r.request().method()==='POST'){
      deposits.push(r.request().postDataJSON());deposited=true;
      return r.fulfill({status:201,json:{id:id(7),code:'PT167',accountId:fund,amountVnd:'303300'}});
    }
    return r.fulfill({json:info(deposited?3:2,deposited?'303300':'0')});
  });
  await page.route('**/api/v1/bookings/'+two+'/deposits',r=>r.fulfill({json:info(2,'0')}));
  await page.route('**/api/v1/bookings/'+two+'/confirm-local-pos',r=>{
    sales.push(r.request().postDataJSON());
    if(sales.length===1)return r.fulfill({status:503,json:{detail:'Mất phản hồi thử'}});
    completed=true;return r.fulfill({json:{id:id(8),code:'HD167',amount:'303300'}});
  });
  await page.goto('/orders/bookings');
  const depositCard=page.getByRole('article',{name:'Chi tiết phiếu đặt DH-CỌC'});
  await page.getByRole('button',{name:'DH-CỌC',exact:true}).click();
  await depositCard.getByRole('button',{name:'Đặt cọc',exact:true}).click();
  await depositCard.getByLabel('Quỹ nhận tiền cọc').selectOption(fund);
  await depositCard.getByLabel('Số tiền cọc (₫)').fill('303300');
  await depositCard.getByLabel('Lý do hoặc diễn giải').fill('Cọc mẫu');
  const given=depositCard.getByLabel('Tiền khách đưa (₫)'),confirm=depositCard.getByLabel('Xác nhận đã nhận đủ tiền cọc'),save=depositCard.getByRole('button',{name:'Ghi nhận cọc',exact:true});
  await expect(depositCard.getByText('Tiền thừa: 0 ₫',{exact:true})).toBeVisible();
  await given.fill('300000');await confirm.check();
  await expect(depositCard.getByText('Còn thiếu 3.300 ₫',{exact:true})).toBeVisible();
  await expect(save).toBeDisabled();
  await given.fill('350000');await confirm.check();
  await expect(depositCard.getByText('Tiền thừa: 46.700 ₫',{exact:true})).toBeVisible();
  await save.click();
  await expect.poll(()=>deposits.length).toBe(1);
  expect(deposits[0]).toEqual({requestId:expect.any(String),expectedVersion:2,note:'Cọc mẫu',confirmed:true,accountId:fund,amountVnd:'303300'});
  await expect(depositCard.getByText('Tiền cọc còn lại: 303.300 ₫')).toBeVisible();

  await page.goto('/orders/pos?booking='+two);
  const form=page.getByRole('complementary',{name:'Xử lý phiếu đặt'});
  const cash=form.getByLabel('Tiền mặt khách đưa'),button=form.getByRole('button',{name:'Tạo hóa đơn',exact:true});
  await expect(button).toBeEnabled(); // blank means exact payment
  await cash.fill('300000');
  await expect(form.getByText('Còn thiếu 3.300 ₫',{exact:true})).toBeVisible();
  await expect(button).toBeDisabled();
  await cash.fill('350000');await expect(form.getByText('Tiền thừa trả khách 46.700 ₫')).toBeVisible();
  await button.click();await expect(form.getByText('Mất phản hồi thử')).toBeVisible();
  // A different amount handed over still sends exactly the same financial
  // request, preserving the idempotency key across an uncertain response.
  await cash.fill('360000');await button.click();
  await expect(page.getByRole('heading',{name:/^Đã lập HD167 từ DH-QUẦY/})).toBeVisible();
  expect(sales[0]).toEqual({requestId:expect.any(String),expectedVersion:2,warehouseId:warehouse,receivedCashVnd:'303300'});
  expect(sales[1]).toEqual(sales[0]);
  expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
