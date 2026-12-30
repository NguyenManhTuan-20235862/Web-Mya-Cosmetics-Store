import {expect,test,type Page,type Locator} from '@playwright/test';

const id='d238489b-8088-4fd7-b7ae-5fb168c71de7',warehouseId='b238489b-8088-4fd7-b7ae-5fb168c71de7',productId='c238489b-8088-4fd7-b7ae-5fb168c71de7',unitId='a238489b-8088-4fd7-b7ae-5fb168c71de7',customerId='e238489b-8088-4fd7-b7ae-5fb168c71de7';
const activeId='d138489b-8088-4fd7-b7ae-5fb168c71de7',lineId='d238489b-8088-4fd7-b7ae-5fb168c71de8',activeLineId='d238489b-8088-4fd7-b7ae-5fb168c71de9';
const warning=/Ngừng kinh doanh/u;
const line={productId,unitId,sku:'G167-STOP',name:'Hàng mẫu cũ',unit:'Hộp',quantity:1,quantityBase:1,unitPriceVnd:'10000',netVnd:'10000',onHand:5,unitFactor:1,baseUnitName:'Hộp'};
const liveLine={...line,productId:activeId,sku:'G167-ON',name:'Hàng mẫu bán',active:true};
async function setup(page:Page,width:number){
  await page.setViewportSize({width,height:900});
  await page.route('**/api/v1/**',r=>r.fulfill({status:503,json:{detail:'Fixture outside scenario'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'staff167',displayName:'Staff mẫu',role:'STAFF',
    permissions:['product.view','product.saleprice.view','booking.view','booking.edit','customer.view','customer.sensitive.view','invoice.view','invoice.create','shipment.view','shipment.create','purchase.view','purchase.return.view','purchase.return.create']}}));
}
async function bookings(page:Page){
  let active=false;
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>r.fulfill({json:{cashWarehouses:[{id:warehouseId,name:'Kho mẫu'}],items:[{id,code:'DH000167',status:'OPEN',version:1,note:'',
    customer:{id:customerId,code:'KH167',name:'Khách mẫu'},canEdit:true,canConvert:false,canConvertDelivery:true,hasDeposit:false,availableDepositVnd:'0',
    lines:[{...line,active},liveLine]}]}}));
  await page.goto('/orders/bookings');
  const detail=page.getByRole('article',{name:'Chi tiết phiếu đặt DH000167'});
  const open=()=>page.getByRole('button',{name:'DH000167',exact:true}).click();
  await open();
  await expect(detail).toBeVisible();
  return {detail,open,resume:()=>{active=true;}};
}
const stoppedRow=(region:Locator)=>region.getByRole('row').filter({hasText:'G167-STOP'});
const liveRow=(region:Locator)=>region.getByRole('row').filter({hasText:'G167-ON'});
async function visibleLabel(region:Locator){
  const label=region.locator('small').filter({hasText:warning});
  await label.scrollIntoViewIfNeeded();
  await expect(label).toBeVisible();
}
for(const width of [390,768,1440]){
  test('HH38 current inactive badge in OPEN booking detail, not active line '+width,async({page})=>{
    await setup(page,width);
    const {detail,open,resume}=await bookings(page);
    const goods=detail.getByRole('region',{name:'Dòng hàng',exact:true});
    await visibleLabel(stoppedRow(goods));
    await expect(liveRow(goods).getByText(warning)).toHaveCount(0);
    // A newly fetched list after reactivation removes the badge without changing snapshot prices.
    resume();await page.reload();await open();
    await expect(goods.getByText(warning)).toHaveCount(0);
    await expect(stoppedRow(goods)).toContainText('10.000');
  });
  test('HH38 edit OPEN booking keeps inactive row editable '+width,async({page})=>{
    await setup(page,width);const {detail}=await bookings(page);
    await detail.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();
    const goods=detail.getByRole('region',{name:'Dòng hàng đang sửa'});
    await visibleLabel(stoppedRow(goods));
    await expect(liveRow(goods).getByText(warning)).toHaveCount(0);
    await goods.getByLabel('Số lượng sửa G167-STOP').fill('2');
    await expect(detail.getByRole('button',{name:'Lưu thay đổi'})).toBeEnabled();
  });
  test('HH38 delivery conversion warns only stopped source line and permits submission '+width,async({page})=>{
    await setup(page,width);const {detail}=await bookings(page);
    await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[{id:warehouseId,name:'Kho mẫu'}],priceLists:[],banks:[]}}));
    await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false,version:1}}));
    await detail.getByText('Lập hóa đơn giao hàng từ phiếu đặt',{exact:true}).click();
    const list=detail.getByRole('list',{name:'Hàng ngừng kinh doanh trong phiếu đặt'});
    await visibleLabel(list);
    await expect(list).toContainText('G167-STOP');
    await expect(list).not.toContainText('G167-ON');
    const form=detail.getByRole('region',{name:'Hóa đơn giao hàng'});
    await form.getByLabel('Người nhận',{exact:true}).fill('Người nhận mẫu');
    await form.getByLabel('Điện thoại nhận').fill('0900000001');
    await form.getByLabel('Địa chỉ giao').fill('Địa chỉ mẫu');
    await form.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
    await expect(form.getByRole('button',{name:'Lập hóa đơn giao hàng',exact:true})).toBeEnabled();
  });
  test('HH38 purchase return source picker and selected row allow stopped SKU '+width,async({page})=>{
    await setup(page,width);
    const source={id,code:'PN000167',supplier:'NCC mẫu',supplierId:customerId,completedAt:'2026-12-17T09:00:00Z',lines:[
      {id:lineId,productId,sku:line.sku,name:line.name,unitId,unitName:'Hộp',unitFactor:1,quantity:5,quantityBase:5,remainingQuantity:5,remainingQuantityBase:5,onHand:5,netMinor:null,unitPriceMinor:null,active:false},
      {id:activeLineId,productId:activeId,sku:liveLine.sku,name:liveLine.name,unitId,unitName:'Hộp',unitFactor:1,quantity:5,quantityBase:5,remainingQuantity:5,remainingQuantityBase:5,onHand:5,netMinor:null,unitPriceMinor:null,active:true},
    ]};
    // Use actual route permissions and source response; there are no API writes before save.
    await page.route('**/api/v1/purchase-return-sources/'+id,r=>r.fulfill({json:source}));
    await page.goto('/warehouse/purchase-returns/new?receipt='+id);
    const pick=page.getByRole('button',{name:/G167-STOP/u});
    await pick.scrollIntoViewIfNeeded();
    await expect(pick.getByText(warning)).toBeVisible();
    await expect(page.getByRole('button',{name:/G167-ON/u}).getByText(warning)).toHaveCount(0);
    await pick.click();
    await visibleLabel(stoppedRow(page.locator('main')));
    await page.getByRole('spinbutton',{name:'Số lượng trả G167-STOP'}).fill('2');
    await expect(page.getByRole('button',{name:'Lưu tạm',exact:true})).toBeEnabled();
  });
}