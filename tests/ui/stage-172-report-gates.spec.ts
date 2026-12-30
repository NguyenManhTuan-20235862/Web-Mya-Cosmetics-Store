import {expect,test,type Page} from '@playwright/test';
import {reportScreen} from './report-panel.js';

const id=(n:number)=>'17200000-0000-4000-8000-'+String(n).padStart(12,'0');
const stamp='2026-12-26T03:00:00Z';
const sku='GATE-759';
async function session(page:Page,role:'ADMIN'|'STAFF'){
  await page.route('**/api/v1/**',r=>r.fulfill({status:404,json:{detail:'Không có fixture'}}));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{id:id(1),role,displayName:'Mẫu báo cáo',
    permissions:role==='ADMIN'?[]:['report.daily.view','report.daily.view.others'],
    enabledModules:['goods','stocktake','sales','reports'],cashbookWorkspace:role==='ADMIN'}}));
  await page.route('**/api/v1/reports/filter-options',r=>r.fulfill({json:{customers:[],creators:[],sellers:[],categories:[],truncated:false}}));
}
async function reports(page:Page,role:'ADMIN'|'STAFF'){
  await session(page,role);
  let input:{report:string}={report:'DAILY_SALES'};
  const snapshot=()=>{
    const goods=input.report==='DAILY_GOODS'||input.report==='GOODS_SALES';
    return {id:id(2),filters:input,asOf:stamp,expiresAt:stamp,coverage:'POSTED_TEST',page:1,pageSize:20,count:1,matched:1,totalVnd:role==='ADMIN'?'759000':null,
      projection:{money:role==='ADMIN',notes:[],columns:goods?[{label:'SKU',money:false}]:[]},
      rows:[{id:id(3),code:goods?sku:'TH000034',label:goods?'Hàng mẫu':'Trả hàng bán',at:stamp,amountVnd:role==='ADMIN'?'759000':null,
        values:goods?[sku]:[]}],series:[],top10:[]};
  };
  await page.route('**/api/v1/reports/snapshots',r=>{
    input=r.request().postDataJSON();
    return r.fulfill({status:201,json:snapshot()});
  });
  await page.route('**/api/v1/reports/snapshots/*',r=>r.fulfill({json:snapshot()}));
}
const pendingNames=/VAT|Thuế VAT|Hàng đổi|Đổi hàng|Loại hàng/u;

test('172.3 AC-REPORT-002: actual receipt and expense dialogs use only cashbook, no legacy finance links',async({page})=>{
  await session(page,'ADMIN');
  await page.route('**/api/v1/cashbook/categories',r=>r.fulfill({json:{items:[
    {id:'OTHER_RECEIPT',name:'Thu nhập khác',direction:'receipt',active:true,system:true,manual:true,accounted:true},
    {id:'OTHER_EXPENSE',name:'Chi phí khác',direction:'expense',active:true,system:true,manual:true,accounted:true}]}}));
  await page.route('**/api/v1/cashbook/vouchers?*',r=>r.fulfill({json:{items:[],total:0,page:1,pageSize:20,
    funds:[{id:id(4),name:'Quỹ mẫu',active:true,kind:'CASH'}],totals:{openingVnd:'0',receivedVnd:'0',paidVnd:'0',balanceVnd:'0'}}}));
  const postings:Record<string,unknown>[]=[];
  await page.route('**/api/v1/cashbook/vouchers',r=>{
    postings.push(r.request().postDataJSON());
    return r.fulfill({status:201,json:{id:id(5),code:postings.length===1?'PT000001':'PC000002',amountVnd:postings.length===1?'100000':'-25000',accountId:id(4)}});
  });
  await page.goto('/cashbook');
  const wanted=[['receipt','Phiếu thu','OTHER_RECEIPT','100000','PT000001'],['expense','Phiếu chi','OTHER_EXPENSE','25000','PC000002']] as const;
  for(const [direction,trigger,category,amount,code] of wanted){
    await page.getByRole('button',{name:trigger,exact:true}).click();
    const dialog=page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('a[href]')).toHaveCount(0);
    await expect(dialog.getByText(/Báo cáo tài chính|Tài chính/u)).toHaveCount(0);
    await dialog.getByRole('combobox',{name:direction==='receipt'?'Loại thu':'Loại chi',exact:true}).selectOption(category);
    await dialog.getByRole('combobox',{name:direction==='receipt'?'Quỹ thu':'Quỹ chi',exact:true}).selectOption(id(4));
    await dialog.getByLabel(direction==='receipt'?'Tên người nộp':'Tên người nhận',{exact:true}).fill('Người mẫu');
    await dialog.getByLabel('Số tiền (₫)').fill(amount);
    await dialog.getByLabel('Ghi chú').fill('Thu chi thử');
    await dialog.getByRole('checkbox',{name:/^Xác nhận khoản tiền đã thực/}).check();
    await dialog.getByRole('button',{name:'Lưu',exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:'Đã ghi phiếu '+code})).toBeVisible();
    expect(postings.at(-1)).toMatchObject({accountId:id(4),direction,categoryId:category,amountVnd:amount,confirmed:true});
  }
  expect(postings).toHaveLength(2);
});

