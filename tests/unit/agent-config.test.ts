import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const files = (dir: string) => readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name).slice(join(root, dir).length + 1).replaceAll('\\', '/')).sort();
const read = (file: string) => readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n');
const guides = ['AGENTS.md', '.claude/CLAUDE.md', ...files('.claude/rules').map(f => '.claude/rules/' + f), ...files('.claude/skills').map(f => '.claude/skills/' + f)];

describe('agent guidance', () => {
  it.each(['rules', 'skills'])('keeps .claude and .agents %s identical', kind => {
    expect(files('.agents/' + kind)).toEqual(files('.claude/' + kind));
    for (const file of files('.claude/' + kind)) expect(read(`.agents/${kind}/${file}`), file).toBe(read(`.claude/${kind}/${file}`));
  });

  it.each(guides)('%s only points at existing files', file => {
    const text = read(file);
    for (const [, target] of text.matchAll(/\]\(([^)#:]+)\)/g)) expect(existsSync(resolve(root, dirname(file), target!)), target).toBe(true);
    for (const [, target] of text.matchAll(/`((?:apps|docs|docs-spec|infra|packages|tests)\/[^`*<>\s]+)`/g)) expect(existsSync(join(root, target!)), target).toBe(true);
  });

  it('lists every rule and skill in AGENTS.md with valid frontmatter', () => {
    const index = read('AGENTS.md');
    for (const file of files('.claude/rules')) {
      expect(index).toContain(`.agents/rules/${file}`);
      expect(read('.claude/rules/' + file)).toMatch(/^---\npaths:\n(?: {2}- "[^"]+"\n)+---\n/);
    }
    for (const file of files('.claude/skills')) {
      const name = file.split('/')[0]!;
      expect(index).toContain('`' + name + '`');
      // Quoted: an unquoted description containing ": " is invalid YAML and hides the skill.
      expect(read('.claude/skills/' + file)).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: "[^"\\n]+"\\n---\\n`));
    }
  });
});
