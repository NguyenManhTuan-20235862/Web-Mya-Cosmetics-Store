import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { paths } from '../../packages/api-client/src/generated.js';

const spec = JSON.parse(readFileSync(new URL('../../docs/openapi.yaml', import.meta.url), 'utf8'));
const prefix = '/api/v1/integration/origin';
const operations = [
  ['/catalog', 'get', 'catalog.read'],
  ['/catalog/changes', 'get', 'catalog.read'],
  ['/checkout/validate', 'post', 'catalog.read'],
  ['/orders', 'post', 'orders.write'],
  ['/orders/lookup', 'post', 'orders.read'],
  ['/orders/{originOrderId}', 'get', 'orders.read'],
  ['/orders/{originOrderId}/cancel', 'post', 'orders.write'],
  ['/events', 'get', 'events.read'],
  ['/reconciliation', 'get', 'reconcile.read'],
] as const;

it('defines exactly nine implemented machine-only operations with scoped OAuth2 and explicit failure codes', () => {
  expect(Object.keys(spec.paths).filter(p => p.startsWith(prefix))).toHaveLength(9);
  const scheme = spec.components.securitySchemes.originService;
  expect(scheme.type).toBe('oauth2');
  expect(Object.keys(scheme.flows)).toEqual(['clientCredentials']);
  expect(Object.keys(scheme.flows.clientCredentials.scopes).sort()).toEqual(
    ['catalog.read', 'orders.read', 'orders.write', 'events.read', 'reconcile.read'].sort(),
  );
  for (const [route, method, scope] of operations) {
    const op = spec.paths[prefix + route][method];
    expect(op.security).toEqual([{ originService: [scope] }]);
    expect(op['x-implementation-status']).toBe('implemented');
    for (const code of ['400', '401', '403', '429', '500', '503', '504']) {
      const problem = op.responses[code].content['application/problem+json'].schema;
      expect(problem.$ref).toBe('#/components/schemas/OriginProblem' + code);
    }
    expect(op.responses['429'].headers['Retry-After']).toBeDefined();
    expect(op.parameters.some((p: { name: string }) => p.name === 'X-Request-Id')).toBe(true);
  }
  expect(spec.security).toEqual([{ session: [] }]);
});

it('requires controlled fees, zero prepayment, idempotency, and bounded cursor pages', () => {
  const schema = spec.components.schemas;
  expect(schema.OriginOrderInput.required).toContain('shippingFeeVnd');
  expect(schema.OriginOrderInput.properties.shippingFeeVnd.nullable).not.toBe(true);
  expect(schema.OriginOrderInput.properties.prepaidVnd.enum).toEqual(['0']);
  expect(schema.OriginOrderInput.properties.lines.maxItems).toBe(100);
  expect(schema.OriginLine.properties.expectedUnitPriceVnd.pattern).toBe('^(0|[1-9][0-9]{0,17})$');
  expect(schema.OriginProblem422.properties.code.enum).toEqual(expect.arrayContaining(['SHIPPING_FEE_REQUIRED', 'PREPAYMENT_UNVERIFIED']));
  for (const route of ['/orders', '/orders/{originOrderId}/cancel']) {
    const op = spec.paths[prefix + route].post;
    expect(op.parameters).toContainEqual(expect.objectContaining({ name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', format: 'uuid' } }));
    expect(op.responses['409']).toBeDefined();
  }
  expect(spec.paths[prefix + '/orders'].post.responses['201']).toBeDefined();
  expect(spec.paths[prefix + '/orders'].post.responses['200']).toBeDefined();
  for (const route of ['/catalog', '/catalog/changes', '/events', '/reconciliation']) {
    const op = spec.paths[prefix + route].get;
    expect(op.parameters).toContainEqual(expect.objectContaining({ name: 'limit', schema: expect.objectContaining({ minimum: 1, maximum: 500, default: 500 }) }));
    expect(op.responses['410']).toBeDefined();
  }
  expect(schema.OriginProblem410.properties.code.enum).toEqual(['RESYNC_REQUIRED']);
  expect(schema.OriginCatalogPage.required).toEqual(expect.arrayContaining(['deltaCursor','eventCursor']));
  expect(schema.OriginCatalogPage.properties.deltaCursor).toEqual(expect.objectContaining({ type: 'string', nullable: true }));
});

it('exposes only safe public projections, six reversible states and discriminated events', () => {
  const s = spec.components.schemas;
  expect(Object.keys(s.OriginCatalogItem.properties).sort()).toEqual(['storeProductId','sku','name','baseUnitName','categoryId','categoryName','brandId','brandName','salePriceVnd','stockStatus','active','version','images'].sort());
  expect(s.OriginCatalogItem.properties.stockStatus.enum).toEqual(['in','low','out','unknown']);
  expect(s.OriginOrderProjection.required).toContain('couponRestorable');
  expect(s.OriginOrderProjection.properties.webStatus.enum).toEqual(['PENDING_CONFIRMATION','PREPARING','SHIPPING','DELIVERED','CANCELLED','RETURNED']);
  for (const name of ['OriginCatalogItem','OriginOrderProjection','OriginTombstone','OriginCatalogManifest','OriginOrderManifest']) {
    expect(s[name].additionalProperties).toBe(false);
    expect(Object.keys(s[name].properties).some(key => /cost|onHand|availableBase|phone|receiver|email|address|storageKey/i.test(key))).toBe(false);
  }
  expect(Object.keys(s.OriginEvent.discriminator.mapping)).toEqual(['catalog.changed','catalog.tombstone','order.changed']);
  expect(s.OriginEventsPage.properties.items.items.$ref).toBe('#/components/schemas/OriginEvent');
  expect(s.OriginEventsPage.properties.highWatermark.type).toBe('string');
});

it('generates a typed create order request with zero prepaid and required fee', () => {
  type Input = paths['/api/v1/integration/origin/orders']['post']['requestBody']['content']['application/json'];
  const input: Input = {
    schemaVersion: 1, originOrderId: 'fixture-1', originOrderCode: 'WEB-1',
    receiver: { name: 'Fixture', phone: '0900000000', address: { provinceCode: '01', wardCode: '00001', line: 'Fixture' } },
    lines: [{ storeProductId: '00000000-0000-4000-8000-000000000001', sku: 'DEMO-1', quantity: 1, expectedUnitPriceVnd: '120000' }],
    discountVnd: '0', shippingFeeVnd: '0', prepaidVnd: '0', expectedTotalVnd: '120000',
  };
  expect(input).toEqual(expect.objectContaining({ shippingFeeVnd: '0', prepaidVnd: '0' }));
});
