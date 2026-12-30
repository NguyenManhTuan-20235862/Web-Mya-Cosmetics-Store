import {expect,test} from '@playwright/test';

const id='10000000-0000-4000-8000-000000000001';
const pdf='10000000-0000-4000-8000-000000000002';
const time='2026-12-17T11:00:00.000Z';
test('invoice preview waits for immutable PDF and never offers browser print as saved PDF',async({page})=>{
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],
    id:'admin',displayName:'Admin fixture',role:'ADMIN',cashbookWorkspace:true,permissions:[],
  }}));
  await page.route('**/api/v1/invoices/'+id+'?*',route=>route.fulfill({json:{
    id,code:'HD-PRINT',completedAt:time,totalVnd:'10000',customerName:'Test customer',
    lines:[{id:'line',sku:'S01',name:'Son',quantity:1,unitName:'Cây',unitPriceVnd:'10000'}],
  }}));
  let status='PENDING';
  await page.route('**/api/v1/print-documents/source/POS_INVOICE/'+id,route=>route.fulfill({json:[{id:pdf,format:'K80',status,sourceVersion:1}]}));
  await page.goto('/orders/invoices/'+id+'/print/k80');
  await expect(page.getByText('Đang tạo PDF K80.')).toBeVisible();
  await expect(page.getByRole('link',{name:'Mở PDF K80'})).toHaveCount(0);
  status='READY';
  await page.getByRole('button',{name:'Kiểm tra lại'}).click();
  await expect(page.getByRole('link',{name:'Mở PDF K80'})).toHaveAttribute('href','/api/v1/print-documents/'+pdf+'/pdf');
  await expect(page.getByText('Chỉ xem thông tin, không phải bản PDF đã lưu.')).toBeVisible();
  await page.goto('/orders/invoices/'+id+'/print/a4');
  await expect(page.getByText('Chưa có bản PDF A4 đã lưu.')).toBeVisible();
  await expect(page.getByRole('link',{name:'Mở PDF A4'})).toHaveCount(0);
  await page.route('**/api/v1/print-documents/source/POS_INVOICE/'+id,route=>route.fulfill({json:[{id:pdf,format:'A4',status:'FAILED',sourceVersion:1}]}));
  await page.getByRole('button',{name:'Kiểm tra lại'}).click();
  await expect(page.getByText('Tạo PDF A4 thất bại.')).toBeVisible();
  await expect(page.getByRole('link',{name:'Mở PDF A4'})).toHaveCount(0);
});
test('Staff booking does not query or expose Admin-only print snapshots',async({page})=>{
  await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],
    id:'staff',displayName:'Staff fixture',role:'STAFF',cashbookWorkspace:true,permissions:['booking.view','product.view','product.saleprice.view'],
  }}));
  await page.route('**/api/v1/bookings**',route=>route.fulfill({json:{
    items:[{id,code:'DH-PRINT',status:'OPEN',lines:[],version:1}],total:1,
  }}));
  let calls=0;
  await page.route('**/api/v1/print-documents/**',route=>{calls++;return route.fulfill({status:403});});
  await page.goto('/orders/bookings');
  const code=page.getByRole('button',{name:'DH-PRINT',exact:true});
  await code.click();
  await expect(code).toHaveAttribute('aria-expanded','true');
  await expect(page.getByRole('region',{name:'Bản in PDF'})).toHaveCount(0);
  expect(calls).toBe(0);
});
