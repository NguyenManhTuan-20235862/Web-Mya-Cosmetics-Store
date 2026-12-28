import {uiPreviewUrl} from './ui-preview-url.js';
import { expect, test } from '@playwright/test';

const preview = uiPreviewUrl;

test('opens the sample employee list from the shared navigation with eight columns and no star', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/customers');
  await page.getByRole('link', { name: 'Nhân viên', exact: true }).click();
  await expect(page).toHaveURL(preview + '/employees');
  await expect(page.getByRole('heading', { name: 'Danh sách nhân viên' })).toBeVisible();
  const filters = page.getByRole('complementary', { name: 'Bộ lọc nhân viên' });
  await expect(filters.getByRole('radio', { name: 'Đang làm việc' })).toBeChecked();
  await expect(filters.getByLabel('Phòng ban', { exact: true })).toBeVisible();
  await expect(filters.getByLabel('Chức danh', { exact: true })).toBeVisible();
  const table = page.getByRole('table', { name: 'Danh sách nhân viên' });
  await expect(table.getByRole('columnheader')).toHaveCount(8);
  for (const name of ['Mã nhân viên', 'Mã chấm công', 'Tên nhân viên', 'Số điện thoại', 'Số CMND/CCCD', 'Nợ và tạm ứng', 'Ghi chú']) {
    await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible();
  }
  await expect(table.getByRole('row')).toHaveCount(7);
  await expect(table.getByText('Nguyễn Minh Anh', { exact: true })).toBeVisible();
  await expect(table.getByText('Đặng Thảo Vy', { exact: true })).toBeHidden();
  await expect(table.getByRole('checkbox', { name: 'Chọn tất cả nhân viên' })).toBeEnabled();
  await filters.getByLabel('Chức danh', { exact: true }).selectOption('Nhân viên kho');
  await expect(table.getByRole('row')).toHaveCount(3);
  await filters.getByLabel('Chức danh', { exact: true }).selectOption('');
  const inactive = filters.getByRole('radio', { name: 'Đã nghỉ' });
  await inactive.click();
  await expect(inactive).toBeChecked();
  await expect(table.getByRole('row')).toHaveCount(3);
  await expect(table.getByText('Đặng Thảo Vy', { exact: true })).toBeVisible();
  const create = page.getByRole('button', { name: 'Nhân viên', exact: true });
  await create.click();
  await expect(page.getByRole('dialog', { name: 'Thêm mới nhân viên' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(create).toBeFocused();
});

test('creates a sample employee with both form tabs and filters the record locally', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/employees');
  const filters = page.getByRole('complementary', { name: 'Bộ lọc nhân viên' });
  await filters.getByRole('button', { name: 'Tạo mới phòng ban' }).click();
  const department = page.getByRole('dialog', { name: 'Tạo phòng ban' });
  await department.getByLabel('Tên phòng ban').fill('Kho mẫu test');
  await department.getByRole('button', { name: 'Lưu', exact: true }).click();

  await page.getByRole('button', { name: 'Nhân viên', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Thêm mới nhân viên' });
  const name = form.getByLabel('Tên nhân viên', { exact: true });
  await expect(name).toBeFocused();
  await expect(form.getByLabel('Ngân hàng', { exact: true })).toBeHidden();
  const infoTab = form.getByRole('tab', { name: 'Thông tin', exact: true });
  const salaryTab = form.getByRole('tab', { name: 'Thiết lập lương' });
  await infoTab.press('ArrowRight');
  await expect(salaryTab).toBeFocused();
  const salary = form.getByRole('tabpanel', { name: 'Thiết lập lương' });
  await salary.getByLabel('Loại lương').selectOption('Theo tháng');
  await salary.getByRole('switch', { name: 'Thưởng' }).check();
  await expect(salary.getByRole('switch')).toHaveCount(4);
  await form.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(name).toBeFocused();
  await expect(form.getByRole('alert')).toContainText('Tên nhân viên');

  await name.fill('Nhân viên thử Mya');
  await form.getByLabel('Số điện thoại', { exact: true }).fill('000 000 0108');
  await form.getByText('Thông tin công việc', { exact: true }).click();
  await form.getByLabel('Phòng ban', { exact: true }).selectOption('Kho mẫu test');
  await form.getByLabel('Ghi chú', { exact: true }).fill('Mẫu làm việc tại kho');
  await form.getByText('Thông tin cá nhân', { exact: true }).click();
  await form.getByLabel('Số CMND/CCCD', { exact: true }).fill('000000000001');
  await salaryTab.click();
  await expect(salary.getByRole('switch', { name: 'Thưởng' })).toBeChecked();
  await expect(salary.getByLabel('Loại lương')).toHaveValue('Theo tháng');
  await form.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(form).toBeHidden();

  const row = page.getByRole('row').filter({ hasText: 'Nhân viên thử Mya' });
  await expect(row).toContainText('NV000009');
  await expect(row).toContainText('Mẫu làm việc tại kho');
  await row.getByRole('checkbox').check();
  const selectAll = page.getByRole('checkbox', { name: 'Chọn tất cả nhân viên' });
  await expect(selectAll).toHaveJSProperty('indeterminate', true);
  await filters.getByLabel('Phòng ban', { exact: true }).selectOption('Kho mẫu test');
  await expect(selectAll).toBeChecked();
  await expect(row).toBeVisible();
  const inactive = filters.getByRole('radio', { name: 'Đã nghỉ' });
  await inactive.click();
  await expect(inactive).toBeChecked();
  await expect(row).toBeHidden();
  const active = filters.getByRole('radio', { name: 'Đang làm việc' });
  await active.click();
  await expect(active).toBeChecked();
  await page.getByRole('searchbox', { name: 'Tìm nhân viên' }).fill('nv000009');
  await expect(row).toBeVisible();
  await page.getByRole('searchbox', { name: 'Tìm nhân viên' }).fill('ngoai danh sach');
  await expect(page.getByText('Không có nhân viên phù hợp.')).toBeVisible();
});

test('keeps form scrolling and footer actions usable on a small viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await page.goto(preview + '/employees');
  const filterButton = page.getByRole('button', { name: 'Bộ lọc', exact: true });
  await filterButton.click();
  await expect(page.getByRole('complementary', { name: 'Bộ lọc nhân viên' })).toBeInViewport();
  await filterButton.click();
  await page.getByRole('button', { name: 'Nhân viên', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Thêm mới nhân viên' });
  await form.getByText('Thông tin ngân hàng', { exact: true }).click();
  await form.getByLabel('Chủ tài khoản', { exact: true }).scrollIntoViewIfNeeded();
  await expect(form.getByRole('button', { name: 'Lưu', exact: true })).toBeInViewport();
  expect(await form.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual((await form.boundingBox())!.width);
  await form.getByRole('button', { name: 'Bỏ qua' }).click();
  await expect(form).toBeHidden();
});


test('configures the four optional payroll rules and preserves rows when a switch is hidden', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/employees');
  await page.getByRole('button', { name: 'Nhân viên', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Thêm mới nhân viên' });
  await form.getByRole('tab', { name: 'Thiết lập lương' }).click();
  const bonus = form.getByRole('region', { name: 'Thưởng', exact: true });
  await expect(bonus.getByLabel('Loại thưởng')).toBeHidden();
  await bonus.getByRole('switch').check();
  await expect(bonus.getByLabel('Loại thưởng')).toHaveValue('Theo doanh thu cá nhân');
  await expect(bonus.getByLabel('Hình thức')).toHaveValue('Tính theo mức tổng doanh thu');
  await bonus.getByLabel('Doanh thu từ', { exact: true }).fill('250000');
  await bonus.getByLabel('Thưởng theo phần trăm doanh thu', { exact: true }).fill('5');
  await bonus.getByRole('button', { name: 'Thêm thưởng' }).click();
  await expect(bonus.getByRole('button', { name: /Xóa dòng/ })).toHaveCount(2);
  await bonus.getByRole('button', { name: 'Xóa dòng 2' }).click();
  await expect(bonus.getByRole('button', { name: /Xóa dòng/ })).toHaveCount(1);
  await bonus.getByRole('switch').uncheck();
  await expect(bonus.getByLabel('Doanh thu từ', { exact: true })).toBeHidden();
  await bonus.getByRole('switch').check();
  await expect(bonus.getByLabel('Doanh thu từ', { exact: true })).toHaveValue('250000');

  const commission = form.getByRole('region', { name: 'Hoa hồng', exact: true });
  await commission.getByRole('switch').check();
  await commission.getByLabel('Hoa hồng thụ hưởng').selectOption('Bảng hoa hồng bán hàng');

  const allowance = form.getByRole('region', { name: 'Phụ cấp', exact: true });
  await allowance.getByRole('switch').check();
  await expect(allowance.getByLabel('Mức phụ cấp')).toBeDisabled();
  await allowance.getByLabel('Tên phụ cấp').selectOption('Ăn trưa');
  await expect(allowance.getByLabel('Loại phụ cấp')).toHaveValue('Theo tháng');
  await allowance.getByLabel('Mức phụ cấp').fill('300000');

  const deduction = form.getByRole('region', { name: 'Giảm trừ', exact: true });
  await deduction.getByRole('switch').check();
  await expect(deduction.getByLabel('Loại giảm trừ')).toHaveValue('Đi muộn');
  await expect(deduction.getByLabel('Cách áp dụng')).toHaveValue('Theo số lần');
  await deduction.getByLabel('Khoản giảm trừ').fill('50000');

  await form.getByRole('tab', { name: 'Thông tin' }).click();
  await form.getByLabel('Tên nhân viên').fill('Nhân viên cấu hình mẫu');
  await form.getByLabel('Số điện thoại', { exact: true }).fill('000 000 0109');
  await form.getByRole('tab', { name: 'Thiết lập lương' }).click();
  await expect(deduction.getByLabel('Khoản giảm trừ')).toHaveValue('50000');
  await deduction.getByLabel('Khoản giảm trừ').fill('-1');
  await form.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(form.getByRole('alert')).toHaveText('Nhập số nguyên từ 0 trở lên.');
  await expect(deduction.getByLabel('Khoản giảm trừ')).toBeFocused();
  await deduction.getByLabel('Khoản giảm trừ').fill('50000');
  await page.setViewportSize({ width: 390, height: 720 });
  await deduction.getByLabel('Khoản giảm trừ').scrollIntoViewIfNeeded();
  await expect(form.getByRole('button', { name: 'Lưu', exact: true })).toBeInViewport();
  expect(await form.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual((await form.boundingBox())!.width);
  await form.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText('Nhân viên cấu hình mẫu', { exact: true })).toBeVisible();
});



test('opens an inline employee profile by row or keyboard while keeping selection independent', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/employees');
  const table = page.getByRole('table', { name: 'Danh sách nhân viên' });
  const checkbox = table.getByRole('checkbox', { name: 'Chọn NV000001' });
  const profile = table.getByRole('region', { name: 'Chi tiết NV000001' });
  await checkbox.check();
  await expect(profile).toBeHidden();
  await table.getByRole('cell', { name: 'Nguyễn Minh Anh', exact: true }).click();
  await expect(profile.getByRole('heading', { name: 'Nguyễn Minh Anh' })).toBeVisible();
  await expect(profile.getByText('Kho vận', { exact: true })).toBeVisible();
  await expect(profile.getByText('Phụ trách nhập hàng', { exact: true })).toBeVisible();
  await expect(checkbox).toBeChecked();

  const second = table.getByRole('button', { name: 'NV000002', exact: true });
  await second.press('Enter');
  await expect(profile).toBeHidden();
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  const secondProfile = table.getByRole('region', { name: 'Chi tiết NV000002' });
  await expect(secondProfile.getByRole('heading', { name: 'Trần Hoàng Nam' })).toBeVisible();
  await second.press('Enter');
  await expect(secondProfile).toBeHidden();

  await page.setViewportSize({ width: 390, height: 720 });
  await table.getByRole('cell', { name: 'Nguyễn Minh Anh', exact: true }).click();
  await expect(profile.getByRole('heading', { name: 'Nguyễn Minh Anh' })).toBeVisible();
  const scroll = page.getByRole('region', { name: 'Bảng nhân viên có thể cuộn' });
  const bounds = (await scroll.boundingBox())!;
  const detail = (await profile.boundingBox())!;
  expect(detail.x).toBeGreaterThanOrEqual(bounds.x - 1);
  expect(detail.x + detail.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
});
