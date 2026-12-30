import {expect,test,type Page} from '@playwright/test';

const id=(n:number)=>'30000000-0000-4000-8000-'+String(n).padStart(12,'0');
const date='2026-11-20T08:00:00Z';
const customer={id:id(1),code:'KH169',name:'Khách lịch sử 169',active:false,createdAt:date,creatorName:'Người tạo mẫu'};
const product={id:id(2),sku:'LIVE169',name:'Hàng hiện tại 169',onHand:5,baseUnit:{id:id(9),name:'Hộp'},active:true};
const invoice={id:id(3),code:'HD169',status:'COMPLETED',sourceKind:'DELIVERY',completedAt:date,customerId:customer.id,customerCode:customer.code,customerName:customer.name,sellerName:'Người bán mẫu',
  createdByName:'Người tạo mẫu',totalVnd:'30000',shippingVnd:'0',paymentMethods:[],paidVnd:null,receivableVnd:null,grossVnd:'30000',discountVnd:'0',shipmentId:id(4),shipmentCode:'VD169',shipmentState:'DELIVERED',lines:[{id:id(5),productId:product.id,currentSku:product.sku,sku:'OLD169',name:'Hàng lịch sử',unitName:'Hộp',quantity:1,unitPriceVnd:'30000',netVnd:'30000'}]};
const shipment={id:invoice.shipmentId,invoiceId:invoice.id,code:invoice.shipmentCode,invoiceCode:invoice.code,state:'DELIVERED',invoiceStatus:'COMPLETED',createdAt:date,version:5,creatorName:'Người tạo mẫu',
  customerId:customer.id,customerCode:customer.code,customerName:customer.name,recipient:'Người nhận cũ',phone:'0900000000',address:'Địa chỉ giao cũ',warehouseId:id(80),expectedAt:null,
  totalVnd:'30000',shippingVnd:'0',codVnd:'0',codRemainingVnd:'0',cancellable:false,allowed:[],lines:invoice.lines,events:[{at:date,fromState:'IN_TRANSIT',toState:'DELIVERED',actorId:id(91),actorName:'Người giao mẫu',reason:'Giao mẫu'}],assignmentHistory:[],returnItems:[],payments:[]};
const rights=['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view','shipment.view','customer.sensitive.view'];
async function mock(page:Page,goods=true,contact=true){
  const reads:string[]=[];
  const replies:Record<string,unknown>={
    session:{enabledModules:[...(goods?['goods']:[]),'sales'],id:id(99),role:'STAFF',displayName:'Nhân viên mẫu',permissions:contact?rights:rights.filter(r=>r!=='customer.sensitive.view')},
    invoices:{items:[invoice],total:1,page:1,pageSize:20},['invoices/'+invoice.id]:invoice,'invoices/filter-options':{creators:[],priceLists:[]},
    shipments:{items:[shipment],total:1,page:1,pageSize:20},['shipments/'+shipment.id]:shipment,'shipment-creators':{items:[]},
    'customers/search':{items:[],total:0,page:1,pageSize:20},['customers/'+customer.id]:customer,['customers/'+customer.id+'/addresses']:{items:[]},
    'product-list-columns':{columns:['sku','name','stock']},'product-catalog':{items:[{id:product.id,name:product.name,isGroup:false,skus:[product]}],page:1,pageSize:20,totalGroups:1,totalSkus:1},
    ['products/'+product.id+'/images']:[],['products/'+product.id+'/units']:[],
  };
  await page.route('**/api/v1/**',route=>{
    const url=new URL(route.request().url());const path=url.pathname.replace('/api/v1/','');
    reads.push(path);
    if(path==='product-catalog')expect(url.searchParams.get('q')).toBe(product.sku);
    return route.fulfill(path in replies?{json:replies[path]}:{status:404,json:{detail:'Không có dữ liệu mẫu'}});
  });
  return reads;
}

