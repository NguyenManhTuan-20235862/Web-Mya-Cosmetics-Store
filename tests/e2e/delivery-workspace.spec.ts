import {expect,test} from '@playwright/test';

const session=process.env.MYA_DELIVERY_E2E_SESSION;
test.skip(!session,'Requires the isolated delivery browser fixture');

test('lập vận đơn, bàn giao, giao thành công rồi mới ghi thu COD và phí hãng',async({context,page,baseURL})=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.goto('/orders/shipments');
  await page.getByRole('link',{name:'Bán giao hàng',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Bán giao hàng',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/DEL-E2E.*Hộp giao thử/}).click();
  await page.getByLabel('Khách hàng (F4)').fill('KH-E2E');
  await page.getByRole('button',{name:/KH-E2E.*Khách giao thử/}).click();
  await page.getByLabel('Người nhận',{exact:true}).fill('Người nhận thử');
  await page.getByLabel('Điện thoại nhận').fill('0902000110');
  await page.getByLabel('Địa chỉ giao').fill('Địa chỉ fixture');
  await page.getByLabel('Phí giao hàng',{exact:true}).fill('3000');
  await page.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();
  await page.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  const saved=page.getByRole('status').filter({hasText:'Đã lập'});
  await expect(saved).toContainText('Vận đơn VD');
  const code=(await saved.textContent())?.match(/VD\d+/u)?.[0];
  expect(code).toBeTruthy();
  await page.goto('/orders/shipments');
  await page.getByRole('button',{name:code!,exact:true}).click();
  await page.getByLabel('Người giao nội bộ').selectOption({label:'Nhân viên giao thử'});
  await page.getByRole('button',{name:'Lưu phân công'}).click();
  await expect(page.getByRole('heading',{name:'Lịch sử phân công'})).toBeVisible();
  await page.getByRole('checkbox',{name:'Chọn '+code}).check();
  await page.getByRole('button',{name:'Xuất file'}).click();
  const downloading=page.waitForEvent('download');
  await page.getByRole('button',{name:'Tải xuống'}).click();
  expect((await downloading).suggestedFilename()).toMatch(/^VanDon.*\.xlsx$/u);
  async function move(next:string) {
    await page.getByLabel('Hành động').selectOption({label:next});
    await page.getByLabel('Xác nhận cập nhật').check();
    await page.getByRole('button',{name:'Lưu trạng thái'}).click();
    await expect(page.getByRole('heading',{name:code+' · '+next})).toBeVisible();
  }
  await move('Đang lấy hàng');await move('Đã lấy hàng');await move('Đang giao hàng');await move('Giao thành công');
  await expect(page.getByText(/COD đã xác nhận\s*0\s*₫/u)).toBeVisible();
  await page.getByRole('link',{name:'Xác nhận COD',exact:true}).click();
  await page.getByRole('button',{name:new RegExp('^'+code+' ')}).click();
  await page.getByLabel('Tài khoản nhận').selectOption({label:'Ngân hàng giao thử'});
  await page.getByLabel('Tham chiếu đối soát').fill('FIXTURE-COD-E2E');
  await page.getByLabel('Tiền thực vào quỹ '+code).fill('30000');
  await page.getByLabel('Phí hãng đã trừ '+code).fill('3000');
  await page.getByLabel('Xác nhận đã thực nhận các khoản trên').check();
  await page.getByRole('button',{name:'Ghi COD vào Sổ quỹ'}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã ghi nhận COD'})).toBeVisible();
  await page.goto('/orders/delivery');
  const chart=page.getByRole('region',{name:'Biểu đồ trạng thái vận đơn'});
  await expect(chart).toBeVisible();
  const legend=chart.getByRole('list').getByRole('link',{name:/Giao thành công/});
  await expect(legend).toContainText('100%');
  await chart.getByLabel('Tiêu chí').selectOption('codVnd');
  await expect(legend).toContainText(/33[.\s]000/u);
  await chart.getByLabel('Tiêu chí').selectOption('shippingVnd');
  await expect(legend).toContainText(/3[.\s]000/u);
  await legend.click();
  await expect(page).toHaveURL(/state=DELIVERED/);
  await expect(page.getByRole('button',{name:code!,exact:true})).toBeVisible();
  await page.goto('/orders/delivery');
  await page.getByLabel('Đến ngày').fill('2090-01-02');
  await page.getByLabel('Từ ngày').fill('2090-01-01');
  await expect(page.getByText('Không có giá trị trong kỳ cho tiêu chí này.')).toBeVisible();
  await expect(page.getByText('Không có vận đơn trong kỳ.')).toBeVisible();
  const vouchers=await page.request.get(baseURL+'/api/v1/cashbook/vouchers');
  expect(vouchers.ok()).toBeTruthy();
  const items=(await vouchers.json()).items as {sourceCode:string;sourceKind:string;amountVnd:string}[];
  expect(items.filter(i=>i.sourceCode===code).map(i=>[i.sourceKind,i.amountVnd])).toEqual(expect.arrayContaining([
    ['DELIVERY_COD','33000'],['DELIVERY_COD_FEE','-3000'],
  ]));
});
