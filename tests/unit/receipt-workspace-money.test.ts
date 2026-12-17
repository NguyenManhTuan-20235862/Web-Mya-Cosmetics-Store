import { expect, it } from 'vitest';
import { priceWorkspaceReceipt } from '../../apps/server/src/modules/receiving/receipt-workspace-money.js';

const line = (id: string, price: string | null, quantity = 1, factor = 1) => ({
  id, productId: 'product', quantity, factor, price, discount: { type: 'AMOUNT' as const, value: '0' },
});

it('uses half-up decimals and puts allocated discount remainder on the final eligible line', () => {
  const priced = priceWorkspaceReceipt([line('a', '10.250000', 2, 3), line('b', '10.5'), line('c', '1')], { type: 'PERCENT', value: '10' });
  expect(priced.merchandiseVnd).toBe('33');
  expect(priced.discountVnd).toBe('3');
  expect(priced.payableVnd).toBe('30');
  expect(priced.amounts.map(item => item.allocatedDiscountVnd)).toEqual(['2', '1', '0']);
  expect(priced.groups.get('product')).toEqual({ quantity: 8, value: 30n });
});

it('bounds allocation when the last row has zero value and never mistakes zero price for blank', () => {
  const result = priceWorkspaceReceipt([line('a', '1'), line('b', '1'), line('c', '0')], { type: 'AMOUNT', value: '1' });
  expect(result.amounts.map(item => item.netVnd)).toEqual(['0', '1', '0']);
  expect(() => priceWorkspaceReceipt([line('blank', null)], { type: null, value: '0' })).toThrow(/đơn giá/u);
});