test('172.3 AC-REPORT-041 AC-RSALES-030 AC-RGOODS-006: live report controls never expose pending VAT, exchange or goods-type filters',async({page})=>{
  await reports(page,'ADMIN');
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/reports');
  const {panel,result,lines,section}=reportScreen(page);
  const content=panel.getByLabel('Mối quan tâm');
  const closed=async()=>{
    await expect(panel.getByLabel(pendingNames)).toHaveCount(0);
    await expect(result.getByRole('columnheader',{name:pendingNames})).toHaveCount(0);
    await expect(result.getByRole('button',{name:pendingNames})).toHaveCount(0);
  };
  await expect(lines.filter({hasText:'TH000034'})).toBeVisible();
  await expect(content.locator('option')).toHaveText(['Bán hàng','Hàng hóa','Thu chi']);
  await closed();
  await content.selectOption('DAILY_GOODS');
  await expect(lines.filter({hasText:sku})).toBeVisible();
  await closed();
  const menu=page.getByRole('banner').getByRole('navigation',{name:'Quản lý'});
  await menu.getByRole('button',{name:'Báo cáo',exact:true}).click();
  await expect(menu.locator('a[href^="/reports/"]')).toHaveText(['Cuối ngày','Bán hàng','Đặt hàng','Hàng hóa','Khách hàng','Nhà cung cấp','Nhân viên']);
  await page.keyboard.press('Escape');
  await section('Bán hàng');
  await expect(content.locator('option')).toHaveText(['Thời gian','Lợi nhuận gộp','Trả hàng','Giảm giá hóa đơn','Nhân viên']);
  await content.selectOption('SALES_RETURNS');
  await expect(lines.filter({hasText:'TH000034'})).toBeVisible();
  await closed();
  await section('Hàng hóa');
  await expect(lines.filter({hasText:sku})).toBeVisible();
  await expect(panel.locator('.report-merge label')).toHaveText(['Gộp hàng hóa cùng loại','Gộp theo nhóm hàng']);
  await closed();
});
test('172.3 AC-RGOODS-021: product drilldown stays pending, viewer controls work, Staff report cannot enter catalog route',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await reports(page,'ADMIN');
  await page.goto('/reports?report=GOODS_SALES');
  const {panel,result}=reportScreen(page);
  const code=result.getByRole('rowheader',{name:sku});
  await expect(code).toBeVisible();
  await expect(code.getByRole('link')).toHaveCount(0);
  await expect(panel.getByLabel('Hướng giấy')).toHaveValue('portrait');
  await panel.getByLabel('Hướng giấy').selectOption('landscape');
  await expect(result.locator('.report-desk')).toHaveAttribute('data-orientation','landscape');
  await result.getByRole('button',{name:'Phóng to'}).click();
  await expect(result.getByText('110%',{exact:true})).toBeVisible();
  await result.getByRole('button',{name:'Thu nhỏ'}).click();
  await expect(result.getByText('100%',{exact:true})).toBeVisible();
  for(const name of ['Trang trước','Trang sau'])await expect(result.getByRole('button',{name,exact:true})).toBeDisabled();

  await reports(page,'STAFF');
  const catalogCalls:string[]=[];
  page.on('request',r=>{if(/\/api\/v1\/(products|product-catalog)(?:[/?]|$)/u.test(r.url()))catalogCalls.push(r.url());});
  await page.goto('/reports?report=DAILY_GOODS');
  await expect(code).toBeVisible();
  await expect(code.getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('navigation',{name:'Quản lý'}).getByRole('link',{name:'Hàng hóa',exact:true})).toHaveCount(0);
  await page.goto('/reports?report=GOODS_SALES');
  await expect(page.getByRole('heading',{level:1,name:'Báo cáo cuối ngày'})).toBeVisible();
  await page.goto('/products?id='+id(3));
  await expect(page).toHaveURL(/\/$/u);
  expect(catalogCalls).toEqual([]);
});

