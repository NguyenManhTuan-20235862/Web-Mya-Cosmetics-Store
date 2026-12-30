import {expect,test,type Page} from '@playwright/test';

const session={enabledModules:['goods','stocktake','sales','reports'],id:'admin',displayName:'Admin',role:'ADMIN',permissions:['product.view'],cashbookWorkspace:true};
async function mock(page:Page) {
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:session}));
}

for(const width of [390,768,1440]){
  test('170.2 AC-BOOK-21 retains read-only deposit history for closed booking '+width,async({page})=>{
    await page.setViewportSize({width,height:900});await mock(page);
    const id='booking-170',fund='fund',receipt='receipt',refund='refund';
    await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>r.fulfill({json:{items:[{id,code:'DH170',status:'CANCELLED',version:3,
      canConvert:false,canConvertDelivery:false,canEdit:false,customer:{id:'buyer',name:'Khách mẫu',code:'KH170'},totalVnd:'100000',
      lines:[{productId:'p',sku:'SKU170',name:'Son mẫu',unit:'thỏi',quantity:1,unitPriceVnd:'100000',netVnd:'100000'}]}],total:1,page:1,pageSize:20,cashWarehouses:[]}}));
    let writes=0;
    await page.route('**/api/v1/bookings/'+id+'/deposits',r=>{
      if(r.request().method()!=='GET')writes++;
      return r.fulfill({json:{version:3,canPost:false,availableVnd:'0',funds:[],receipts:[{id:receipt,code:'PT170',accountName:'Quỹ mẫu',accountId:fund,amountVnd:'100000',availableVnd:'0'}],
        history:[{id:receipt,code:'PT170',accountName:'Quỹ mẫu',amountVnd:'100000',postedAt:'2026-12-25T16:00:00Z',creatorName:'Admin mẫu',method:'CASH',status:'POSTED',kind:'DEPOSIT'},
          {id:refund,code:'PC170',accountName:'Quỹ mẫu',amountVnd:'-100000',postedAt:'2026-12-25T17:00:00Z',creatorName:'Admin mẫu',method:'CASH',status:'POSTED',kind:'DEPOSIT_REFUND'}]}});
    });
    await page.route('**/api/v1/print-documents/source/BOOKING/**',r=>r.fulfill({json:[]}));
    await page.goto('/orders/bookings?id='+id);
    await page.getByRole('button',{name:'Đặt cọc',exact:true}).click();
    const table=page.getByRole('table',{name:'Lịch sử cọc'});
    const deposit=table.getByRole('row').filter({hasText:'PT170'});
    const returned=table.getByRole('row').filter({hasText:'PC170'});
    await expect(deposit).toContainText('Admin mẫu');
    // Thấy trọn cột Số tiền, không phải kéo ngang.
    expect(await page.getByRole('region',{name:'Lịch sử cọc'}).evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(0);
    await expect(deposit).toContainText('25/12/2026');
    await expect(deposit).toContainText('Tiền mặt');
    await expect(deposit).toContainText('Đã ghi sổ');
    await expect(deposit).toContainText('100.000 ₫');
    await expect(returned).toContainText('26/12/2026');
    await expect(returned).toContainText('Hoàn cọc');
    await expect(returned).toContainText('-100.000 ₫');
    await expect(table.locator('input,button,select,textarea')).toHaveCount(0);
    await expect(page.getByLabel('Xử lý cọc')).toHaveCount(0);
    expect(writes).toBe(0);
    expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  });

  test('170.2 AC-INV2-26 prepends new lines and merges matching SKU unit '+width,async({page})=>{
    await page.setViewportSize({width,height:900});await mock(page);
    await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false,version:1}}));
    await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[{id:'wh',name:'Kho mẫu'}],priceLists:[],banks:[]}}));
    const a={productId:'p1',unitId:'base',sku:'M1',name:'Son mẫu',unitName:'thỏi',factor:1,onHand:20,unitPriceVnd:'10000'};
    const a2={...a,unitId:'box',unitName:'hộp',factor:2,unitPriceVnd:'18000'};
    const b={...a,productId:'p2',sku:'M2',name:'Phấn mẫu'};
    await page.route('**/api/v1/pos/items*',r=>{const term=new URL(r.request().url()).searchParams.get('q')??'';return r.fulfill({json:{items:term==='M1'?[a,a2]:[b],total:term==='M1'?2:1}});});
    await page.goto('/orders/pos');
    const search=page.getByLabel('Hàng hóa (F3)'),lines=page.locator('.pos-line');
    const pick=async(term:string,name:RegExp)=>{await search.click();await search.fill(term);await page.getByRole('button',{name}).click();};
    await pick('M1',/^M1.*thỏi/);
    await expect(lines).toHaveCount(1);
    await expect(lines.first().getByLabel('Số lượng')).toHaveValue('1');
    await pick('M2',/^M2/);
    await expect(lines.first()).toContainText('M2');
    await expect(lines.nth(1)).toContainText('M1');
    await pick('M1',/^M1.*thỏi/);
    await expect(lines).toHaveCount(2);
    await expect(lines.nth(1).getByLabel('Số lượng')).toHaveValue('2');
    await pick('M1',/^M1.*hộp/);
    await expect(lines).toHaveCount(3);
    await expect(lines.first()).toContainText('hộp');
    await expect(lines.first().getByLabel('Số lượng')).toHaveValue('1');
    await lines.first().getByLabel('Số lượng').fill('3');
    await lines.first().getByRole('button',{name:'Bớt 1 M1'}).click();
    await expect(lines.first().getByLabel('Số lượng')).toHaveValue('2');
    await expect(lines.nth(2).getByLabel('Số lượng')).toHaveValue('2');
    expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  });

  test('170.2 AC-CASH-023 save and print retries same request and closing print does not post again '+width,async({page})=>{
    await page.setViewportSize({width,height:900});await mock(page);
    const direction=width===768?'expense':'receipt',kind=direction==='receipt'?'CASH_RECEIPT':'CASH_PAYMENT',code=direction==='receipt'?'PT170':'PC170';
    const category=direction==='receipt'?'OTHER_RECEIPT':'OTHER_EXPENSE',fund='fund';
    await page.route('**/api/v1/cashbook/categories',r=>r.fulfill({json:{items:[{id:category,name:'Loại mẫu',direction,manual:true,active:true,system:true,accounted:true}]}}));
    await page.route('**/api/v1/cashbook/vouchers?*',r=>r.fulfill({json:{items:[],total:0,funds:[{id:fund,name:'Quỹ mẫu',active:true,kind:'CASH'}],
      defaultCashAccountId:fund,totals:{openingVnd:'10000',receivedVnd:'0',paidVnd:'0',balanceVnd:'10000'}}}));
    const requests:object[]=[];
    let releaseFirst=()=>{},releaseSecond=()=>{};
    const firstGate=new Promise<void>(resolve=>{releaseFirst=resolve;}),secondGate=new Promise<void>(resolve=>{releaseSecond=resolve;});
    await page.route('**/api/v1/cashbook/vouchers',async r=>{
      requests.push(r.request().postDataJSON());
      if(requests.length===1){await firstGate;return r.fulfill({status:503,json:{detail:'Mất phản hồi thử'}});}
      await secondGate;return r.fulfill({status:201,json:{id:'voucher-170',code,accountId:fund,amountVnd:direction==='receipt'?'1000':'-1000'}});
    });
    let reads=0;
    await page.route('**/api/v1/print-documents/source/'+kind+'/voucher-170',r=>r.fulfill({json:[{id:'doc-170',format:'A4',status:++reads===1?'PENDING':'READY'}]}));
    await page.context().route('**/api/v1/print-documents/doc-170/pdf',r=>r.fulfill({contentType:'text/html',body:'Fixture PDF URL'}));
    await page.goto('/cashbook');
    const receipt=direction==='receipt';
    await page.getByRole('button',{name:receipt?'Phiếu thu':'Phiếu chi',exact:true}).click();
    const form=page.getByRole('dialog',{name:receipt?/^Tạo phiếu thu/:/^Tạo phiếu chi/}),save=form.getByRole('button',{name:'Lưu và in',exact:true});
    await form.getByRole('combobox',{name:receipt?'Loại thu':'Loại chi',exact:true}).selectOption(category);
    await form.getByRole('combobox',{name:receipt?'Quỹ thu':'Quỹ chi',exact:true}).selectOption(fund);
    await form.getByRole('textbox',{name:receipt?'Tên người nộp':'Tên người nhận'}).fill('Người mẫu');
    await form.getByRole('textbox',{name:/^Số tiền/}).fill('1000');
    await form.getByRole('textbox',{name:'Ghi chú'}).fill('Thử in phiếu');
    await expect(save).toBeDisabled();await form.getByRole('checkbox',{name:/^Xác nhận khoản tiền/}).check();
    try{
      const opened=page.waitForEvent('popup');
      await save.dblclick({force:true});
      const first=await opened;
      await expect.poll(()=>requests.length).toBe(1);
      await expect(save).toBeDisabled();
      const closed=first.waitForEvent('close');
      releaseFirst();await closed;
      await expect(form.getByText('Mất phản hồi thử')).toBeVisible();
      const openedAgain=page.waitForEvent('popup');
      await save.click();
      const second=await openedAgain;
      await expect.poll(()=>requests.length).toBe(2);
      expect(requests[1]).toEqual(requests[0]);
      // Simulates closing the temporary print window before PDF is ready.
      if(width!==1440)await second.close();
      releaseSecond();
      await expect(page.getByRole('status').filter({hasText:'Đã ghi phiếu '+code})).toBeVisible();
      await expect(form).toHaveCount(0);
      const ready=page.getByRole('link',{name:'Mở PDF A4'});
      await expect(ready).toHaveAttribute('href','/api/v1/print-documents/doc-170/pdf');
      if(width===1440){await second.waitForURL('**/api/v1/print-documents/doc-170/pdf');await second.close();}
      expect(requests).toHaveLength(2);
      expect(reads).toBeGreaterThanOrEqual(2);
      expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    }finally{releaseFirst();releaseSecond();}
  });
}
