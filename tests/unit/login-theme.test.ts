import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');
const theme = 'infra/keycloak/themes/mya/login/';

test('trang đăng nhập Keycloak dùng giao diện mya, tiếng Việt và được gắn ở mọi bộ hạ tầng', () => {
  const realm = JSON.parse(read('infra/keycloak/mya-local-realm.json'));
  expect(realm).toMatchObject({ loginTheme: 'mya', internationalizationEnabled: true, supportedLocales: ['vi'], defaultLocale: 'vi' });
  expect(read('apps/server/src/bootstrap/provision-trial.ts')).toContain("loginTheme:'mya'");
  for (const compose of ['infra/compose.yaml', 'infra/trial/compose.yaml', 'infra/staging/compose.yaml'])
    expect(read(compose), compose).toContain('keycloak/themes/mya:/opt/keycloak/themes/mya:ro');
});

test('màu của trang đăng nhập đều lấy từ token của Store và tệp chữ có đủ', () => {
  const css = read(theme + 'resources/css/mya.css');
  const tokens = read('apps/web/src/styles/tokens.css').toLowerCase();
  for (const color of new Set(css.match(/#[0-9a-f]{3,6}\b(?=[;\s])/giu)))
    expect(tokens, color).toContain(color.toLowerCase() + ';');
  for (const [, file] of css.matchAll(/url\("\.\.\/([^"]+)"\)/gu)) expect(existsSync(theme + 'resources/' + file), file).toBe(true);
});

test('màn chào của Store và trang đăng nhập Keycloak dùng cùng một hình kệ hàng', () => {
  expect(read(theme + 'resources/img/shelf.svg')).toBe(read('apps/web/src/app/login-shelf.svg'));
});
