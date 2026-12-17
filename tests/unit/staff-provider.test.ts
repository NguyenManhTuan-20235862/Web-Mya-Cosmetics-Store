import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { keycloakStaffProvider } from '../../apps/server/src/modules/identity/staff-provider.js';

const config = { NODE_ENV: 'test' as const, OIDC_ISSUER: 'http://127.0.0.1:58080/realms/test',
  STAFF_CLIENT_ID: 'staff-manager', STAFF_CLIENT_SECRET: randomUUID() };

it('does not send credentials without a dedicated client or over a non-local HTTP connection', async () => {
  const send = vi.fn<typeof fetch>();
  for (const env of [{ ...config, STAFF_CLIENT_SECRET: undefined }, { ...config, OIDC_ISSUER: 'http://example.test/realms/test' }]) {
    await expect(keycloakStaffProvider(env, send).create('staff1', randomUUID())).rejects.toMatchObject({ status: 503 });
  }
  expect(send).not.toHaveBeenCalled();
});

it('requests the management scope and issues only temporary credentials', async () => {
  const id = randomUUID();
  const send = vi.fn<typeof fetch>().mockImplementation(async (url, options) => {
    expect(options?.redirect).toBe('error');
    if (String(url).endsWith('/token')) {
      expect((options?.body as URLSearchParams).get('scope')).toBe('kc-admin-api');
      return Response.json({ access_token: randomUUID() });
    }
    if (String(url).endsWith('/users')) {
      expect(JSON.parse(String(options?.body)).credentials[0].temporary).toBe(true);
      return new Response(null, { status: 201, headers: { location: String(url) + '/' + id } });
    }
    if (String(url).endsWith('/reset-password')) expect(JSON.parse(String(options?.body)).temporary).toBe(true);
    return new Response(null, { status: 204 });
  });
  const provider = keycloakStaffProvider(config, send);
  expect(await provider.create('staff1', randomUUID())).toBe(id);
  await provider.resetPassword(id, randomUUID());
  await provider.setEnabled(id, false);
  expect(send.mock.calls.filter(([url]) => String(url).endsWith('/' + id + '/logout'))).toHaveLength(2);
});

it('returns a safe error for provider failures and never forwards a raw response', async () => {
  const detail = randomUUID();
  const send = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ access_token: randomUUID() }))
    .mockResolvedValueOnce(new Response(detail, { status: 500 }));
  const result = keycloakStaffProvider(config, send).create('staff1', randomUUID());
  await expect(result).rejects.toMatchObject({ status: 503, code: 'STAFF_PROVIDER_UNAVAILABLE' });
  await expect(result).rejects.not.toThrow(detail);
});