for(const width of [390,768,1440]){
  test('169.4 opens exact customer, current SKU and historical shipment; collapsible shipping/history and readonly fields '+width,async({page})=>{
    await page.setViewportSize({width,height:900});const reads=await mock(page);
    const invoicePath='/orders/invoices?id='+invoice.id+'&code='+invoice.code;
    await page.goto(invoicePath);
    const detail=page.getByRole('region',{name:'Chi tiết hóa đơn'});await expect(detail).toBeVisible();
    const customerLink=detail.getByRole('link',{name:customer.name});
    await expect(customerLink).toHaveAttribute('href','/customers?id='+customer.id);
    const skuLink=detail.getByRole('link',{name:'OLD169',exact:true});
    await expect(skuLink).toHaveAttribute('href','/products?q='+product.sku+'&inspect='+product.id);
    await detail.locator('summary').filter({hasText:/^Giao đến/u}).click();
    await expect(detail.getByText('Địa chỉ giao cũ',{exact:true})).toBeVisible();
    await detail.getByRole('button',{name:'Lịch sử giao hàng'}).click();{const event=detail.getByRole('region',{name:'Lịch sử giao hàng'}).getByRole('row').filter({hasText:'Người giao mẫu'});await expect(event).toContainText('Giao thành công');await expect(event).toContainText('Giao mẫu');}
    await detail.getByRole('button',{name:'Thông tin',exact:true}).click();await expect(detail.getByText(/Giao mẫu/)).not.toBeVisible();
    await customerLink.click();
    await expect(page.getByRole('region',{name:'Hồ sơ khách hàng'})).toContainText(customer.name);
    expect(reads).toContain('customers/'+customer.id);
    await page.goto(invoicePath);await detail.getByRole('link',{name:'OLD169',exact:true}).click();
    await expect(page).toHaveURL('/products?q='+product.sku+'&inspect='+product.id);
    await expect(page.getByText(product.name,{exact:true}).first()).toBeVisible();
    await page.goto('/orders/shipments?id='+shipment.id);
    const shipmentDetail=page.getByRole('region',{name:'Chi tiết vận đơn'});
    await expect(shipmentDetail.getByText('Người tạo mẫu',{exact:true})).toBeVisible();
    await expect(shipmentDetail.getByText('Ngày tạo:',{exact:true})).toBeVisible();
    await expect(shipmentDetail.getByText('Người nhận',{exact:true})).toBeVisible();
    await expect(shipmentDetail.getByRole('textbox')).toHaveCount(0);
    await shipmentDetail.getByRole('button',{name:'Lịch sử giao hàng'}).click();
    {const event=shipmentDetail.getByRole('region',{name:'Lịch sử giao hàng'}).getByRole('row').filter({hasText:'Người giao mẫu'});await expect(event).toContainText('Giao thành công');await expect(event).toContainText('Giao mẫu');}
    await shipmentDetail.getByRole('button',{name:'Thông tin',exact:true}).click();
    await expect(shipmentDetail.getByRole('link',{name:'OLD169',exact:true})).toHaveAttribute('href','/products?q='+product.sku+'&inspect='+product.id);
    await shipmentDetail.getByRole('link',{name:invoice.code,exact:true}).click();
    await expect(detail).toContainText(invoice.code);expect(reads).toContain('invoices/'+invoice.id);
  });
}

test('169.4 displays historical SKU and shipment as text without destination rights',async({page})=>{
  const reads=await mock(page,false,false);
  await page.goto('/orders/invoices?id='+invoice.id+'&code='+invoice.code);
  const detail=page.getByRole('region',{name:'Chi tiết hóa đơn'});
  await expect(detail.getByText('OLD169',{exact:true})).toBeVisible();
  await expect(detail.getByRole('link',{name:'OLD169',exact:true})).toHaveCount(0);
  await expect(detail.getByRole('link',{name:invoice.shipmentCode})).toHaveCount(0);
  await expect(detail.getByText('Địa chỉ giao cũ',{exact:true})).toHaveCount(0);
  expect(reads).not.toContain('shipments/'+shipment.id);
});
