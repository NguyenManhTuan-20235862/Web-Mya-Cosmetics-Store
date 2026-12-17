import type { Page } from '@playwright/test';

export const catalogCategory = { id: 'd41bc6fa-a642-4926-b4f8-d13ea66c8c8f', name: 'Chăm sóc da',
  kind: 'categories', parentId: null, sortOrder: 0, skuCount: 0 };

export async function mockCatalogSettings(page: Page) {
  await page.route('**/api/v1/catalog-settings/*', route => route.fulfill({
    json: route.request().url().endsWith('/categories') ? [catalogCategory] : [],
  }));
}
