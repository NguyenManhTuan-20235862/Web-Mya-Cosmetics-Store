import {expect,test,type Page} from '@playwright/test';

const permissions=['product.view','product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.view','invoice.create','shipment.view','shipment.create','invoice.payment.collect'];

async function openPos(page:Page,role:'ADMIN'|'STAFF',pickupAddressConfigured:boolean) {
  const writes:unknown[]=[];
  const profileReads:string[]=[];
  page.on('request',req=>{
    if(new URL(req.url()).pathname.startsWith('/api/v1/settings/store-profile'))profileReads.push(req.url());
  });
  await page.route('**/api/v1/**',r=>r.fulfill({status:503,json:{detail:'Không có dữ liệu mẫu'}}));
  const reply=(path:string,json:object)=>page.route('**/api/v1/'+path,r=>r.fulfill({json}));
  await reply('session',{enabledModules:['goods','stocktake','sales','reports'],id:role,role,displayName:'Người thử',permissions,cashbookWorkspace:role==='ADMIN'});
  await reply('settings/delivery',{defaultDelivery:false,version:1});
  await reply('pos/options',{warehouses:[{id:'wh',name:'Kho'}],priceLists:[],banks:[],pickupAddressConfigured});
  await reply('pos/items*',{items:[{productId:'p',unitId:'u',sku:'M1',name:'Son mẫu',unitName:'hộp',factor:1,onHand:12,unitPriceVnd:'10000'}],total:1,page:1,pageSize:30});
  await reply('pos/customers*',{items:[{id:'c',code:'KH1',name:'Khách mẫu'}]});
  await reply('catalog-settings/categories',[]);
  await reply('sellers',[]);
  await reply('customers/c',{id:'c',name:'Khách mẫu',primaryPhone:'0900000000'});
  await reply('customers/c/addresses',{items:[],version:1});
  await reply('customers/c/debt',{ledgerBalanceVnd:'0',receivableVnd:'0',carrierOutstandingVnd:'0',openingVerified:true});
  await page.route('**/api/v1/delivery-invoices',r=>{
    writes.push(r.request().postDataJSON());
    return r.fulfill({json:{id:'s',code:'VD171',invoiceId:'i',invoiceCode:'HD171'}});
  });
  await page.goto('/orders/pos');
  await expect(page.getByRole('button',{name:'Bán nhanh',exact:true})).toHaveAttribute('aria-pressed','true');
  return {writes,profileReads};
}

for(const width of [390,768,1440]) {
  test('171.2 AC-INV2-11: cảnh báo lấy hàng theo hồ sơ, Admin/Staff vẫn lập được đơn ở '+width+'px',async({page})=>{
    test.setTimeout(90000);
    await page.setViewportSize({width,height:900});
    for(const role of ['ADMIN','STAFF'] as const) {
      for(const configured of [true,false]) {
        await page.unrouteAll({behavior:'ignoreErrors'});
        const {writes,profileReads}=await openPos(page,role,configured);
        const warning=page.getByText('Chưa có địa chỉ lấy hàng.',{exact:false});
        await expect(warning).toHaveCount(0);
        await page.getByRole('button',{name:'Bán giao hàng',exact:true}).click();
        await expect(page.getByLabel('Người nhận')).toBeVisible();
        const options=page.getByRole('combobox',{name:'Kho',exact:true});
        await expect(options).toHaveValue('wh'); // wait for the real options response before asserting absence
        if(configured)await expect(warning).toHaveCount(0);
        else {
          await expect(warning).toBeVisible();
          await expect(warning).toContainText('Bạn vẫn có thể lập hóa đơn giao hàng.');
          const link=warning.getByRole('link',{name:/Thông tin cửa hàng/});
          if(role==='ADMIN'){
            await expect(link).toHaveAttribute('href','/settings/store-profile');
            await expect(link).toHaveAttribute('target','_blank');
          }else{
            await expect(warning).toContainText('Báo Admin');
            await expect(link).toHaveCount(0);
          }
        }
        await page.getByRole('button',{name:/^M1/}).click();
        await page.getByLabel('Khách hàng (F4)').fill('KH1');
        await page.getByRole('button',{name:/^KH1/}).click();
        await page.getByLabel('Người nhận').fill('Người nhận mẫu');
        await page.getByLabel('Điện thoại nhận').fill('0900000000');
        await page.getByLabel('Địa chỉ giao').fill('Địa chỉ nhận mẫu');
        await page.getByLabel(/Xác nhận lập hóa đơn/).check();
        const submit=page.getByRole('button',{name:'Lập hóa đơn giao hàng',exact:true});
        await expect(submit).toBeEnabled();
        await submit.click();
        await expect(page.getByText(/HD171.*VD171/)).toBeVisible();
        expect(writes).toHaveLength(1);
        expect(writes[0]).toMatchObject({warehouseId:'wh',customerId:'c',expectedTotalVnd:'10000',shippingVnd:'0',confirmed:true,
          lines:[{productId:'p',unitId:'u',quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
        expect(profileReads).toEqual([]);
        await page.getByRole('button',{name:'Bán thường',exact:true}).click();
        await expect(warning).toHaveCount(0);
      }
    }
  });
}
