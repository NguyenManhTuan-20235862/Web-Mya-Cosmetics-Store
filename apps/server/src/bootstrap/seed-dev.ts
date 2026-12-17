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
  const roles: Role[] = ['ADMIN', 'STAFF', 'STAFF', 'STAFF'];
  const created = await db.insertInto('users').values(roles.map((role, index) => ({
    issuer: env.OIDC_ISSUER, subject: '00000000-0000-4000-8000-00000000000' + (index + 1), display_name: 'Demo ' + role + ' ' + (index + 1), role,
  }))).onConflict(c => c.columns(['issuer', 'subject']).doNothing()).returning(['id', 'subject']).execute();
  // Only the fresh, disposable E2E fixture gets explicitly provisioned catalog access.
  const editor = created.find(user => user.subject === '00000000-0000-4000-8000-000000000002');
  if (editor && process.argv.includes('--e2e')) {
    const codes = ['product.view', 'product.create', 'product.edit', 'product.saleprice.view', 'price.edit'];
    await db.insertInto('user_permissions').values(codes.map(permission_code => ({ user_id: editor.id, permission_code }))).execute();
  }
  await db.insertInto('employees').columns(['user_id', 'display_name', 'active'])
    .expression(db.selectFrom('users').select(['id as user_id', 'display_name', 'active']).where('issuer', '=', env.OIDC_ISSUER))
    .onConflict(c => c.column('user_id').doNothing()).execute();
  console.log('Local warehouse and demo identities ready.');
} finally {
  await db.destroy();
}
