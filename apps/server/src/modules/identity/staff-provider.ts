import type { Config } from '../../platform/config.js';
import { Problem } from '../../platform/problem.js';

export interface StaffProvider {
  issuer: string;
  create(username: string, password: string): Promise<string>;
  remove(subject: string): Promise<void>;
  setEnabled(subject: string, active: boolean): Promise<void>;
  resetPassword(subject: string, password: string): Promise<void>;
}

const unavailable = () => new Problem(503, 'STAFF_PROVIDER_UNAVAILABLE',
  'Không thể đồng bộ tài khoản với Keycloak. Kiểm tra cấu hình và trạng thái trước khi thử lại.');

export function keycloakStaffProvider(env: Pick<Config, 'OIDC_ISSUER' | 'NODE_ENV' | 'STAFF_CLIENT_ID' | 'STAFF_CLIENT_SECRET'>, send: typeof fetch = fetch): StaffProvider {
  const issuer = env.OIDC_ISSUER;
  const temporary = (value: string) => ({ type: 'password', temporary: true, value });
  function pathFor(subject: string) {
    if (!/^[a-zA-Z0-9_-]+$/.test(subject)) throw unavailable();
    return '/' + subject;
  }

  async function connect() {
    const url = new URL(issuer);
    const match = /^(.*)\/realms\/([\w.-]+)$/.exec(url.pathname);
    if (!env.STAFF_CLIENT_ID || !env.STAFF_CLIENT_SECRET || !match || url.search || url.hash ||
        url.username || url.password || (url.protocol !== 'https:' &&
        !(url.protocol === 'http:' && env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname)))) {
      throw unavailable();
    }
    const base = url.origin + match[1] + '/admin/realms/' + match[2] + '/users';
    const signal = AbortSignal.timeout(8000);
    const result = await send(issuer + '/protocol/openid-connect/token', {
      method: 'POST', signal, redirect: 'error',
      body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'kc-admin-api', client_id: env.STAFF_CLIENT_ID,
        client_secret: env.STAFF_CLIENT_SECRET }),
    }).catch(() => { throw unavailable(); });
    if (!result.ok) throw unavailable();
    const token = await result.json().catch(() => null);
    if (typeof token?.access_token !== 'string' || !token.access_token) throw unavailable();

    return async (path: string, method: string, body?: object) => {
      const response = await send(base + path, {
        method, redirect: 'error', signal, headers: { Authorization: 'Bearer ' + token.access_token,
          ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }).catch(() => { throw unavailable(); });
      if (path === '' && response.status === 409) {
        throw new Problem(409, 'USERNAME_TAKEN', 'Tên đăng nhập đã được sử dụng.');
      }
      if (response.status === 400) throw new Problem(422, 'STAFF_PROVIDER_REJECTED',
        'Keycloak từ chối dữ liệu. Kiểm tra tên đăng nhập và chính sách mật khẩu.');
      if (!response.ok) throw unavailable();
      return response;
    };
  }

  return {
    issuer,
    async create(username, password) {
      const request = await connect();
      const created = await request('', 'POST', { username, enabled: true, credentials: [temporary(password)] });
      const subject = created.headers.get('location')?.match(/\/users\/([a-zA-Z0-9_-]+)$/)?.[1];
      if (!subject || created.status !== 201) throw unavailable();
      return subject;
    },
    async remove(subject) {
      const request = await connect();
      await request(pathFor(subject), 'DELETE');
    },
    async setEnabled(subject, active) {
      const request = await connect();
      const path = pathFor(subject);
      await request(path, 'PUT', { enabled: active });
      if (!active) await request(path + '/logout', 'POST');
    },
    async resetPassword(subject, password) {
      const request = await connect();
      const path = pathFor(subject);
      await request(path + '/reset-password', 'PUT', temporary(password));
      await request(path + '/logout', 'POST');
    },
  };
}
