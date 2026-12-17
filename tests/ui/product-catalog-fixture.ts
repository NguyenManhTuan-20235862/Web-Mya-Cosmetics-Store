import type { Page } from '@playwright/test';
import type { components } from '@mya/api-client';

type Product = components['schemas']['Product'];

export async function mockFlatProductCatalog(page: Page, source: () => Product[]) {
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({
    json: { columns: ['sku', 'name', 'stock', 'status'] },
  }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const search = new URL(route.request().url()).searchParams;
    const keyword = search.get('q')?.trim().toLowerCase() ?? '';
    const stock = search.get('stock');
    const unassigned = search.get('unitStatus') === 'unassigned';
    const matched = source().filter(product => {
      const matchesText = [product.name, product.sku].some(value => value.toLowerCase().includes(keyword));
      const matchesStock = stock === 'in' ? product.onHand > 0 : stock === 'out' ? product.onHand <= 0 : true;
      return matchesText && matchesStock && (!unassigned || !product.baseUnit);
    });
    const pageSize = Number(search.get('pageSize') ?? 20);
    const pageNumber = Math.min(Number(search.get('page') ?? 1), Math.max(1, Math.ceil(matched.length / pageSize)));
    const items = matched.slice((pageNumber - 1) * pageSize, pageNumber * pageSize)
      .map(product => ({ id: product.id, name: product.name, isGroup: false, skus: [product] }));
    return route.fulfill({ json: { items, page: pageNumber, pageSize, totalGroups: matched.length, totalSkus: matched.length } });
  });
}
