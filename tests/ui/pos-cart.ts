import type {Locator,Page} from '@playwright/test';

/** Tìm hàng ở ô F3 rồi chọn từ danh sách kết quả. */
export async function addItem(page:Page,text:string,name:RegExp) {
  const search=page.getByLabel('Hàng hóa (F3)');
  await search.fill(text);
  await search.click();
  await page.getByRole('region',{name:'Hàng có thể chọn'}).getByRole('button',{name}).click();
}

/** Chọn khách theo mã; đang có khách thì bỏ chọn trước. */
export async function pickCustomer(page:Page,code:string) {
  const unpick=page.getByRole('button',{name:'Bỏ chọn khách'});
  if(await unpick.count())await unpick.click();
  await page.getByRole('textbox',{name:'Khách hàng (F4)'}).fill(code);
  await page.getByRole('button',{name:new RegExp('^'+code)}).click();
}

/** Bấm một mục trong menu Thao tác khác của dòng hàng. */
export async function lineMenu(scope:Page|Locator,sku:string,action:'Ghi chú'|'Xem tồn') {
  await scope.getByRole('button',{name:'Thao tác khác '+sku}).click();
  await scope.getByRole('button',{name:action+' '+sku}).click();
}

/** Mở ô đơn giá, giảm giá của dòng, làm việc trong đó rồi đóng lại. */
export async function linePrice(scope:Page|Locator,sku:string,work:(panel:Locator)=>Promise<void>) {
  await scope.getByRole('button',{name:'Đơn giá, giảm giá '+sku}).click();
  const panel=scope.getByRole('dialog',{name:'Đơn giá, giảm giá '+sku});
  await work(panel);
  await panel.press('Escape');
}

/** Đổi giảm giá toàn phiếu sang phần trăm. */
export const discountByPercent=(page:Page)=>page.getByRole('group',{name:'Giảm giá toàn phiếu - loại'}).getByRole('button',{name:'%'}).click();
