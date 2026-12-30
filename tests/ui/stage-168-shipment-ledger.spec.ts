import {expect,test,type Page} from '@playwright/test';
const id=(n:number)=>'30000000-0000-4000-8000-'+String(n).padStart(12,'0');
const at='2026-12-24T03:00:00Z'; // previous month at the fixed test clock
const sku={id:id(1),sku:'LED168',name:'Hàng giao mẫu',onHand:10,baseUnit:{id:id(9),name:'Hộp'},active:true};
const shipment={id:id(2),invoiceId:id(3),code:'VD000168',invoiceCode:'HD000168',state:'RETURNED',invoiceStatus:'FAILED_DELIVERY',createdAt:at,version:7};
const detail={...shipment,recipient:'Người nhận mẫu',phone:'0900000000',address:'Địa chỉ mẫu',customerName:'Khách mẫu',warehouseId:id(80),expectedAt:null,
  totalVnd:'30000',shippingVnd:'0',codVnd:'0',codReceivedVnd:'0',codRemainingVnd:'0',carrierShortfallVnd:'0',cancellable:false,allowed:[],
  lines:[{id:id(4),sku:sku.sku,name:sku.name,unitName:'Hộp',quantity:1,unitPriceVnd:'30000',netVnd:'30000'}],events:[],assignmentHistory:[],returnItems:[],payments:[]};
const source={id:shipment.id,code:shipment.code};
async function mock(page:Page,allowed:boolean){
  const permissions=['product.view','product.ledger.view',...(allowed?['product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.view','shipment.view']:[])];
  const reads:string[]=[];
  const replies:Record<string,unknown>={
    session:{enabledModules:['goods','sales'],id:id(99),role:'STAFF',displayName:'Nhân viên mẫu',permissions},
    'product-list-columns':{columns:['sku','name','stock']},
    'product-catalog':{items:[{id:sku.id,name:sku.name,isGroup:false,skus:[sku]}],page:1,pageSize:20,totalGroups:1,totalSkus:1},
    ['products/'+sku.id+'/stock-ledger']:[
      {id:id(7),kind:'DELIVERY_RETURN',delta:1,before:9,after:10,occurredAt:at,...(allowed?{shipment:source}:{})},
      {id:id(6),kind:'PICKUP',delta:-1,before:10,after:9,occurredAt:at,...(allowed?{shipment:source}:{})},
    ],
    shipments:{items:[shipment],total:1,page:1,pageSize:20},['shipments/'+shipment.id]:detail,'shipment-creators':{items:[]},
    ['products/'+sku.id+'/images']:[],['products/'+sku.id+'/units']:[],
  };
  await page.route('**/api/v1/**',route=>{
    const path=new URL(route.request().url()).pathname.replace('/api/v1/','');
    if(path.startsWith('shipments/'))reads.push(path);
    if(path==='shipments'){const q=new URL(route.request().url()).searchParams;expect(q.has('from')).toBe(false);expect(q.has('to')).toBe(false);expect(q.get('q')).toBe(shipment.code);}
    if(!allowed&&path.startsWith('shipments'))return route.fulfill({status:403,json:{detail:'Không có quyền'}});
    return route.fulfill(path in replies?{json:replies[path]}:{status:404,json:{detail:'Không có dữ liệu mẫu'}});
  });
  return reads;
}
for(const width of [390,768,1440]){
  test('HH30/HH33 both ledger shipment links open the same actual shipment route '+width,async({page})=>{
    await page.clock.setFixedTime(new Date('2026-12-31T17:10:00Z')); // January in Vietnam
    await page.setViewportSize({width,height:900});const reads=await mock(page,true);
    for(const kind of ['Lấy hàng giao','Chuyển hoàn']){
      await page.goto('/products');
      const ledgerTrigger=page.getByRole('button',{name:'Xem thẻ kho '+sku.sku});
      await ledgerTrigger.click();
      const ledger=page.getByRole('dialog',{name:'Thẻ kho',exact:true});
      const row=ledger.getByRole('row').filter({hasText:kind});
      const link=row.getByRole('link',{name:shipment.code,exact:true});
      await link.scrollIntoViewIfNeeded();await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href','/orders/shipments?q='+shipment.code+'&id='+shipment.id);
      await link.focus();await page.keyboard.press('Enter');
      await expect(page).toHaveURL('/orders/shipments?q='+shipment.code+'&id='+shipment.id);
      const target=page.getByRole('region',{name:'Chi tiết vận đơn'});
      await expect(target).toBeVisible();await expect(target).toContainText('Người nhận mẫu');
    }
    expect(reads).toContain('shipments/'+shipment.id);
    expect(new Set(reads)).toEqual(new Set(['shipments/'+shipment.id]));
  });
  test('HH30/HH33 out-of-scope staff sees quantities but no shipment code or link '+width,async({page})=>{
    await page.setViewportSize({width,height:900});const reads=await mock(page,false);
    await page.goto('/products');
    await page.getByRole('button',{name:'Xem thẻ kho '+sku.sku}).click();
    const ledger=page.getByRole('dialog',{name:'Thẻ kho',exact:true});
    for(const kind of ['Lấy hàng giao','Chuyển hoàn']){
      const row=ledger.getByRole('row').filter({hasText:kind});
      await expect(row.getByRole('cell').nth(0)).toHaveText('—');
      await expect(row.getByRole('link')).toHaveCount(0);
    }
    await expect(ledger).not.toContainText(shipment.code);expect(reads).toEqual([]);
  });
}