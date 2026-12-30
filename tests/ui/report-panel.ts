import type { Page } from '@playwright/test';

/** Các phần của màn Báo cáo. Đổi bộ lọc là màn tự lập lại, không có nút Lọc. */
export function reportScreen(page: Page) {
  const panel = page.getByRole('complementary', { name: 'Bộ lọc báo cáo', exact: true });
  const result = page.getByRole('region', { name: 'Kết quả báo cáo', exact: true });
  const open = async (label: string) => {
    await panel.getByRole('button', { name: new RegExp('^' + label + ' ') }).click();
    return page.getByRole('dialog', { name: label, exact: true });
  };
  return {
    panel, result, open,
    sheet: result.getByRole('region', { name: 'Trang báo cáo', exact: true }),
    /** Dòng hàng hoặc chứng từ, không tính tiêu đề và dòng tổng. */
    lines: result.getByRole('rowheader'),
    total: result.locator('tr.work-total'),
    refresh: () => result.getByRole('button', { name: 'Làm mới', exact: true }).click(),
    view: (name: 'Biểu đồ' | 'Báo cáo') => panel.getByRole('button', { name, exact: true }).click(),
    async section(name: string) {
      const menu = page.getByRole('banner').getByRole('navigation', { name: 'Quản lý' });
      await menu.getByRole('button', { name: 'Báo cáo', exact: true }).click();
      await menu.locator('a[href^="/reports/"]').filter({ hasText: new RegExp('^' + name + '$') }).click();
    },
    /** Chọn một khách trong hộp Khách hàng. */
    async customer(name: string, find = '') {
      const dialog = await open('Khách hàng');
      if (find) await dialog.getByRole('searchbox').fill(find);
      await dialog.getByRole('button', { name, exact: true }).click();
    },
    /** Tích đúng các mục này trong một bộ lọc nhiều lựa chọn. */
    async pick(label: string, ...names: (string | RegExp)[]) {
      const dialog = await open(label);
      await dialog.getByRole('checkbox').first().waitFor();
      while (await dialog.getByRole('checkbox', { checked: true, disabled: false }).count()) await dialog.getByRole('checkbox', { checked: true, disabled: false }).first().uncheck();
      for (const name of names) await dialog.getByRole('checkbox', { name }).check();
      await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    },
    /** Bấm rồi chờ đúng lần lập báo cáo mà thao tác đó gây ra; trả về bộ lọc đã gửi. */
    async send(action: () => Promise<unknown>, status = 201) {
      const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/v1/reports/snapshots') && r.request().method() === 'POST'), action()]);
      if (response.status() !== status) throw new Error('Lập báo cáo trả ' + response.status() + ', mong ' + status);
      return response.request().postDataJSON() as Record<string, unknown> & { report: string };
    },
    /** Như send nhưng trả cả bản báo cáo máy chủ vừa lập, chờ tới khi bản đó hiện lên. */
    async built(action: () => Promise<unknown>) {
      const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/v1/reports/snapshots') && r.request().method() === 'POST'), action()]);
      if (response.status() !== 201) throw new Error('Lập báo cáo trả ' + response.status() + ': ' + await response.text());
      const data = await response.json();
      await result.and(page.locator('[aria-busy="false"]')).waitFor();
      return { data, input: response.request().postDataJSON() };
    },
  };
}
