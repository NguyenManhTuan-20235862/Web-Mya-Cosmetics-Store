import { expect, type Page } from '@playwright/test';

/** Hai ô của bộ lọc thời gian: [0] khoảng có sẵn, [1] tùy chỉnh. */
export const dateBoxes = (page: Page, label: string) => page.getByRole('group', { name: label, exact: true }).getByRole('button');

export async function pickDatePreset(page: Page, label: string, preset: string) {
  await dateBoxes(page, label).nth(0).click();
  await page.getByRole('dialog', { name: label, exact: true }).getByRole('button', { name: preset, exact: true }).click();
}

export async function openDateRange(page: Page, label: string) {
  await dateBoxes(page, label).nth(1).click();
  const dialog = page.getByRole('dialog', { name: label + ' tùy chỉnh', exact: true });
  return { from: dialog.getByLabel('Từ ngày:'), to: dialog.getByLabel('Đến ngày:'), apply: dialog.getByRole('button', { name: 'Áp dụng', exact: true }), dialog };
}

export async function pickDateRange(page: Page, label: string, from: string, to: string) {
  const range = await openDateRange(page, label);
  await range.from.fill(from);
  await range.to.fill(to);
  await range.apply.click();
  await expect(range.dialog).toBeHidden();
}
