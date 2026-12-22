import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const spec = JSON.parse(readFileSync(new URL('../../docs/openapi.yaml', import.meta.url), 'utf8'));

it('uses OpenAPI 3.0 schema types and single-value enums instead of const', () => {
  expect(spec.openapi).toBe('3.0.3');
  function check(value: unknown) {
    if (!value || typeof value !== 'object') return;
    if ('type' in value && typeof value.type !== 'object') {
      expect(['string', 'number', 'integer', 'boolean', 'array', 'object']).toContain(value.type);
    }
    if ('type' in value) expect(Array.isArray(value.type)).toBe(false);
    expect(Object.hasOwn(value, 'const')).toBe(false);
    Object.values(value).forEach(check);
  }
  check(spec.components.schemas);
  check(spec.paths);
});

it('binds every path placeholder to one required parameter', () => {
  type Parameter = { name: string; in: string; required?: boolean };
  for (const path of Object.keys(spec.paths)) {
    const item = spec.paths[path];
    const names = Array.from(path.matchAll(/\{([^}]+)\}/gu), match => match[1]).sort();
    for (const method of Object.keys(item)) {
      if (method === 'parameters') continue;
      const parameters: Parameter[] = [...(item.parameters ?? []), ...(item[method].parameters ?? [])];
      const actual = parameters.filter(p => p.in === 'path').map(p => p.required && p.name);
      expect(actual.sort(), method + ' ' + path).toEqual(names);
    }
  }
});

it('distinguishes public probes and OIDC entry points from session-protected operations', () => {
  expect(spec.security).toEqual([{ session: [] }]);
  for (const path of ['/health/live', '/health/ready', '/auth/login', '/auth/callback']) {
    expect(spec.paths[path].get.security).toEqual([]);
  }
  expect(spec.paths['/health/ready'].get.responses).toHaveProperty('503');
  expect(spec.paths['/auth/callback'].get.responses).toHaveProperty('302');
  expect(spec.paths['/auth/account'].get.security ?? spec.security).toEqual([{ session: [] }]);
  expect(spec.paths['/auth/logout'].post.security ?? spec.security).toEqual([{ session: [] }]);
});
