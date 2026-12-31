import {expect,test,type Page} from '@playwright/test';

const session={enabledModules:['goods','stocktake','sales','reports'],id:'170-admin',role:'ADMIN',displayName:'Admin',permissions:[],cashbookWorkspace:true};
const product='Tên sản phẩm chăm sóc da rất dài để kiểm tra đầy đủ phần tên và giá trị khi mở chú thích 170';
const buyer='Tên khách mua hàng rất dài để kiểm tra đầy đủ giá trị mua 170';
async function mockDashboard(page:Page) {
  const requests:URLSearchParams[]=[];
  await page.route('**/api/v1/**',r=>{
    const u=new URL(r.request().url()),path=u.pathname.split('/').at(-1);
    if(path==='ranking'){
      requests.push(u.searchParams);
      return r.fulfill({json:{available:true,items:[{key:'fixture',name:u.searchParams.get('kind')==='customers'?buyer:product,
        value:u.searchParams.get('kind')==='sku-quantity'?'1234':'123456789'}]}});
    }
    if(path==='revenue')requests.push(u.searchParams);
    const fixture:Record<string,unknown>={
      session,sales:{receivedVnd:'123456789',refundedVnd:'0',netVnd:'123456789',invoiceCount:1,versusYesterday:null,versusPreviousMonth:'100.00'},
      revenue:{group:'day',from:'2026-12-01',to:'2026-12-02',points:[{key:'2026-12-01',vnd:'123456789'},{key:'2026-12-02',vnd:'-50000'}],totalVnd:'123406789'},
      inventory:{quantity:'7',inStock:1,lowStock:0,zeroStock:0,negative:1,valueVnd:'1000.000000',canSeeValue:true,asOf:new Date().toISOString()},
      'product-catalog':{items:[],totalSkus:0},stocktakes:{items:[]},activity:{items:[]}
    };
    return r.fulfill({json:fixture[path??'']??{}});
  });
  await page.goto('/');
  return requests;
}
for(const width of [390,768,1440]){
  test.describe('170.6 accessible detail at '+width,()=>{
    test.use({hasTouch:true,viewport:{width,height:900}});
    test('sales and stock calculation notes open in centered, dismissible dialogs',async({page})=>{
      await mockDashboard(page);
      for (const [about, description] of [
        ['kết quả bán hàng', /Doanh thu thực thu là tiền hàng đã thu/],
        ['tồn kho', /Số lượng quy về đơn vị cơ bản/],
      ] as const) {
        const trigger=page.getByRole('button',{name:`Cách tính ${about}`,exact:true});
        const dialog=page.getByRole('dialog',{name:`Cách tính ${about}`,exact:true});
        await trigger.press('Enter');
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveAccessibleDescription(description);
        await expect(dialog.getByRole('button',{name:'Đóng',exact:true})).toBeFocused();
        await expect(page.locator('.dashboard-explain-overlay')).toBeVisible();
        await expect.poll(async()=>{
          const box=await dialog.boundingBox();
          return box ? Math.max(Math.abs(box.x+box.width/2-width/2),Math.abs(box.y+box.height/2-450)) : Infinity;
        }).toBeLessThanOrEqual(1);
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        await trigger.tap();
        await dialog.getByRole('button',{name:'Đóng',exact:true}).tap();
        await expect(dialog).toBeHidden();
      }
      const stock=page.getByRole('button',{name:'Cách tính tồn kho',exact:true});
      await stock.tap();
      await expect(page.getByRole('dialog').getByRole('button',{name:'Đóng',exact:true})).toBeFocused();
      await page.mouse.click(5,5);
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(stock).toBeFocused();
    });
    test('AC-DASH-004/007/010/011/012/034 chart and ranking detail opens by hover, keyboard and touch',async({page})=>{
      const requests=await mockDashboard(page);
      const revenue=page.getByRole('region',{name:'Doanh thu thuần theo kỳ'});
      const sku=page.getByRole('region',{name:'Top 10 SKU bán chạy'});
      const customers=page.getByRole('region',{name:'Top 10 khách mua nhiều nhất'});
      await expect(revenue.getByRole('combobox',{name:'Kỳ biểu đồ doanh thu'})).toHaveValue('THIS_MONTH');
      await expect(revenue.getByRole('button',{name:'Theo ngày'})).toHaveAttribute('aria-pressed','true');
      await expect.poll(()=>requests.some(q=>q.get('group')==='day'&&q.get('period')==='THIS_MONTH')).toBe(true);
      const bar=revenue.getByRole('button',{name:'01/12: 123.456.789 ₫'});
      await bar.hover();await expect(revenue.getByRole('tooltip')).toHaveText('01/12: 123.456.789 ₫');
      await bar.focus();await expect(bar).toHaveAccessibleDescription('01/12: 123.456.789 ₫');
      await bar.press('Escape');await expect(revenue.getByRole('tooltip')).toHaveCount(0);
      const negative=revenue.getByRole('button',{name:'02/12: -50.000 ₫'});
      await negative.tap();await expect(revenue.getByRole('tooltip')).toHaveText('02/12: -50.000 ₫');
      const name=sku.getByRole('button',{name:new RegExp(product)});
      await name.hover();await expect(sku.getByRole('tooltip')).toHaveText(product+' · 123.456.789 ₫');
      await name.focus();await expect(name).toHaveAccessibleDescription(product+' · 123.456.789 ₫');
      await name.press('Escape');await expect(sku.getByRole('tooltip')).toHaveCount(0);
      await sku.getByRole('combobox',{name:'Xếp hạng SKU theo'}).selectOption('sku-quantity');
      const qty=sku.getByRole('button',{name:new RegExp(product+' 1[.]234')});
      await qty.tap();await expect(sku.getByRole('tooltip')).toHaveText(product+' · 1.234');
      const person=customers.getByRole('button',{name:new RegExp(buyer)});
      await person.tap();await expect(customers.getByRole('tooltip')).toHaveText(buyer+' · 123.456.789 ₫');
      await customers.getByRole('combobox',{name:'Kỳ xếp hạng khách'}).selectOption('YESTERDAY');
      await expect.poll(()=>requests.some(q=>q.get('kind')==='customers'&&q.get('period')==='YESTERDAY')).toBe(true);
      await expect(customers.getByRole('tooltip')).toHaveCount(0);
      expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(width);
    });
    test('FR-AC-DEL-01/03/05 failed setting restores saved value, discard warns and no hidden integration options',async({page})=>{
      let available=true,fail=true,current=false,version=1,posts=0;
      await page.route('**/api/v1/**',r=>{
        if(r.request().url().endsWith('/session'))return r.fulfill({json:session});
        if(r.request().url().endsWith('/settings/delivery')){
          if(r.request().method()==='GET')return available?r.fulfill({json:{defaultDelivery:current,version}}):r.fulfill({status:503,json:{detail:'Tải lỗi thử'}});
          posts++;
          if(fail)return r.fulfill({status:503,json:{detail:'Lưu lỗi thử'}});
          const body=r.request().postDataJSON();
          current=body.defaultDelivery;version++;
          return r.fulfill({json:{defaultDelivery:current,version}});
        }
        return r.fulfill({status:503,json:{detail:'Fixture chưa có'}});
      });
      await page.goto('/settings/delivery');
      await expect(page.getByText('Giao hàng luôn bật.',{exact:false})).toBeVisible();
      const toggle=page.getByRole('checkbox',{name:'Mặc định chọn Bán giao hàng'});
      await expect(page.getByRole('checkbox')).toHaveCount(1);
      await expect(page.getByText(/OTP|Cổng vận chuyển|HĐĐT/u)).toHaveCount(0);
      await expect(toggle).not.toBeChecked();
      await toggle.check();await page.getByRole('button',{name:'Lưu thiết lập'}).click();
      await expect(page.getByRole('alert')).toHaveText('Lưu lỗi thử');
      await expect(toggle).not.toBeChecked();
      expect(posts).toBe(1);
      await toggle.check();await page.getByRole('button',{name:'Bỏ qua'}).click();
      await expect(page.getByRole('alert')).toContainText('chưa lưu');
      await page.getByRole('button',{name:'Tiếp tục chỉnh'}).click();await expect(toggle).toBeChecked();
      await page.getByRole('button',{name:'Bỏ qua'}).click();await page.getByRole('button',{name:'Bỏ thay đổi'}).click();
      await expect(toggle).not.toBeChecked();expect(posts).toBe(1);
      fail=false;
      await toggle.check();await page.getByRole('button',{name:'Lưu thiết lập'}).dblclick();
      await expect(page.getByRole('status')).toHaveText('Đã lưu thiết lập.');
      await expect(toggle).toBeChecked();expect(posts).toBe(2);
      await toggle.uncheck();
      await page.getByRole('link',{name:'Vận đơn',exact:true}).click();
      await expect(page).toHaveURL(/settings\/delivery/);
      await expect(page.getByRole('alert')).toContainText('chưa lưu');
      await page.getByRole('button',{name:'Tiếp tục chỉnh'}).click();
      await expect(toggle).not.toBeChecked();
      await page.getByRole('button',{name:'Bỏ qua'}).click();await page.getByRole('button',{name:'Bỏ thay đổi'}).click();
      await expect(toggle).toBeChecked();expect(posts).toBe(2);
      available=false;await page.reload();
      await expect(page.getByRole('alert')).toContainText('Tải lỗi thử');
      await expect(toggle).toHaveCount(0);expect(posts).toBe(2);
      expect(await page.locator('html').evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(width);
    });
  });
}

test('FR-AC-DEL-02 POS default updates only new carts and respects a manual choice',async({page})=>{
  await page.setViewportSize({width:768,height:900});
  let defaultDelivery=false,reads=0,writes=0;
  await page.route('**/api/v1/**',r=>{
    if(r.request().method()!=='GET')writes++;
    const path=new URL(r.request().url()).pathname.split('/').at(-1);
    if(path==='session')return r.fulfill({json:session});
    if(path==='delivery'){reads++;return r.fulfill({json:{defaultDelivery,version:defaultDelivery?2:1}});}
    if(path==='options')return r.fulfill({json:{warehouses:[],priceLists:[],banks:[]}});
    if(path==='sellers'||path==='categories')return r.fulfill({json:[]});
    if(path==='accounts')return r.fulfill({json:{accounts:[]}});
    return r.fulfill({json:{items:[],total:0}});
  });
  await page.goto('/orders/pos');
  const first=page.getByRole('region',{name:'Giỏ hóa đơn 1'});
  await expect(first.getByRole('button',{name:'Bán nhanh',exact:true})).toHaveAttribute('aria-pressed','true');
  await first.getByRole('button',{name:'Bán thường',exact:true}).click();
  defaultDelivery=true;
  const refreshed=page.waitForResponse(r=>r.url().endsWith('/settings/delivery')&&r.request().method()==='GET');
  await page.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));
  const response=await refreshed;
  expect(await response.json()).toMatchObject({defaultDelivery:true,version:2});
  await response.finished();
  // No loading marker on the old cart by design; wait two browser render frames after response.
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  expect(reads).toBeGreaterThanOrEqual(2);
  await expect(first.getByRole('button',{name:'Bán thường',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Thêm hóa đơn',exact:true}).click();
  const second=page.getByRole('region',{name:'Giỏ hóa đơn 2'});
  await expect(second.getByRole('button',{name:'Bán giao hàng',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Hóa đơn 1',exact:true}).click();
  await expect(first.getByRole('button',{name:'Bán thường',exact:true})).toHaveAttribute('aria-pressed','true');
  expect(writes).toBe(0);
});
