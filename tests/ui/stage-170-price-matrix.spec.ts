import { expect, test } from '@playwright/test';

const a='10000000-0000-4000-8000-000000000001';
const b='10000000-0000-4000-8000-000000000002';
const p='10000000-0000-4000-8000-000000000003';
const u='10000000-0000-4000-8000-000000000004';
const cat='10000000-0000-4000-8000-000000000005';
const other='10000000-0000-4000-8000-000000000006';

for(const width of [390,768,1440])test('170.5 multi-list matrix filters, autosaves exact list, preserves common/B and saves columns '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake'],id:a,displayName:'Admin',role:'ADMIN',permissions:[]}}));
  await page.route('**/api/v1/price-lists?*',route=>route.fulfill({json:[a,b].map((id,i)=>({id,name:i?'Giá B':'Giá A',active:true,startsAt:'2020-01-01T00:00:00Z',endsAt:'2090-01-01T00:00:00Z'}))}));
  await page.route('**/api/v1/catalog-settings/categories*',route=>route.fulfill({json:[{id:cat,name:'Nhóm cha',count:1},{id:other,name:'Nhóm con',parentId:cat,count:1}]}));
  let chosen=['sku','name','unit'];let value=11000;
  const queries:URLSearchParams[]=[];const writes:unknown[]=[];
  await page.route('**/api/v1/price-list-matrix/columns',route=>{
    if(route.request().method()==='PUT')chosen=route.request().postDataJSON().columns;
    return route.fulfill({json:{columns:chosen}});
  });
  await page.route('**/api/v1/price-list-matrix?*',route=>{
    const query=new URL(route.request().url()).searchParams;
    queries.push(query);
    const ids=query.getAll('listId');
    const prices=[{listId:a,priceVnd:value},{listId:b,priceVnd:9000}].filter(row=>ids.includes(row.listId));
    return route.fulfill({json:{page:Number(query.get('page')),pageSize:Number(query.get('pageSize')),total:22,items:[
      {productId:p,sku:'P1',name:'Serum',active:true,unitId:u,unitName:'Chai',commonPriceVnd:12000,stock:5,prices},
      {productId:p,sku:'P1',name:'Serum',active:false,unitId:other,unitName:'Hộp',commonPriceVnd:36000,stock:5,prices:[]},
    ]}});
  });
  await page.route('**/api/v1/price-lists/'+a+'/items/'+p+'/'+u,route=>{
    const body=route.request().postDataJSON();writes.push(body);value=body.priceVnd;return route.fulfill({json:{priceVnd:value}});
  });
  await page.goto('/settings/goods/price-lists');
  const matrix=page.getByRole('region',{name:'Danh sách giá chung và bảng phụ'});
  const table=matrix.locator('table');
  // Dưới 48rem mỗi dòng là một thẻ nên tiêu đề cột được ẩn.
  const header=(name:string)=>table.locator('thead th').filter({hasText:name});
  await expect(header('Giá chung (₫)')).toBeAttached();
  await expect(header('Tồn kho')).toHaveCount(0);
  await expect(matrix.getByLabel('Hiển thị số dòng mỗi trang')).toHaveValue('20');
  await page.getByLabel('So sánh bảng Giá A').check();
  await page.getByLabel('So sánh bảng Giá B').check();
  await expect(header('Giá A (₫)')).toBeAttached();
  await expect(header('Giá B (₫)')).toBeAttached();
  await expect(table.getByRole('row').filter({hasText:'Hộp'}).locator('td').last()).toHaveText('');
  const filter=matrix.getByRole('button',{name:/^Bộ lọc/u});if(await filter.getAttribute('aria-expanded')==='false')await filter.click();
  await matrix.locator('summary').filter({hasText:'Nhóm hàng'}).click();
  await matrix.getByLabel('Nhóm cha').check();await matrix.getByLabel('Nhóm con').check();
  await matrix.getByRole('combobox',{name:'Tồn kho',exact:true}).selectOption('below-min');
  await matrix.getByLabel('So sánh giá chung với').selectOption('COST');
  await matrix.getByLabel('Phép so sánh').selectOption('GTE');
  await matrix.getByLabel('Hiển thị số dòng mỗi trang').selectOption('10');
  await expect.poll(()=>queries.at(-1)?.getAll('categoryId')).toEqual([cat,other]);
  await expect.poll(()=>queries.at(-1)?.getAll('listId')).toEqual([a,b]);
  expect(queries.at(-1)?.get('stock')).toBe('below-min');
  expect(queries.at(-1)?.get('source')).toBe('COST');
  expect(queries.at(-1)?.get('comparison')).toBe('GTE');
  expect(queries.at(-1)?.get('pageSize')).toBe('10');
  const amount=matrix.getByRole('textbox',{name:'Giá riêng P1 · Chai · Giá A'});
  await amount.fill('13000');await amount.press('Tab');
  await expect(amount).toHaveValue('13.000');
  await expect.poll(()=>writes).toEqual([{action:'edit',expectedPriceVnd:11000,priceVnd:13000}]);
  await expect(matrix.getByRole('textbox',{name:'Giá riêng P1 · Chai · Giá B'})).toHaveValue('9.000');
  await expect(table.locator('td[data-label="Giá chung (₫)"]').first()).toHaveText('12.000');
  // Chỉ một nút mỗi ô: bình thường là Công thức, đang sửa là Lưu giá.
  const cell=matrix.locator('td[data-label="Giá B"]').first();
  await expect(cell.getByRole('button')).toHaveText('Công thức');
  await cell.getByRole('textbox').fill('9500');
  await expect(cell.getByRole('button')).toHaveText('Lưu giá');
  await cell.getByRole('textbox').press('Escape');
  await expect(cell.getByRole('button')).toHaveText('Công thức');
  const toggleColumns=async(names:string[])=>{
    await matrix.getByRole('button',{name:'Cấu hình cột'}).click();
    const dialog=page.getByRole('dialog',{name:'Cấu hình cột danh sách giá'});
    for(const name of names)await dialog.getByRole('checkbox',{name,exact:true}).click();
    await dialog.getByRole('button',{name:'Lưu cột'}).click();
    return dialog;
  };
  await expect(await toggleColumns(['Tồn kho'])).toHaveCount(0);
  await expect(header('Tồn kho')).toBeAttached();
  // Kéo ngang tới ô giá: cột nhận diện hàng vẫn trong khung và không che ô nhập.
  const scroller=matrix.getByRole('region',{name:'Bảng so sánh giá'});
  const pinnedInView=async()=>{
    const last=matrix.getByRole('textbox',{name:'Giá riêng P1 · Chai · Giá B'});
    await scroller.evaluate(el=>{el.scrollLeft=0;});
    await last.focus();
    const frame=(await scroller.boundingBox())!,head=(await table.getByRole('rowheader').first().boundingBox())!,input=(await last.boundingBox())!;
    expect(head.x).toBeGreaterThanOrEqual(frame.x-1);
    expect(input.x).toBeGreaterThanOrEqual(head.x+head.width-1);
    expect(input.x+input.width).toBeLessThanOrEqual(frame.x+frame.width+1);
  };
  if(width>=768)await pinnedInView();
  await expect(await toggleColumns(['SKU'])).toHaveCount(0);
  await expect(header('SKU')).toHaveCount(0);
  await expect(table.getByRole('rowheader').first()).toContainText('Serum');
  if(width>=768)await pinnedInView();
  const last=await toggleColumns(['Tên hàng']);
  await expect(last.getByRole('alert')).toHaveText('Giữ lại SKU hoặc Tên hàng.');
  await last.getByRole('button',{name:'Hủy'}).click();
  await page.reload();
  await expect(header('Tồn kho')).toBeAttached();
  await page.getByLabel('So sánh bảng Giá A').check();
  await matrix.getByRole('button',{name:'Bỏ so sánh bảng Giá A'}).click();
  await expect(page.getByLabel('So sánh bảng Giá A')).not.toBeChecked();
  await expect(header('Giá A (₫)')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
});