test('172.3/174 AC-RSALES-030: ordinary return keeps 759000 liability separate from explicitly opened exchange',async({page})=>{
  await session(page,'ADMIN');
  const invoice={id:id(8),code:'HD000008',sourceKind:'POS',status:'COMPLETED',completedAt:stamp,totalVnd:'759000',customerCode:null,customerName:null,sellerName:null,shipmentId:null,lines:[]};
  await page.route('**/api/v1/sellers',r=>r.fulfill({json:[]}));
  await page.route('**/api/v1/sales-returns/filter-options',r=>r.fulfill({json:{creators:[]}}));
  await page.route('**/api/v1/sales-returns?*',r=>r.fulfill({json:{items:[],total:0,page:1,pageSize:20}}));
  await page.route('**/api/v1/invoices?*',r=>r.fulfill({json:{items:[invoice],total:1,page:1,pageSize:10}}));
  await page.route('**/api/v1/invoices/'+id(8)+'?*',r=>r.fulfill({json:invoice}));
  await page.route('**/api/v1/settings/delivery',r=>r.fulfill({json:{defaultDelivery:false,version:1}}));
  await page.route('**/api/v1/pos/options',r=>r.fulfill({json:{warehouses:[{id:id(4),name:'Kho mẫu'}],priceLists:[],banks:[]}}));
  await page.route('**/api/v1/sales-returns/exchange-options',r=>r.fulfill({json:{warehouses:[],priceLists:[],banks:[],funds:[]}}));
  await page.route('**/api/v1/sales-returns/exchange-preview',r=>r.fulfill({json:{returnValueVnd:'759000',debtOffsetVnd:'0',creditVnd:'0',additionalVnd:'0',refundDueVnd:'759000'}}));
  await page.route('**/api/v1/sales-returns/exchange-source?*',r=>r.fulfill({json:{warehouseId:id(4),invoiceCode:'HD000008',lines:[{
    invoiceLineId:id(9),sku,name:'Hàng mẫu',unitName:'Hộp',unitPriceVnd:'759000',quantitySold:1,quantityRemaining:1,netVnd:'759000'}]}}));
  let posted:unknown;
  await page.route('**/api/v1/sales-returns',r=>{
    posted=r.request().postDataJSON();
    return r.fulfill({status:200,json:{id:id(10),code:'TH000010',debtOffsetVnd:'0',refundDueVnd:'759000'}});
  });
  await page.goto('/orders/sales-returns');
  await page.getByRole('link',{name:'Trả hàng',exact:true}).and(page.locator('.work-create')).click();
  await page.getByRole('dialog',{name:'Chọn hóa đơn trả hàng'}).getByRole('button',{name:'Chọn HD000008'}).click();
  await page.getByLabel('Số lượng trả '+sku).fill('1');
  const pay=page.getByRole('complementary',{name:'Tiền trả hàng'});
  await expect(pay.locator('.pos-row').filter({hasText:'Tổng tiền hàng trả'})).toContainText('759.000');
  await expect(pay).toContainText('Ghi hàng trả xong sẽ mở phần chọn quỹ và số tiền trả khách.');
  // DEC-174-001: có ô tìm hàng đổi riêng; phiếu trả thường không tự thành đổi hàng.
  await expect(page.getByRole('searchbox',{name:'Tìm hàng đổi (F7)'})).toBeVisible();
  await expect(page.getByRole('region',{name:'Hàng đổi lấy'}).getByRole('listitem')).toHaveCount(0);
  await expect(pay.getByText(/hàng đổi/iu)).toHaveCount(0);
  await pay.getByLabel('Lý do trả hàng').fill('Hàng mẫu');
  await pay.getByRole('checkbox').check();
  await pay.getByRole('button',{name:/^Trả hàng/}).click();
  await expect(page.getByRole('heading',{name:'Đã ghi phiếu trả TH000010'})).toBeVisible();
  await expect(page.getByText(/Cần trả khách 759\.000/)).toBeVisible();
  expect(posted).toEqual({requestId:expect.any(String),invoiceId:id(8),lines:[{invoiceLineId:id(9),quantity:1}],reason:'Hàng mẫu',confirmedSellable:true,expectedValueVnd:'759000'});
});
