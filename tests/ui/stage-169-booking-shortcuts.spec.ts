import {expect,test} from '@playwright/test';

const maker={id:'16900000-0000-4000-8000-000000000002',role:'STAFF',displayName:'Nhân viên thử',enabledModules:['goods','sales'],cashbookWorkspace:false,
  permissions:['product.view','product.saleprice.view','booking.view','booking.create','customer.view','customer.sensitive.view']};
const admin={id:'16900000-0000-4000-8000-000000000001',role:'ADMIN',displayName:'Admin thử',enabledModules:['goods','stocktake','sales','reports'],permissions:[],cashbookWorkspace:true};
const screenCases=[
  {path:'/orders/bookings',endpoint:'/api/v1/bookings',field:'product',term:'SKU-169'},
  {path:'/customers',endpoint:'/api/v1/customers/search',field:'invoiceCode',term:'HD-169'},
  {path:'/warehouse/receipts',endpoint:'/api/v1/purchase-receipts/directory',field:'product',term:'SP-169'},
  {path:'/warehouse/purchase-returns',endpoint:'/api/v1/purchase-returns',field:'source',term:'PN-169'},
  {path:'/inventory/stocktakes',endpoint:'/api/v1/stocktakes',field:'product',term:'KK-169'},
] as const;
for(const width of [390,768,1440])test('AC-BOOK-13/32: F3/F4 và giữ tìm nâng cao chưa gửi ở '+width,async({page})=>{
  test.setTimeout(60_000); // One responsive flow traverses all five advanced-search screens.
  await page.setViewportSize({width,height:900});
  let session:object=maker; // chưa có quyền bán thì lập phiếu ngay trong trang Đặt hàng
  const calls:{endpoint:string;values:Record<string,unknown>}[]=[];
  await page.route('**/health/ready',r=>r.fulfill({json:{status:'ok'}}));
  await page.route('**/api/v1/**',async r=>{
    const url=new URL(r.request().url());
    if(url.pathname==='/api/v1/session')return r.fulfill({json:session});
    if(url.pathname.endsWith('list-columns')||url.pathname.includes('list-preferences'))return r.fulfill({json:{columns:['code','status']}});
    if(url.pathname==='/api/v1/stocktake-favorites')return r.fulfill({json:{ids:[]}});
    const match=screenCases.find(x=>x.endpoint===url.pathname);
    if(match){
      const values=r.request().method()==='POST'?r.request().postDataJSON():Object.fromEntries(url.searchParams);
      calls.push({endpoint:match.endpoint,values});
      return r.fulfill({json:{items:[],total:0,page:1,pageSize:20,hasMore:false,completedTotalMinor:'0',people:{creators:[],receivers:[]},categories:[],creatorOptions:[],totals:{totalVnd:'0',paidVnd:'0'}}});
    }
    return r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}});
  });

  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'Đặt hàng',exact:true}).click();
  const product=page.getByLabel('Tìm theo SKU hoặc tên',{exact:true});
  const customer=page.getByRole('searchbox',{name:/Mã, tên hoặc điện thoại khách hàng/});
  const note=page.getByRole('textbox',{name:'Ghi chú',exact:true});
  await note.fill('Giữ ghi chú');
  await page.keyboard.press('F3');await expect(product).toBeFocused();
  await product.fill('Son thử');
  await page.keyboard.press('F4');await expect(customer).toBeFocused();
  await customer.fill('Khách thử');
  await page.keyboard.press('F3');await expect(product).toBeFocused();
  await expect(product).toHaveValue('Son thử');await expect(customer).toHaveValue('Khách thử');await expect(note).toHaveValue('Giữ ghi chú');
  session=admin;

  for(const screen of screenCases){
    await page.goto(screen.path);
    const open=page.getByRole('button',{name:'Tìm nâng cao',exact:true});
    const form=open.locator('..');
    const field=form.locator('input[name="'+screen.field+'"]');
    await expect(open).toBeVisible();
    await open.click();await field.fill(screen.term);
    await open.click();await expect(field).toHaveCount(0);
    if(screen.path==='/orders/bookings'){
      const quick=form.locator('input[name=q]'); await quick.fill('Quick-169');await quick.press('Enter');
      await expect.poll(()=>calls.find(call=>call.endpoint===screen.endpoint&&call.values.q==='Quick-169')?.values).toMatchObject({q:'Quick-169'});
      expect(calls.find(call=>call.endpoint===screen.endpoint&&call.values.q==='Quick-169')?.values).not.toHaveProperty('product');
      await quick.fill('');
    }
    await open.click();await expect(field).toHaveValue(screen.term);
    await field.press('Escape');await expect(open).toBeFocused();
    await expect(field).toHaveCount(0);
    await open.click();await expect(field).toHaveValue(screen.term);
    await page.getByRole('heading',{level:1}).click();
    await expect(field).toHaveCount(0);
    await open.click();await expect(field).toHaveValue(screen.term);
    expect(calls.filter(call=>call.endpoint===screen.endpoint&&call.values[screen.field]===screen.term)).toHaveLength(0);
    await form.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
    await expect.poll(()=>calls.some(call=>call.endpoint===screen.endpoint&&call.values[screen.field]===screen.term)).toBe(true);
    await open.click();await expect(field).toHaveValue(screen.term);
    await field.fill('');
    await form.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
    await expect.poll(()=>calls.filter(call=>call.endpoint===screen.endpoint).at(-1)?.values[screen.field]??'').toBe('');
    await open.click();await expect(field).toHaveValue('');
  }
});
