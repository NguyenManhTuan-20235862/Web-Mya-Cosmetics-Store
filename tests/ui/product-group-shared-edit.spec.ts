import { expect, test } from '@playwright/test';
import { mockCatalogSettings } from './catalog-settings-fixture';
import { catalogSession } from './staff';

const a = '66f54b16-d485-4575-a6cf-98ade1f28130';
const b = '66f54b16-d485-4575-a6cf-98ade1f28131';
const c = '66f54b16-d485-4575-a6cf-98ade1f28132';
const product = { id: a, sku: 'HH25-A', name: 'Son chung — Đỏ', baseUnit: null, onHand: 12, salePrice: 250000 };
const fields = { baseName: 'Son chung', categoryId: null, brandId: null, description: '', orderNote: '', invoiceNote: '' };
const common = [{ id: a, sku: 'HH25-A', name: product.name }, { id: b, sku: 'HH25-B', name: 'Son chung — Hồng' }];

test('bulk edit is opt-in, previews exact SKU set and requires renewed confirmation after conflict', async ({ page }) => {
  await mockCatalogSettings(page);
  await page.route('**/api/v1/session', route => route.fulfill({ json: {
    id:'editor-hh25', ...catalogSession('EDITOR'), displayName:'Thử HH25',
  } }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku','name','stock','status'] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items:[{id:'shared-group',name:'Son chung',isGroup:true,skus:[product]}], page:1,pageSize:20,totalGroups:1,totalSkus:1,
  } }));
  await page.route('**/api/v1/products/*/images', route => route.fulfill({ json: [] }));
  const posted: unknown[] = [];
  let current = 'a'.repeat(64);
  await page.route('**/api/v1/products/*/shared-edit', route => {
    if (route.request().method()==='GET') return route.fulfill({ json: {
      version:current, fields, skus:posted.length ? [...common,{id:c,sku:'HH25-C',name:'Son chung — Cam'}] : common,
    } });
    posted.push(route.request().postDataJSON());
    if(posted.length===1){current='b'.repeat(64);return route.fulfill({status:409,json:{detail:'Nhóm đã thay đổi.'}});}
    return route.fulfill({json:{groupId:'shared-group',updatedSkus:3}});
  });
  await page.goto('/products');
  await page.getByRole('button',{name:'Son chung',exact:true}).click();
  await page.getByRole('button',{name:product.name,exact:true}).click();
  const detail=page.getByRole('region',{name:'Chi tiết HH25-A'});
  await detail.getByRole('button',{name:'Thao tác khác',exact:true}).click();
  await detail.getByRole('button',{name:'Sửa thông tin chung',exact:true}).click();
  const modal=page.getByRole('dialog');
  await expect(modal.getByRole('button',{name:'Xem trước',exact:true})).toBeDisabled();
  await modal.getByLabel('Tên cơ sở',{exact:true}).fill('Son đổi tên');
  await modal.getByLabel('Ghi chú đặt hàng',{exact:true}).fill('Ghi chú chung');
  // PRD-AC-20: ô tích mặc định tắt, chú thích nêu đúng trường dùng chung và trường giữ riêng.
  const applyAll=modal.getByRole('checkbox',{name:'Áp dụng cho cả nhóm',exact:true});
  await expect(applyAll).not.toBeChecked();
  await expect(applyAll).toHaveAccessibleDescription('Chỉ áp dụng những trường bạn sửa trong số: Tên cơ sở, Nhóm hàng, Thương hiệu, Mô tả, Ghi chú đặt hàng, Ghi chú hóa đơn. Giá bán, mã vạch, mã SKU, tồn kho, ảnh và đơn vị của từng SKU giữ nguyên.');
  await expect(modal.getByRole('button',{name:'Xem trước',exact:true})).toBeDisabled();
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    await applyAll.scrollIntoViewIfNeeded();
    expect(await modal.evaluate(node=>node.scrollWidth>node.clientWidth)).toBe(false);
  }
  await applyAll.press('Space');
  await expect(applyAll).toBeChecked();
  await modal.getByRole('button',{name:'Xem trước',exact:true}).click();
  expect(posted).toHaveLength(0);
  await expect(modal.getByRole('list',{name:'SKU sẽ áp dụng'})).toContainText('HH25-B');
  await modal.getByRole('button',{name:'Áp dụng cho 2 SKU',exact:true}).click();
  await expect(modal.getByRole('alert')).toContainText('Nhóm đã thay đổi.');
  expect(posted[0]).toEqual({version:'a'.repeat(64),confirmed:true,changes:{baseName:'Son đổi tên',orderNote:'Ghi chú chung'}});
  await modal.getByRole('button',{name:'Tải lại danh sách',exact:true}).click();
  expect(posted).toHaveLength(1);
  await expect(modal.getByLabel('Tên cơ sở',{exact:true})).toHaveValue('Son đổi tên');
  await modal.getByRole('button',{name:'Xem trước',exact:true}).click();
  await expect(modal.getByRole('list',{name:'SKU sẽ áp dụng'})).toContainText('HH25-C');
  await modal.getByRole('button',{name:'Áp dụng cho 3 SKU',exact:true}).click();
  await expect(detail.getByRole('status')).toContainText('Đã cập nhật 3 SKU');
  expect(posted[1]).toEqual({version:'b'.repeat(64),confirmed:true,changes:{baseName:'Son đổi tên',orderNote:'Ghi chú chung'}});
});
