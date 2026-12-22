import { readFileSync, readdirSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preProcessFile } from 'typescript';
import { expect, it } from 'vitest';

it('keeps server modules acyclic and independent of the HTTP bootstrap', () => {
  const root = fileURLToPath(new URL('../../apps/server/src/modules/', import.meta.url));
  const edges = new Map<string, Set<string>>();
  for (const file of readdirSync(root, { recursive: true })) {
    if (!file.endsWith('.ts')) continue;
    const owner = file.split(sep)[0]!;
    const deps = edges.get(owner) ?? new Set<string>();
    edges.set(owner, deps);
    const source = readFileSync(resolve(root, file), 'utf8');
    for (const { fileName } of preProcessFile(source).importedFiles) {
      if (!fileName.startsWith('.')) continue;
      const target = resolve(root, dirname(file), fileName);
      const [module, outside] = relative(root, target).split(sep);
      if (module === '..') {
        expect(outside, file).not.toBe('bootstrap');
      } else if (module && module !== owner) deps.add(module);
    }
  }
  const visited = new Set<string>();
  function visit(name: string, path: string[]) {
    if (visited.has(name)) return;
    if (path.includes(name)) throw new Error([...path, name].join(' -> '));
    for (const dep of edges.get(name) ?? []) visit(dep, [...path, name]);
    visited.add(name);
  }
  expect(edges.has('inventory')).toBe(true);
  for (const name of edges.keys()) visit(name, []);
});
