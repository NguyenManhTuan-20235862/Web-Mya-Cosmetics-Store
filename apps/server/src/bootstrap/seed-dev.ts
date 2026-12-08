import { config } from '../platform/config.js';
import { makeDb, type Role } from '../platform/db.js';

const env = config();
if (env.NODE_ENV !== 'development' || !['localhost', '127.0.0.1'].includes(new URL(env.DATABASE_URL).hostname) ||
    new URL(env.DATABASE_URL).pathname !== '/mya_dev' || env.OIDC_ISSUER !== 'http://localhost:58080/realms/mya-local') {
  throw new Error('Development seed requires local mya_dev and the local Keycloak realm');
}
const db = makeDb(env.DATABASE_URL);
try {
  await db.insertInto('warehouses').values({ code: 'CENTRAL', name: 'Kho trung tâm' }).onConflict(c => c.column('code').doNothing()).execute();
  const roles: Role[] = ['ADMIN', 'WAREHOUSE', 'ORDERS', 'ACCOUNTING'];
  await db.insertInto('users').values(roles.map((role, index) => ({
    issuer: env.OIDC_ISSUER, subject: '00000000-0000-4000-8000-00000000000' + (index + 1), display_name: 'Demo ' + role, role,
  }))).onConflict(c => c.columns(['issuer', 'subject']).doNothing()).execute();
  console.log('Local warehouse and demo identities ready.');
} finally {
  await db.destroy();
}
