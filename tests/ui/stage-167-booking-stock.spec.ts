import {expect,test} from '@playwright/test';
const id=(n:number)=>'16700000-0000-4000-8000-'+String(n).padStart(12,'0');
const base={id:id(10),name:'Thỏi'};
const box={unitId:id(11),name:'Thùng',factor:24,active:true,directSale:true,used:false};
const one={id:id(1),sku:'ST167-FIVE',name:'Son năm',onHand:5,baseUnit:base};
const ten={id:id(2),sku:'ST167-TEN',name:'Son mười',onHand:10,baseUnit:base};
const bookingId=id(20);
for(const width of [390,768,1440])test('AC-BOOK-24/35: cảnh báo tồn thực tế và quy đổi, vẫn lưu/sửa phiếu ở '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  let saved=false,edited=false;
  const requests:unknown[]=[];
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Fixture không có dữ liệu khác'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{id:'maker',displayName:'Nhân viên',role:'STAFF',enabledModules:['goods','stocktake','sales'],
    cashbookWorkspace:true,permissions:['product.view','product.saleprice.view','booking.view','booking.create','booking.edit']}}));
  await page.route('**/api/v1/product-catalog?*',r=>{
    const sku=new URL(r.request().url()).searchParams.get('q'),item=sku===one.sku?one:ten;
    return r.fulfill({json:{items:[{skus:[item]}],totalSkus:1}});
  });
  await page.route('**/api/v1/products/'+ten.id+'/units',r=>r.fulfill({json:[{unitId:base.id,name:base.name,factor:1,active:true,directSale:true,used:true},box]}));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>{
    if(r.request().method()==='POST'){
      requests.push(r.request().postDataJSON());saved=true;
      return r.fulfill({status:201,json:{id:bookingId,code:'DH167-STOCK',status:'DRAFT'}});
    }
    return r.fulfill({json:{items:saved?[{id:bookingId,code:'DH167-STOCK',status:'DRAFT',customer:null,canEdit:true,version:edited?2:1,note:'',lines:[
      {productId:one.id,sku:one.sku,name:one.name,unit:base.name,unitId:base.id,unitFactor:1,quantity:edited?12:10,quantityBase:edited?12:10,onHand:5,baseUnitName:base.name,unitPriceVnd:'10000'},
      {productId:ten.id,sku:ten.sku,name:ten.name,unit:box.name,unitId:box.unitId,unitFactor:24,quantity:1,quantityBase:24,onHand:10,baseUnitName:base.name,unitPriceVnd:'240000'}]}]:[],total:saved?1:0,page:1,pageSize:20}});
  });
  await page.route('**/api/v1/bookings/'+bookingId,r=>{
    requests.push(r.request().postDataJSON());edited=true;
    return r.fulfill({json:{id:bookingId,code:'DH167-STOCK',status:'DRAFT',version:2}});
  });
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'Lập phiếu đặt',exact:true}).click();
  const lookup=page.getByLabel('Tìm theo SKU hoặc tên');
  await lookup.fill(one.sku);await page.getByRole('button',{name:'Tìm hàng'}).click();
  const addOne=page.getByRole('button',{name:new RegExp('Thêm '+one.sku)});
  await expect(addOne).toContainText('Tồn hiện có 5 Thỏi');
  await addOne.click();
  await page.getByLabel('Số lượng '+one.sku+' (đơn vị cơ bản)').fill('10');
  const firstWarning='Đặt vượt tồn. Tồn hiện có 5 Thỏi';
  await expect(page.getByText(firstWarning,{exact:true})).toBeVisible();
  await lookup.fill(ten.sku);await page.getByRole('button',{name:'Tìm hàng'}).click();
  await page.getByRole('button',{name:new RegExp('Thêm '+ten.sku)}).click();
  await page.getByRole('button',{name:'Đổi đơn vị '+ten.sku}).click();
  await page.getByLabel('Đơn vị '+ten.sku).selectOption(box.unitId);
  const secondWarning='Đặt vượt tồn. Tồn hiện có 10 Thỏi';
  await expect(page.getByText(secondWarning,{exact:true})).toBeVisible();
  await expect(page.getByLabel('Số lượng '+ten.sku+' (Thùng)')).toHaveValue('1');
  await expect(page.getByRole('button',{name:'Lưu phiếu tạm'})).toBeEnabled();
  await page.getByRole('button',{name:'Lưu phiếu tạm'}).click();
  await expect(page.getByRole('article')).toContainText('DH167-STOCK');
  expect(requests[0]).toMatchObject({lines:[{productId:one.id,quantity:10},{productId:ten.id,unitId:box.unitId,quantity:1}]});
  await page.getByRole('button',{name:'Sửa phiếu',exact:true}).click();
  await expect(page.getByText(firstWarning,{exact:true})).toBeVisible();
  await expect(page.getByText(secondWarning,{exact:true})).toBeVisible();
  await page.getByLabel('Số lượng sửa '+one.sku).fill('12');
  await expect(page.getByText(firstWarning,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Lưu thay đổi'}).click();
  await expect(page.getByText('Đã lưu DH167-STOCK')).toBeVisible();
  expect(requests[1]).toMatchObject({lines:[{productId:one.id,quantity:12},{productId:ten.id,quantity:1}]});
  expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
